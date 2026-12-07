import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/supabase';
import { getSessionAdmin } from '../../../../lib/auth';

function parseNotification(n) {
  let mode = n.mode || 'mock';
  const body = n.body || '';
  if (!n.mode) {
    if (body.startsWith('[SENT]')) mode = 'sent';
    else if (body.startsWith('[FAILED]')) mode = 'failed';
    else if (body.startsWith('[MOCK]')) mode = 'mock';
  }
  return {
    ...n,
    mode,
    sentAt: n.sentAt || n.date || new Date().toISOString(),
  };
}

export async function GET(req) {
  const admin = getSessionAdmin(req);
  if (!admin) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });

  const { data: notifications, error } = await supabase
    .from('notifications')
    .select('*')
    .order('date', { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ notifications: (notifications || []).map(parseNotification) });
}
