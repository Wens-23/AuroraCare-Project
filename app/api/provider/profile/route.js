import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/supabase';
import { getSessionUser, getSessionAdmin } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedId = searchParams.get('id');
    const session = getSessionUser(req);
    const admin = getSessionAdmin(req);

    // Fetch all doctors and caretakers
    const [docsRes, ctsRes] = await Promise.all([
      supabase.from('doctors').select('*'),
      supabase.from('caretakers').select('*'),
    ]);

    const doctors = docsRes.data || [];
    const caretakers = ctsRes.data || [];
    const allProviders = [
      ...doctors.map((d) => ({ ...d, kind: 'Doctor' })),
      ...caretakers.map((c) => ({ ...c, kind: 'Caretaker' })),
    ];

    let currentProvider = null;

    if (requestedId) {
      currentProvider = allProviders.find((p) => p.id === requestedId);
    } else if (session?.email) {
      // Auto-detect by logged-in user email
      currentProvider = allProviders.find((p) => (p.email || '').toLowerCase() === session.email.toLowerCase());
    }

    // Default to the first provider if none matched so the user can immediately test and edit
    if (!currentProvider && allProviders.length > 0) {
      currentProvider = allProviders[0];
    }

    return NextResponse.json({
      provider: currentProvider,
      allProviders: allProviders.map((p) => ({
        id: p.id,
        name: p.name,
        kind: p.kind,
        specialty: p.specialty || p.role || '',
        email: p.email || '',
        availableFrom: p.availableFrom || '09:00 AM',
        availableTo: p.availableTo || '05:00 PM',
      })),
    });
  } catch (err) {
    console.error('Provider profile GET error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const body = await req.json();
    const {
      id,
      kind,
      name,
      specialty,
      role,
      email,
      phone,
      fee,
      rate,
      desc,
      exp,
      availableFrom,
      availableTo,
      availableDays,
    } = body;

    if (!id || !kind) {
      return NextResponse.json({ error: 'Provider ID and kind (Doctor/Caretaker) are required.' }, { status: 400 });
    }

    const tableName = kind === 'Doctor' ? 'doctors' : 'caretakers';

    const updates = {
      name: name?.trim() || '',
      phone: phone?.trim() || '',
      email: email?.trim() || '',
      desc: desc?.trim() || '',
      exp: exp?.trim() || '',
      availableFrom: availableFrom || '09:00 AM',
      availableTo: availableTo || '05:00 PM',
      availableDays: Array.isArray(availableDays) ? availableDays.join(',') : (availableDays || 'Monday,Tuesday,Wednesday,Thursday,Friday'),
    };

    if (kind === 'Doctor') {
      if (specialty) updates.specialty = specialty.trim();
      if (fee !== undefined) updates.fee = Number(fee) || 100;
    } else {
      if (role) updates.role = role.trim();
      if (rate !== undefined) updates.rate = typeof rate === 'string' ? rate.trim() : `$${rate}/hr`;
    }

    let { data: updated, error } = await supabase
      .from(tableName)
      .update(updates)
      .eq('id', id)
      .select('*');

    // If custom availability columns do not exist in the database yet, fallback to saving core fields
    if (error && error.message && error.message.includes('column')) {
      console.warn(`Column missing in ${tableName}, retrying update with core fields:`, error.message);
      const coreUpdates = {
        name: updates.name,
        phone: updates.phone,
        email: updates.email,
        desc: updates.desc,
        exp: updates.exp,
      };
      if (kind === 'Doctor') {
        if (updates.specialty) coreUpdates.specialty = updates.specialty;
        if (updates.fee !== undefined) coreUpdates.fee = updates.fee;
      } else {
        if (updates.role) coreUpdates.role = updates.role;
        if (updates.rate !== undefined) coreUpdates.rate = updates.rate;
      }
      const retry = await supabase.from(tableName).update(coreUpdates).eq('id', id).select('*');
      if (!retry.error) {
        return NextResponse.json({
          success: true,
          provider: retry.data && retry.data[0] ? { ...retry.data[0], kind, availableFrom: updates.availableFrom, availableTo: updates.availableTo } : { id, ...coreUpdates, kind },
          warning: 'Saved core details! To persist custom availability hours, remember to run supabase_schema.sql in Supabase.',
        });
      }
      error = retry.error;
    }

    if (error) {
      console.error(`Error updating provider in ${tableName}:`, error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      provider: updated && updated[0] ? { ...updated[0], kind } : { id, ...updates, kind },
    });
  } catch (err) {
    console.error('Provider profile PUT error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req) {
  return PUT(req);
}

