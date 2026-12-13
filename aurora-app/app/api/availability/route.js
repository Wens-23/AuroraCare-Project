import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';
import { getProviderSlotsForDate, normalizeTimeOption } from '../../../lib/slots';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const providerId = searchParams.get('providerId');
    const date = searchParams.get('date');

    if (!providerId || !date) {
      return NextResponse.json({ error: 'providerId and date are required.' }, { status: 400, headers: NO_CACHE_HEADERS });
    }

    // Look up provider in doctors or caretakers table to retrieve custom service availability time
    let provider = null;
    const { data: docs } = await supabase.from('doctors').select('*').eq('id', providerId);
    if (docs && docs.length > 0) {
      provider = docs[0];
    } else {
      const { data: cts } = await supabase.from('caretakers').select('*').eq('id', providerId);
      if (cts && cts.length > 0) provider = cts[0];
    }

    if (!provider) {
      return NextResponse.json({ error: 'Provider not found.' }, { status: 404, headers: NO_CACHE_HEADERS });
    }

    const { slots: baseSlots, unavailableReason } = getProviderSlotsForDate(provider, date);
    if (unavailableReason) {
      return NextResponse.json(
        {
          slots: [],
          message: unavailableReason,
          providerHours: {
            from: normalizeTimeOption(provider.availableFrom) || '9:00 AM',
            to: normalizeTimeOption(provider.availableTo) || '5:00 PM',
          },
        },
        { headers: NO_CACHE_HEADERS }
      );
    }

    // Check for existing bookings on this date for this provider
    const { data: bookings, error } = await supabase
      .from('bookings')
      .select('time')
      .eq('providerId', providerId)
      .eq('date', date)
      .eq('status', 'Upcoming');

    if (error) {
      console.error('Error fetching bookings for availability:', error);
      return NextResponse.json({ error: error.message }, { status: 500, headers: NO_CACHE_HEADERS });
    }

    const bookedTimes = new Set((bookings || []).map((b) => b.time));

    const slots = baseSlots.map((s) => ({
      time: s.time,
      period: s.period,
      status: bookedTimes.has(s.time) ? 'booked' : 'available',
    }));

    return NextResponse.json(
      {
        slots,
        providerHours: {
          from: normalizeTimeOption(provider.availableFrom) || '8:00 AM',
          to: normalizeTimeOption(provider.availableTo) || '7:30 PM',
        },
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err) {
    console.error('Availability route error:', err);
    return NextResponse.json({ error: err.message || 'Failed to calculate availability' }, { status: 500, headers: NO_CACHE_HEADERS });
  }
}
