import { NextResponse } from 'next/server';
import { PROVIDER_COOKIE_NAME } from '../../../../lib/auth';

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PROVIDER_COOKIE_NAME, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
