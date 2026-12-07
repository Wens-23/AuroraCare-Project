import crypto from 'crypto';

function randomLetters(length) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

/**
 * Generates a Google Meet-formatted fallback URL for demo mode when Google
 * Calendar OAuth credentials are not configured.
 */
export function generateDemoMeetUrl() {
  return `https://meet.google.com/${randomLetters(3)}-${randomLetters(4)}-${randomLetters(3)}`;
}

async function getGoogleAccessToken() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) {
    return null;
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: GOOGLE_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google OAuth token error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return data.access_token || null;
}

/**
 * Creates a Google Meet link via Google Calendar API when Google OAuth env vars
 * are configured; otherwise returns a demo Google Meet link so bookings succeed.
 */
export async function createGoogleMeetLink({ booking, provider, patient, startIso, endIso }) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN, GOOGLE_CALENDAR_ID } = process.env;

  if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_REFRESH_TOKEN && startIso && endIso) {
    try {
      const accessToken = await getGoogleAccessToken();
      if (accessToken) {
        const calendarId = encodeURIComponent(GOOGLE_CALENDAR_ID || 'primary');
        const attendees = [];
        if (patient?.email) attendees.push({ email: patient.email, displayName: patient.name || undefined });
        if (provider?.email && provider.email.includes('@') && !provider.email.endsWith('.demo')) {
          attendees.push({ email: provider.email, displayName: provider.name || undefined });
        }

        const eventBody = {
          summary: `Aurora Care Consultation: ${provider?.name || booking.providerName} & ${patient?.name || booking.patientName}`,
          description: [
            `Booking ID: ${booking.id}`,
            `Service: ${booking.kind} (${booking.sub || provider?.specialty || provider?.role || 'Consultation'})`,
            `Format: ${booking.plan || 'Standard'}`,
            booking.notes ? `Notes: ${booking.notes}` : null,
          ]
            .filter(Boolean)
            .join('\n'),
          start: { dateTime: startIso },
          end: { dateTime: endIso },
          attendees: attendees.length ? attendees : undefined,
          conferenceData: {
            createRequest: {
              requestId: booking.id,
              conferenceSolutionKey: { type: 'hangoutsMeet' },
            },
          },
        };

        const res = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?conferenceDataVersion=1`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(eventBody),
          }
        );

        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`Google Calendar API error (${res.status}): ${errText}`);
        }

        const event = await res.json();
        const videoEntry = event.conferenceData?.entryPoints?.find((e) => e.entryPointType === 'video');
        const meetUrl = event.hangoutLink || videoEntry?.uri || generateDemoMeetUrl();

        return {
          meetUrl,
          calendarEventId: event.id || null,
          meetingStatus: event.hangoutLink || videoEntry?.uri ? 'created' : 'demo',
        };
      }
    } catch (err) {
      console.error('[GOOGLE MEET] Falling back to demo link due to API error:', err.message || err);
    }
  }

  return {
    meetUrl: generateDemoMeetUrl(),
    calendarEventId: null,
    meetingStatus: 'demo',
  };
}

/**
 * Deletes a previously created Google Calendar event when a booking is cancelled.
 */
export async function deleteGoogleCalendarEvent(calendarEventId) {
  if (!calendarEventId) return;
  try {
    const accessToken = await getGoogleAccessToken();
    if (!accessToken) return;

    const calendarId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID || 'primary');
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(calendarEventId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!res.ok && res.status !== 404 && res.status !== 410) {
      console.warn(`[GOOGLE MEET] Failed to delete calendar event ${calendarEventId}: ${res.status}`);
    }
  } catch (err) {
    console.error('[GOOGLE MEET] Error deleting calendar event:', err.message || err);
  }
}
