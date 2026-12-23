import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { supabase } from '../../../lib/supabase';
import { getSessionAdmin } from '../../../lib/auth';
import { validateIndianPhone } from '../../../lib/phone';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

function sanitizeApplication(app) {
  const { password, ...rest } = app;
  return { ...rest, hasPassword: Boolean(password) };
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { fullName, email, phone: rawPhone, field, specialty, quals, availability, password } = body;
    const normalizedEmail = (email || '').trim().toLowerCase();

    if (!fullName || !normalizedEmail || !rawPhone || !field) {
      return NextResponse.json({ error: 'Name, email, phone, and field of work are required.' }, { status: 400 });
    }

    const phoneCheck = validateIndianPhone(rawPhone, { required: true });
    if (!phoneCheck.valid) {
      return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
    }
    const phone = phoneCheck.formatted;

    if (!password || password.length < 6) {
      return NextResponse.json({ error: 'A portal password of at least 6 characters is required.' }, { status: 400 });
    }

    // Check if an account with this email is already verified or pending review
    const [docsRes, ctsRes, appsRes] = await Promise.all([
      supabase.from('doctors').select('id, email'),
      supabase.from('caretakers').select('id, email'),
      supabase.from('providerApplications').select('id, email, status'),
    ]);

    const existsInDoctors = (docsRes.data || []).some((d) => (d.email || '').trim().toLowerCase() === normalizedEmail);
    const existsInCaretakers = (ctsRes.data || []).some((c) => (c.email || '').trim().toLowerCase() === normalizedEmail);
    if (existsInDoctors || existsInCaretakers) {
      return NextResponse.json(
        { error: 'A verified provider account with this email already exists. Please sign in to the Provider Portal.' },
        { status: 409 }
      );
    }

    const pendingApp = (appsRes.data || []).find(
      (a) => (a.email || '').trim().toLowerCase() === normalizedEmail && a.status === 'Pending Review'
    );
    if (pendingApp) {
      return NextResponse.json(
        { error: 'An application with this email is already pending verification.' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const availStr = Array.isArray(availability) ? availability.join(', ') : (availability || '');
    const id = `app_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    let payload = {
      id,
      fullName,
      name: fullName,
      email: normalizedEmail,
      phone,
      field,
      type: field,
      specialty: specialty || '',
      quals: quals || '',
      qualifications: quals || '',
      availability: availStr,
      password: passwordHash,
      status: 'Pending Review',
      submittedAt: new Date().toISOString(),
    };

    let { error } = await supabase.from('providerApplications').insert([payload]);

    // Fallback for legacy schemas missing optional columns
    if (error && error.message && error.message.includes('column')) {
      console.warn('Retrying provider application insert with core columns:', error.message);
      payload = {
        id,
        name: fullName,
        email: normalizedEmail,
        phone,
        field,
        type: field,
        specialty: specialty || '',
        qualifications: quals || '',
        availability: availStr,
        password: passwordHash,
        status: 'Pending Review',
      };
      const retry = await supabase.from('providerApplications').insert([payload]);
      error = retry.error;
    }

    if (error) {
      console.error('Provider application insert error:', error);
      return NextResponse.json({ error: error.message || 'Database insert failed' }, { status: 500 });
    }

    return NextResponse.json({ application: sanitizeApplication(payload) }, { status: 201 });
  } catch (err) {
    console.error('Unexpected error in POST /api/provider-applications:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function GET(req) {
  try {
    const admin = getSessionAdmin(req);
    if (!admin) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });

    const { data: applications, error } = await supabase.from('providerApplications').select('*');
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ applications: (applications || []).map(sanitizeApplication) });
  } catch (err) {
    console.error('Unexpected error in GET /api/provider-applications:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
