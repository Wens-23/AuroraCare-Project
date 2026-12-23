import { NextResponse } from 'next/server';
import { supabase } from '../../../../../lib/supabase';
import { getSessionAdmin } from '../../../../../lib/auth';
import { toInrSymbol } from '../../../../../lib/phone';

const CARE_TYPE_MAP = {
  Nursing: 'Nursing',
  Physiotherapy: 'Physiotherapy',
  'Massage Therapy': 'Massage Therapy',
  'Elderly Care': 'Elderly Care',
};
const ROLE_LABEL = {
  Nursing: 'Registered Nurse',
  Physiotherapy: 'Physiotherapist',
  'Massage Therapy': 'Massage Therapist',
  'Elderly Care': 'Senior Care Specialist',
};

export async function POST(req, { params }) {
  const admin = getSessionAdmin(req);
  if (!admin) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });

  const body = await req.json();
  const { fee, rate } = body;

  const { data: apps, error } = await supabase.from('providerApplications').select('*').eq('id', params.id);
  if (error || !apps || apps.length === 0) return NextResponse.json({ error: 'Application not found.' }, { status: 404 });

  const application = apps[0];
  if (application.status !== 'Pending Review') {
    return NextResponse.json({ error: `This application is already ${application.status}.` }, { status: 409 });
  }

  let createdProvider = null;
  let tableName = '';

  const providerName = application.fullName || application.name || 'Healthcare Provider';
  const providerDesc = application.quals || application.qualifications || 'Experienced provider dedicated to attentive, personalized care.';
  const normalizedEmail = (application.email || '').trim().toLowerCase();

  if (application.field === 'Doctor') {
    tableName = 'doctors';
    createdProvider = {
      id: `doc_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: providerName,
      specialty: application.specialty || 'General Practice',
      phone: application.phone || '',
      email: normalizedEmail,
      fee: Number(fee) || 100,
      desc: providerDesc,
      exp: 'New to Aurora Care',
      rating: 5.0,
      availableFrom: '9:00 AM',
      availableTo: '5:00 PM',
      availableDays: 'Monday,Tuesday,Wednesday,Thursday,Friday',
      ...(application.password ? { password: application.password } : {}),
    };
  } else {
    tableName = 'caretakers';
    const role = ROLE_LABEL[application.field] || 'Registered Nurse';
    createdProvider = {
      id: `ct_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: providerName,
      role,
      phone: application.phone || '',
      email: normalizedEmail,
      rate: rate ? toInrSymbol(String(rate).trim()) : '₹40/hr',
      desc: providerDesc,
      exp: 'New to Aurora Care',
      rating: 5.0,
      careType: CARE_TYPE_MAP[application.field] || 'Nursing',
      tags: [CARE_TYPE_MAP[application.field] || 'Care'],
      availableFrom: '9:00 AM',
      availableTo: '5:00 PM',
      availableDays: 'Monday,Tuesday,Wednesday,Thursday,Friday',
      ...(application.password ? { password: application.password } : {}),
    };
  }

  const { error: insertErr } = await supabase.from(tableName).insert([createdProvider]);
  if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 500 });

  const { data: updatedApps, error: updateErr } = await supabase.from('providerApplications')
    .update({
      status: 'Approved',
      reviewedAt: new Date().toISOString(),
    })
    .eq('id', params.id)
    .eq('status', 'Pending Review')
    .select('*');

  if (updateErr || !updatedApps || updatedApps.length === 0) {
    return NextResponse.json({ error: 'Could not approve — application may have just changed status.' }, { status: 409 });
  }

  const { password: _pw, ...safeProvider } = createdProvider;
  return NextResponse.json({ provider: safeProvider });
}
