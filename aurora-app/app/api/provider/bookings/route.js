import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/supabase';
import { getSessionProvider } from '../../../../lib/auth';
import { cancellationEmails } from '../../../../lib/mailer';
import { deleteGoogleCalendarEvent } from '../../../../lib/googleMeet';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

export async function GET(req) {
  try {
    const session = getSessionProvider(req);
    if (!session) {
      return NextResponse.json({ error: 'Provider sign in required.' }, { status: 401 });
    }

    const { data: bookings, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('providerId', session.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const list = bookings || [];

    // Enrich with non-sensitive patient health context for this provider's booked patients
    const patientEmails = [...new Set(list.map((b) => (b.patientEmail || '').toLowerCase()).filter(Boolean))];
    let patientsByEmail = {};
    if (patientEmails.length > 0) {
      const { data: users } = await supabase
        .from('users')
        .select('email, name, phone, dob, gender, bloodGroup, bloodPressure, allergies, medicalHistory, currentMedications')
        .in('email', patientEmails);
      for (const u of users || []) {
        patientsByEmail[(u.email || '').toLowerCase()] = u;
      }
    }

    const enriched = list
      .map((b) => {
        const patient = patientsByEmail[(b.patientEmail || '').toLowerCase()] || null;
        return {
          ...b,
          patientDetails: patient
            ? {
                dob: patient.dob || '',
                gender: patient.gender || '',
                bloodGroup: patient.bloodGroup || '',
                bloodPressure: patient.bloodPressure || '',
                allergies: patient.allergies || '',
                medicalHistory: patient.medicalHistory || '',
                currentMedications: patient.currentMedications || '',
              }
            : null,
        };
      })
      .sort((a, b) => {
        const order = { Upcoming: 0, Completed: 1, Cancelled: 2 };
        const diff = (order[a.status] ?? 3) - (order[b.status] ?? 3);
        if (diff !== 0) return diff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });

    return NextResponse.json({ bookings: enriched });
  } catch (err) {
    console.error('Provider bookings GET error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const session = getSessionProvider(req);
    if (!session) {
      return NextResponse.json({ error: 'Provider sign in required.' }, { status: 401 });
    }

    const body = await req.json();
    const { bookingId, status } = body;
    if (!bookingId || !['Completed', 'Cancelled'].includes(status)) {
      return NextResponse.json({ error: 'Valid bookingId and status (Completed or Cancelled) are required.' }, { status: 400 });
    }

    const { data: existingRows, error: fetchErr } = await supabase
      .from('bookings')
      .select('*')
      .eq('id', bookingId)
      .eq('providerId', session.id);

    if (fetchErr || !existingRows || existingRows.length === 0) {
      return NextResponse.json({ error: 'Booking not found for this provider.' }, { status: 404 });
    }

    const existing = existingRows[0];
    if (existing.status !== 'Upcoming') {
      return NextResponse.json({ error: `Booking is already ${existing.status}.` }, { status: 409 });
    }

    const updates =
      status === 'Completed'
        ? { status: 'Completed' }
        : {
            status: 'Cancelled',
            cancelledBy: session.email || session.name,
            cancelledAt: new Date().toISOString(),
            meetingStatus: 'cancelled',
            reminderStatus: 'cancelled',
          };

    const { data: updatedRows, error: updateErr } = await supabase
      .from('bookings')
      .update(updates)
      .eq('id', bookingId)
      .eq('providerId', session.id)
      .eq('status', 'Upcoming')
      .select('*');

    if (updateErr || !updatedRows || updatedRows.length === 0) {
      return NextResponse.json({ error: 'Could not update booking status.' }, { status: 409 });
    }

    const updated = updatedRows[0];

    if (status === 'Cancelled') {
      if (updated.calendarEventId) {
        await deleteGoogleCalendarEvent(updated.calendarEventId);
      }
      try {
        const providerTable = session.kind === 'Doctor' ? 'doctors' : 'caretakers';
        const { data: providers } = await supabase.from(providerTable).select('*').eq('id', session.id);
        const { data: patients } = await supabase.from('users').select('*').eq('email', updated.patientEmail);
        await cancellationEmails({
          booking: updated,
          provider: providers?.[0] || null,
          patient: patients?.[0] || { name: updated.patientName, email: updated.patientEmail },
          cancelledBy: session.email || session.name,
        });
      } catch (mailErr) {
        console.error('Provider cancellation email error:', mailErr);
      }
    }

    return NextResponse.json({ booking: updated });
  } catch (err) {
    console.error('Provider bookings PATCH error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
