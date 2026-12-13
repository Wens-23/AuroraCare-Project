import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/supabase';
import { getSessionProvider } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

export async function GET(req) {
  const session = getSessionProvider(req);
  if (!session) return NextResponse.json({ provider: null });

  const tableName = session.kind === 'Doctor' ? 'doctors' : 'caretakers';
  const { data, error } = await supabase.from(tableName).select('*').eq('id', session.id);
  if (error || !data || data.length === 0) {
    return NextResponse.json({ provider: null });
  }

  const { password: _pw, ...safeProvider } = data[0];
  return NextResponse.json({ provider: { ...safeProvider, kind: session.kind } });
}
