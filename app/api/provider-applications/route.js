import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
import { getSessionAdmin } from '../../../lib/auth';

export async function POST(req) {
  try {
    const body = await req.json();
    const { fullName, email, phone, field, specialty, quals, availability } = body;
    if (!fullName || !email || !phone || !field) {
      return NextResponse.json({ error: 'Name, email, phone, and field of work are required.' }, { status: 400 });
    }

    const availStr = Array.isArray(availability) ? availability.join(', ') : (availability || '');
    const id = `app_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    // Try primary insert with modern fields
    let payload = {
      id,
      fullName,
      name: fullName,
      email,
      phone,
      field,
      type: field,
      specialty: specialty || '',
      quals: quals || '',
      qualifications: quals || '',
      availability: availStr,
      status: 'Pending Review',
      submittedAt: new Date().toISOString(),
    };

    let { error } = await supabase.from('providerApplications').insert([payload]);

    // If schema strictly adheres to legacy schema.sql columns only, retry with base columns
    if (error && error.message && error.message.includes('column')) {
      console.warn('Retrying provider application insert with strict schema.sql columns:', error.message);
      payload = {
        id,
        name: fullName,
        email,
        phone,
        field,
        type: field,
        specialty: specialty || '',
        qualifications: quals || '',
        availability: availStr,
        status: 'Pending Review',
      };
      const retry = await supabase.from('providerApplications').insert([payload]);
      error = retry.error;
    }

    if (error) {
      console.error('Provider application insert error:', error);
      return NextResponse.json({ error: error.message || 'Database insert failed' }, { status: 500 });
    }

    return NextResponse.json({ application: payload }, { status: 201 });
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
    
    return NextResponse.json({ applications: applications || [] });
  } catch (err) {
    console.error('Unexpected error in GET /api/provider-applications:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
