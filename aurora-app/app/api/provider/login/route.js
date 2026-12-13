import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { supabase } from '../../../../lib/supabase';
import { signSession, PROVIDER_COOKIE_NAME } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

export async function POST(req) {
  try {
    const body = await req.json();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const [docsRes, ctsRes] = await Promise.all([
      supabase.from('doctors').select('*'),
      supabase.from('caretakers').select('*'),
    ]);

    const doctorMatch = (docsRes.data || []).find((d) => (d.email || '').trim().toLowerCase() === email);
    const caretakerMatch = !doctorMatch
      ? (ctsRes.data || []).find((c) => (c.email || '').trim().toLowerCase() === email)
      : null;

    const matched = doctorMatch || caretakerMatch;
    const kind = doctorMatch ? 'Doctor' : 'Caretaker';

    if (!matched) {
      // Check if they have a pending or rejected application to give accurate verification feedback
      const { data: apps } = await supabase.from('providerApplications').select('email, status, submittedAt');
      const matchingApps = (apps || [])
        .filter((a) => (a.email || '').trim().toLowerCase() === email)
        .sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));

      if (matchingApps.length > 0) {
        const latest = matchingApps[0];
        if (latest.status === 'Pending Review') {
          return NextResponse.json(
            { error: 'Your provider application is still pending verification by the Aurora Credentialing Board.' },
            { status: 403 }
          );
        }
        if (latest.status === 'Rejected') {
          return NextResponse.json(
            { error: 'Your provider application was not approved. Please contact support for details.' },
            { status: 403 }
          );
        }
      }

      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    if (!matched.password) {
      return NextResponse.json(
        { error: 'No portal password is set for this verified account yet. Ask an administrator to set your password.' },
        { status: 403 }
      );
    }

    const ok = await bcrypt.compare(password, matched.password);
    if (!ok) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const token = signSession({
      type: 'provider',
      id: matched.id,
      kind,
      email: matched.email,
      name: matched.name,
    });

    const { password: _pw, ...safeProvider } = matched;
    const res = NextResponse.json({ provider: { ...safeProvider, kind } });
    res.cookies.set(PROVIDER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    console.error('Provider login error:', err);
    return NextResponse.json({ error: err.message || 'Sign in failed.' }, { status: 500 });
  }
}
