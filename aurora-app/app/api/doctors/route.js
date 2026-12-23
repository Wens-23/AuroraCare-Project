import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { supabase } from '../../../lib/supabase';
import { getSessionAdmin } from '../../../lib/auth';
import { validateIndianPhone } from '../../../lib/phone';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

function sanitizeDoctor(d) {
  const { password, ...rest } = d;
  return { ...rest, hasPassword: Boolean(password) };
}

export async function GET() {
  const { data: doctors, error } = await supabase.from('doctors').select('*');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ doctors: (doctors || []).map(sanitizeDoctor) });
}

export async function POST(req) {
  const admin = getSessionAdmin(req);
  if (!admin) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });

  const body = await req.json();
  const { name, specialty, phone: rawPhone, fee, desc, email, password } = body;
  if (!name || !specialty || !rawPhone || !fee) {
    return NextResponse.json({ error: 'Name, specialty, phone, and fee are required.' }, { status: 400 });
  }

  const phoneCheck = validateIndianPhone(rawPhone, { required: true });
  if (!phoneCheck.valid) {
    return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
  }
  const phone = phoneCheck.formatted;

  let passwordHash = null;
  if (password && password.trim()) {
    if (password.trim().length < 6) {
      return NextResponse.json({ error: 'Portal password must be at least 6 characters.' }, { status: 400 });
    }
    passwordHash = await bcrypt.hash(password.trim(), 10);
  }

  const doctor = {
    id: `doc_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    name,
    specialty,
    phone,
    email: (email || '').trim().toLowerCase(),
    fee: Number(fee),
    desc: desc || 'Experienced provider dedicated to attentive, personalized care.',
    exp: 'New to Aurora Care',
    rating: 5.0,
    availableFrom: '9:00 AM',
    availableTo: '5:00 PM',
    availableDays: 'Monday,Tuesday,Wednesday,Thursday,Friday',
    ...(passwordHash ? { password: passwordHash } : {}),
  };

  const { error } = await supabase.from('doctors').insert([doctor]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ doctor: sanitizeDoctor(doctor) }, { status: 201 });
}
