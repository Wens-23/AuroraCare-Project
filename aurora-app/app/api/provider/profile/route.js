import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/supabase';
import { getSessionProvider } from '../../../../lib/auth';
import { normalizeTimeOption } from '../../../../lib/slots';
import { validateIndianPhone, toInrSymbol } from '../../../../lib/phone';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

function sanitizeProvider(row, kind) {
  if (!row) return null;
  const { password: _pw, ...rest } = row;
  return {
    ...rest,
    kind,
    availableFrom: normalizeTimeOption(rest.availableFrom) || '9:00 AM',
    availableTo: normalizeTimeOption(rest.availableTo) || '5:00 PM',
  };
}

export async function GET(req) {
  try {
    const session = getSessionProvider(req);
    if (!session) {
      return NextResponse.json({ error: 'Provider sign in required.' }, { status: 401 });
    }

    const tableName = session.kind === 'Doctor' ? 'doctors' : 'caretakers';
    const { data, error } = await supabase.from(tableName).select('*').eq('id', session.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data || data.length === 0) {
      return NextResponse.json({ error: 'Provider account not found.' }, { status: 404 });
    }

    return NextResponse.json({
      provider: sanitizeProvider(data[0], session.kind),
    });
  } catch (err) {
    console.error('Provider profile GET error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const session = getSessionProvider(req);
    if (!session) {
      return NextResponse.json({ error: 'Provider sign in required.' }, { status: 401 });
    }

    const body = await req.json();
    const {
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

    const id = session.id;
    const kind = session.kind;
    const tableName = kind === 'Doctor' ? 'doctors' : 'caretakers';

    const phoneCheck = validateIndianPhone(phone, { required: false });
    if (!phoneCheck.valid) {
      return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
    }

    const updates = {
      name: name?.trim() || session.name || '',
      phone: phoneCheck.formatted,
      email: (email?.trim() || session.email || '').toLowerCase(),
      desc: desc?.trim() || '',
      exp: exp?.trim() || '',
      availableFrom: normalizeTimeOption(availableFrom) || '9:00 AM',
      availableTo: normalizeTimeOption(availableTo) || '5:00 PM',
      availableDays: Array.isArray(availableDays)
        ? availableDays.join(',')
        : (availableDays || 'Monday,Tuesday,Wednesday,Thursday,Friday'),
    };

    if (kind === 'Doctor') {
      if (specialty) updates.specialty = specialty.trim();
      if (fee !== undefined) updates.fee = Number(fee) || 100;
    } else {
      if (role) updates.role = role.trim();
      if (rate !== undefined) updates.rate = typeof rate === 'string' ? toInrSymbol(rate.trim()) : `₹${rate}/hr`;
    }

    let { data: updated, error } = await supabase
      .from(tableName)
      .update(updates)
      .eq('id', id)
      .select('*');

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
          provider: sanitizeProvider(retry.data?.[0] || { id, ...coreUpdates, availableFrom: updates.availableFrom, availableTo: updates.availableTo }, kind),
          warning: 'Saved core details! Run alter_all_updates.sql in Supabase to persist custom availability hours.',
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
      provider: sanitizeProvider(updated?.[0] || { id, ...updates }, kind),
    });
  } catch (err) {
    console.error('Provider profile PUT error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req) {
  return PUT(req);
}
