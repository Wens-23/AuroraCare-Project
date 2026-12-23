import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/supabase';
import { getSessionAdmin } from '../../../../lib/auth';
import { reminderEmails } from '../../../../lib/mailer';
import { generateDemoMeetUrl } from '../../../../lib/googleMeet';

export const dynamic = 'force-dynamic';

function isAuthorized(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;

  if (getSessionAdmin(req)) return true;

  const authHeader = req.headers.get('authorization') || '';
  if (authHeader === `Bearer ${secret}`) return true;

  const { searchParams } = new URL(req.url);
  if (searchParams.get('secret') === secret) return true;

  return false;
}

async function processDueReminders(req) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const nowMs = Date.now();
  const { data: pendingBookings, error } = await supabase
    .from('bookings')
    .select('*')
    .eq('status', 'Upcoming')
    .or('reminderStatus.eq.pending,reminderStatus.is.null');

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const candidates = pendingBookings || [];
  let sentCount = 0;
  let failedCount = 0;
  let expiredCount = 0;
  const results = [];

  for (const booking of candidates) {
    if (!booking.reminderTime) continue;

    const reminderMs = new Date(booking.reminderTime).getTime();
    if (Number.isNaN(reminderMs)) continue;

    // Not due yet (more than 10 minutes before slot start)
    if (nowMs < reminderMs) continue;

    // Slot start is 10 minutes after reminderTime; expire if >30 minutes past slot start
    const slotStartMs = reminderMs + 10 * 60 * 1000;
    if (nowMs > slotStartMs + 30 * 60 * 1000) {
      let expireQuery = supabase
        .from('bookings')
        .update({ reminderStatus: 'expired' })
        .eq('id', booking.id);
      if (booking.reminderStatus === null || booking.reminderStatus === undefined) {
        expireQuery = expireQuery.is('reminderStatus', null);
      } else {
        expireQuery = expireQuery.eq('reminderStatus', 'pending');
      }
      await expireQuery;
      expiredCount += 1;
      results.push({ id: booking.id, status: 'expired' });
      continue;
    }

    // Atomically claim this booking so concurrent cron invocations cannot send twice
    let claimQuery = supabase
      .from('bookings')
      .update({ reminderStatus: 'sending' })
      .eq('id', booking.id);
    if (booking.reminderStatus === null || booking.reminderStatus === undefined) {
      claimQuery = claimQuery.is('reminderStatus', null);
    } else {
      claimQuery = claimQuery.eq('reminderStatus', 'pending');
    }
    const { data: claimedRows, error: claimErr } = await claimQuery.select('*');

    if (claimErr || !claimedRows || claimedRows.length === 0) {
      continue;
    }

    const claimed = claimedRows[0];

    try {
      if (!claimed.meetUrl) {
        claimed.meetUrl = generateDemoMeetUrl();
        await supabase
          .from('bookings')
          .update({ meetUrl: claimed.meetUrl, meetingStatus: claimed.meetingStatus || 'demo' })
          .eq('id', claimed.id);
      }

      const providerTable = claimed.kind === 'Doctor' ? 'doctors' : 'caretakers';
      let provider = null;
      if (claimed.providerId) {
        const { data: providers } = await supabase.from(providerTable).select('*').eq('id', claimed.providerId);
        if (providers && providers.length > 0) provider = providers[0];
      }

      let patient = null;
      if (claimed.patientEmail) {
        const { data: patients } = await supabase.from('users').select('*').eq('email', claimed.patientEmail);
        if (patients && patients.length > 0) patient = patients[0];
      }

      const mailResults = await reminderEmails({
        booking: claimed,
        provider,
        patient,
      });

      const anyFailed = mailResults.some((r) => r && r.mode === 'failed');
      const finalStatus = anyFailed ? 'failed' : 'sent';

      await supabase
        .from('bookings')
        .update({ reminderStatus: finalStatus })
        .eq('id', claimed.id);

      if (finalStatus === 'sent') {
        sentCount += 1;
      } else {
        failedCount += 1;
      }
      results.push({
        id: claimed.id,
        status: finalStatus,
        meetUrl: claimed.meetUrl,
        recipients: mailResults.filter(Boolean).map((r) => ({ to: r.to, mode: r.mode })),
      });
    } catch (err) {
      console.error(`Failed sending 10-min reminder for ${claimed.id}:`, err);
      await supabase
        .from('bookings')
        .update({ reminderStatus: 'failed' })
        .eq('id', claimed.id);
      failedCount += 1;
      results.push({ id: claimed.id, status: 'failed', error: err.message || 'Unknown error' });
    }
  }

  return NextResponse.json({
    ok: true,
    checked: candidates.length,
    sent: sentCount,
    failed: failedCount,
    expired: expiredCount,
    results,
  });
}

export async function GET(req) {
  return processDueReminders(req);
}

export async function POST(req) {
  return processDueReminders(req);
}
