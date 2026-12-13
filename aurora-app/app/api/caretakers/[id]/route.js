import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { supabase } from '../../../../lib/supabase';
import { getSessionAdmin } from '../../../../lib/auth';

export async function PATCH(req, { params }) {
  const admin = getSessionAdmin(req);
  if (!admin) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });

  const body = await req.json();
  const password = (body.password || '').trim();
  if (password.length < 6) {
    return NextResponse.json({ error: 'Portal password must be at least 6 characters.' }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { data, error } = await supabase
    .from('caretakers')
    .update({ password: passwordHash })
    .eq('id', params.id)
    .select('id, name, email');

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data || data.length === 0) return NextResponse.json({ error: 'Caretaker not found.' }, { status: 404 });

  return NextResponse.json({ ok: true, caretaker: data[0] });
}

export async function DELETE(req, { params }) {
  const admin = getSessionAdmin(req);
  if (!admin) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });

  const { data: caretakers, error: fetchErr } = await supabase.from('caretakers').select('id').eq('id', params.id);
  if (fetchErr || !caretakers || caretakers.length === 0) {
    return NextResponse.json({ error: 'Caretaker not found.' }, { status: 404 });
  }

  const { error } = await supabase.from('caretakers').delete().eq('id', params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
