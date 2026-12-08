import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
import { ALL_SLOTS, generateSlotsBetween } from '../../../lib/slots';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const providerId = searchParams.get('providerId');
    const date = searchParams.get('date');

    if (!providerId || !date) {
      return NextResponse.json({ error: 'providerId and date are required.' }, { status: 400 });
    }

    // Look up provider in doctors or caretakers table to retrieve custom service availability time
    let provider = null;
    const { data: docs } = await supabase.from('doctors').select('*').eq('id', providerId);
    if (docs && docs.length > 0) {
      provider = docs[0];
    } else {
      const { data: cts } = await supabase.from('caretakers').select('*').eq('id', providerId);
      if (cts && cts.length > 0) provider = cts[0];
    }

    // Check day of week if provider configured specific available days
    if (provider && provider.availableDays && date) {
      const dayName = new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long' });
      const allowedDays = provider.availableDays.split(',').map((d) => d.trim().toLowerCase());
      if (allowedDays.length > 0 && !allowedDays.includes(dayName.toLowerCase())) {
        return NextResponse.json({
          slots: [],
          message: `${provider.name || 'Provider'} is not available on ${dayName}s.`,
        });
      }
    }

    // Generate slots according to provider's configured Start Time and End Time (e.g. 12:00 PM to 4:00 PM)
    const baseSlots = (provider && provider.availableFrom && provider.availableTo)
      ? generateSlotsBetween(provider.availableFrom, provider.availableTo)
      : ALL_SLOTS;

    // Check for existing bookings on this date for this provider
    const { data: bookings, error } = await supabase.from('bookings')
      .select('time')
      .eq('providerId', providerId)
      .eq('date', date)
      .eq('status', 'Upcoming');
      
    if (error) {
      console.error('Error fetching bookings for availability:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const bookedTimes = new Set((bookings || []).map((b) => b.time));

    const slots = baseSlots.map((s) => ({
      time: s.time,
      period: s.period,
      status: bookedTimes.has(s.time) ? 'booked' : 'available',
    }));

    return NextResponse.json({
      slots,
      providerHours: {
        from: provider?.availableFrom || '08:00 AM',
        to: provider?.availableTo || '07:30 PM',
      },
    });
  } catch (err) {
    console.error('Availability route error:', err);
    return NextResponse.json({ error: err.message || 'Failed to calculate availability' }, { status: 500 });
  }
}
