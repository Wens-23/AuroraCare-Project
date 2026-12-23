import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { supabase } from '../../../lib/supabase';
import { getSessionAdmin } from '../../../lib/auth';
import { validateIndianPhone, toInrSymbol } from '../../../lib/phone';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

const CARE_TYPE_MAP = {
  'Registered Nurse': 'Nursing',
  Physiotherapist: 'Physiotherapy',
  'Massage Therapist': 'Massage Therapy',
  'Senior Care Specialist': 'Elderly Care',
};

function sanitizeCaretaker(c) {
  const { password, ...rest } = c;
  return { ...rest, hasPassword: Boolean(password) };
}

export async function GET() {
  const { data: caretakers, error } = await supabase.from('caretakers').select('*');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ caretakers: (caretakers || []).map(sanitizeCaretaker) });
}

export async function POST(req) {
  const admin = getSessionAdmin(req);
  if (!admin) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });

  const body = await req.json();
  const { name, role, phone: rawPhone, rate, desc, email, password } = body;
  if (!name || !role || !rawPhone || !rate) {
    return NextResponse.json({ error: 'Name, role, phone, and rate are required.' }, { status: 400 });
  }

  const phoneCheck = validateIndianPhone(rawPhone, { required: true });
  if (!phoneCheck.valid) {
    return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
  }
  const phone = phoneCheck.formatted;
  const normalizedRate = toInrSymbol(String(rate).trim());

  let passwordHash = null;
  if (password && password.trim()) {
    if (password.trim().length < 6) {
      return NextResponse.json({ error: 'Portal password must be at least 6 characters.' }, { status: 400 });
    }
    passwordHash = await bcrypt.hash(password.trim(), 10);
  }

  const caretaker = {
    id: `ct_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    name,
    role,
    phone,
    email: (email || '').trim().toLowerCase(),
    rate: normalizedRate,
    desc: desc || 'Dedicated caregiver committed to compassionate, reliable support.',
    exp: 'New to Aurora Care',
    rating: 5.0,
    careType: CARE_TYPE_MAP[role] || 'Nursing',
    tags: [CARE_TYPE_MAP[role] || 'Care'],
    availableFrom: '9:00 AM',
    availableTo: '5:00 PM',
    availableDays: 'Monday,Tuesday,Wednesday,Thursday,Friday',
    ...(passwordHash ? { password: passwordHash } : {}),
  };

  const { error } = await supabase.from('caretakers').insert([caretaker]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ caretaker: sanitizeCaretaker(caretaker) }, { status: 201 });
}
