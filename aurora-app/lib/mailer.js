import nodemailer from 'nodemailer';
import { supabase } from './supabase.js';

let transporter = null;
function getTransporter() {
  if (transporter) return transporter;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;

  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transporter;
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildEmailHtml({ title, greeting, intro, details = [], meetUrl, footerNote }) {
  const rows = details
    .filter((d) => d && d.value)
    .map(
      (d) =>
        `<tr><td style="padding:6px 10px;color:#5f665e;font-size:13px;border-bottom:1px solid #ece7da;">${escapeHtml(
          d.label
        )}</td><td style="padding:6px 10px;color:#121412;font-size:13px;font-weight:600;border-bottom:1px solid #ece7da;">${escapeHtml(
          d.value
        )}</td></tr>`
    )
    .join('');

  const meetBlock = meetUrl
    ? `<div style="margin:20px 0;padding:16px;background:#ebf5ee;border:1px solid #cfe7d6;border-radius:10px;text-align:center;">
         <div style="font-size:12px;font-weight:700;color:#1e5e3a;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Google Meet Consultation Link</div>
         <a href="${escapeHtml(
      meetUrl
    )}" style="display:inline-block;background:#1e5e3a;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:10px 20px;border-radius:8px;">Join Google Meet</a>
         <div style="margin-top:8px;font-size:12px;word-break:break-all;"><a href="${escapeHtml(
      meetUrl
    )}" style="color:#1e5e3a;">${escapeHtml(meetUrl)}</a></div>
       </div>`
    : '';

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;background:#faf7ee;padding:24px;color:#121412;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e6e1d4;border-radius:14px;padding:24px;">
        <div style="font-size:18px;font-weight:800;color:#1e5e3a;margin-bottom:4px;">Aurora Care</div>
        <h2 style="font-size:20px;margin:0 0 12px 0;color:#121412;">${escapeHtml(title)}</h2>
        <p style="font-size:14px;line-height:1.5;margin:0 0 10px 0;">${escapeHtml(greeting)}</p>
        <p style="font-size:14px;line-height:1.5;margin:0 0 16px 0;color:#333;">${escapeHtml(intro)}</p>
        ${meetBlock}
        ${rows
      ? `<table style="width:100%;border-collapse:collapse;background:#faf7ee;border-radius:8px;overflow:hidden;margin-bottom:16px;">${rows}</table>`
      : ''
    }
        ${footerNote
      ? `<p style="font-size:13px;line-height:1.5;color:#5f665e;margin:0 0 16px 0;">${escapeHtml(footerNote)}</p>`
      : ''
    }
        <div style="font-size:12px;color:#828a81;border-top:1px solid #ece7da;padding-top:12px;">
          Best regards,<br/>Aurora Care Team
        </div>
      </div>
    </div>
  `;
}

/**
 * Sends an email if SMTP_* env vars are configured.
 * Otherwise, records a mock email in the Supabase notifications table and console.
 */
export async function sendMail({ to, subject, text, html }) {
  if (!to) return null;
  const recordId = 'mail_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
  const now = new Date().toISOString();
  let mode = 'mock';

  const t = getTransporter();
  if (t) {
    try {
      await t.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to,
        subject,
        text,
        html: html || undefined,
      });
      mode = 'sent';
      console.log(`[SMTP EMAIL SENT] To: ${to} | Subject: ${subject}`);
    } catch (err) {
      mode = 'failed';
      console.error(`[SMTP EMAIL FAILED] To: ${to} | Error:`, err.message || err);
    }
  } else {
    console.log(`\n================== [MOCK EMAIL] ==================`);
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body:\n${text}`);
    console.log(`(Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS to send live emails)`);
    console.log(`==================================================\n`);
  }

  // Persist notification log to Supabase notifications table
  try {
    await supabase.from('notifications').insert([
      {
        id: recordId,
        date: now,
        to,
        subject,
        body: `[${mode.toUpperCase()}] ${text}`,
      },
    ]);
  } catch (dbErr) {
    console.error('Failed to save notification record to Supabase:', dbErr);
  }

  return { id: recordId, to, subject, text, sentAt: now, mode };
}

/**
 * Email #1 (Booking Made): sent immediately to both patient and provider with the Google Meet link.
 */
export function bookingEmails({ booking, provider, patient }) {
  const meetUrl = booking.meetUrl || '';
  const serviceLabel = `${booking.kind} (${provider?.specialty || provider?.role || booking.sub || 'Consultation'})`;

  const patientText =
    `Hi ${patient?.name || booking.patientName || 'there'},\n\n` +
    `Your booking with ${provider?.name || booking.providerName} is confirmed!\n\n` +
    `--- Appointment Details ---\n` +
    `• Booking ID: ${booking.id}\n` +
    `• Service: ${serviceLabel}\n` +
    `• Date: ${booking.date}\n` +
    `• Time: ${booking.time}\n` +
    `• Format: ${booking.plan || 'Standard'}\n` +
    `• Fee: ${booking.fee ? String(booking.fee).replace(/\$/g, '₹') : '—'}\n` +
    (meetUrl ? `• Google Meet Link: ${meetUrl}\n` : '') +
    `\n--- Service Provider Direct Contact ---\n` +
    `• Name: ${provider?.name || booking.providerName}\n` +
    `• Phone: ${provider?.phone || booking.providerPhone || 'Provided upon request'}\n` +
    `• Email: ${provider?.email || booking.providerEmail || 'Provided upon request'}\n\n` +
    `You will also receive a reminder email 10 minutes before your appointment with this Google Meet link.\n\n` +
    `Best regards,\n` +
    `Aurora Care Team`;

  const patientHtml = buildEmailHtml({
    title: 'Appointment Confirmed',
    greeting: `Hi ${patient?.name || booking.patientName || 'there'},`,
    intro: `Your booking with ${provider?.name || booking.providerName} is confirmed.`,
    meetUrl,
    details: [
      { label: 'Booking ID', value: booking.id },
      { label: 'Service', value: serviceLabel },
      { label: 'Date & Time', value: `${booking.date} at ${booking.time}` },
      { label: 'Format', value: booking.plan || 'Standard' },
      { label: 'Fee', value: booking.fee ? String(booking.fee).replace(/\$/g, '₹') : '—' },
      { label: 'Provider Phone', value: provider?.phone || booking.providerPhone || 'Provided upon request' },
      { label: 'Provider Email', value: provider?.email || booking.providerEmail || 'Provided upon request' },
    ],
    footerNote: 'You will also receive a reminder email 10 minutes before your slot with this Google Meet link.',
  });

  const providerEmail = provider?.email || booking.providerEmail;
  const providerText =
    `Hi ${provider?.name || booking.providerName},\n\n` +
    `You have received a new booking from ${patient?.name || booking.patientName}!\n\n` +
    `--- Booking Details ---\n` +
    `• Booking ID: ${booking.id}\n` +
    `• Date: ${booking.date}\n` +
    `• Time: ${booking.time}\n` +
    `• Consultation Format: ${booking.plan || 'Standard'}\n` +
    (meetUrl ? `• Google Meet Link: ${meetUrl}\n` : '') +
    `• Patient Notes: ${booking.notes || 'None'}\n\n` +
    `--- Patient Contact Info ---\n` +
    `• Name: ${patient?.name || booking.patientName}\n` +
    `• Phone: ${patient?.phone || booking.patientPhone || 'N/A'}\n` +
    `• Email: ${patient?.email || booking.patientEmail}\n\n` +
    `A 10-minute reminder email with the Google Meet link will also be sent before the slot.\n\n` +
    `Best regards,\n` +
    `Aurora Care Team`;

  const providerHtml = buildEmailHtml({
    title: 'New Appointment Received',
    greeting: `Hi ${provider?.name || booking.providerName},`,
    intro: `You have received a new booking from ${patient?.name || booking.patientName}.`,
    meetUrl,
    details: [
      { label: 'Booking ID', value: booking.id },
      { label: 'Date & Time', value: `${booking.date} at ${booking.time}` },
      { label: 'Format', value: booking.plan || 'Standard' },
      { label: 'Patient Name', value: patient?.name || booking.patientName },
      { label: 'Patient Phone', value: patient?.phone || booking.patientPhone || 'N/A' },
      { label: 'Patient Email', value: patient?.email || booking.patientEmail },
      { label: 'Notes', value: booking.notes || 'None' },
    ],
    footerNote: 'You will also receive a reminder email 10 minutes before the appointment starts.',
  });

  const jobs = [
    sendMail({
      to: patient?.email || booking.patientEmail,
      subject: `Your Aurora Care booking with ${provider?.name || booking.providerName} is confirmed`,
      text: patientText,
      html: patientHtml,
    }),
  ];

  if (providerEmail) {
    jobs.push(
      sendMail({
        to: providerEmail,
        subject: `New Aurora Care appointment with ${patient?.name || booking.patientName} (${booking.date})`,
        text: providerText,
        html: providerHtml,
      })
    );
  }

  return Promise.all(jobs);
}

/**
 * Email #1 (Cancelled): sent immediately to both patient and provider.
 */
export function cancellationEmails({ booking, provider, patient, cancelledBy }) {
  const providerName = provider?.name || booking.providerName;
  const patientName = patient?.name || booking.patientName || 'there';

  const patientText =
    `Hi ${patientName},\n\n` +
    `Your booking with ${providerName} for ${booking.date} at ${booking.time} has been CANCELLED.\n\n` +
    `• Booking ID: ${booking.id}\n` +
    `• Provider: ${providerName}\n` +
    `• Date & Time: ${booking.date} at ${booking.time}\n` +
    `• Status: Cancelled\n\n` +
    `If you wish to reschedule, you can book a new slot anytime through Aurora Care.\n\n` +
    `Best regards,\n` +
    `Aurora Care Team`;

  const patientHtml = buildEmailHtml({
    title: 'Appointment Cancelled',
    greeting: `Hi ${patientName},`,
    intro: `Your booking with ${providerName} for ${booking.date} at ${booking.time} has been cancelled.`,
    details: [
      { label: 'Booking ID', value: booking.id },
      { label: 'Provider', value: providerName },
      { label: 'Date & Time', value: `${booking.date} at ${booking.time}` },
      { label: 'Status', value: 'Cancelled' },
    ],
    footerNote: 'You can book a new slot anytime through Aurora Care.',
  });

  const providerEmail = provider?.email || booking.providerEmail;
  const providerText =
    `Hi ${providerName},\n\n` +
    `The appointment on ${booking.date} at ${booking.time} with patient ${patient?.name || booking.patientName || booking.patientEmail} has been CANCELLED.\n\n` +
    `That time slot has now been reopened in your schedule for other patients.\n\n` +
    `Best regards,\n` +
    `Aurora Care Team`;

  const providerHtml = buildEmailHtml({
    title: 'Appointment Cancelled',
    greeting: `Hi ${providerName},`,
    intro: `The appointment on ${booking.date} at ${booking.time} with ${patient?.name || booking.patientName || booking.patientEmail} has been cancelled.`,
    details: [
      { label: 'Booking ID', value: booking.id },
      { label: 'Patient', value: patient?.name || booking.patientName || booking.patientEmail },
      { label: 'Date & Time', value: `${booking.date} at ${booking.time}` },
      { label: 'Cancelled By', value: cancelledBy || booking.patientEmail },
    ],
    footerNote: 'That time slot has now been reopened in your schedule.',
  });

  const jobs = [
    sendMail({
      to: booking.patientEmail,
      subject: `Cancelled: Booking with ${providerName} on ${booking.date}`,
      text: patientText,
      html: patientHtml,
    }),
  ];

  if (providerEmail) {
    jobs.push(
      sendMail({
        to: providerEmail,
        subject: `Cancellation notice: Appointment with ${patient?.name || booking.patientName || booking.patientEmail} on ${booking.date}`,
        text: providerText,
        html: providerHtml,
      })
    );
  }

  return Promise.all(jobs);
}

/**
 * Email #2 (10-minute Reminder): sent 10 minutes before the booked slot with the Google Meet link
 * to both patient and provider.
 */
export function reminderEmails({ booking, provider, patient }) {
  const meetUrl = booking.meetUrl || '';
  const providerName = provider?.name || booking.providerName;
  const patientName = patient?.name || booking.patientName || 'there';
  const patientEmail = patient?.email || booking.patientEmail;
  const providerEmail = provider?.email || booking.providerEmail;

  const patientText =
    `Hi ${patientName},\n\n` +
    `Reminder: Your Aurora Care appointment with ${providerName} starts in about 10 minutes!\n\n` +
    `--- Appointment Details ---\n` +
    `• Booking ID: ${booking.id}\n` +
    `• Provider: ${providerName}\n` +
    `• Date: ${booking.date}\n` +
    `• Time: ${booking.time}\n` +
    `• Format: ${booking.plan || 'Standard'}\n` +
    (meetUrl ? `• Join Google Meet: ${meetUrl}\n` : '') +
    `\nPlease click the Google Meet link above a couple of minutes early to join.\n\n` +
    `Best regards,\n` +
    `Aurora Care Team`;

  const patientHtml = buildEmailHtml({
    title: 'Appointment Starts in 10 Minutes',
    greeting: `Hi ${patientName},`,
    intro: `Your Aurora Care appointment with ${providerName} is starting in about 10 minutes.`,
    meetUrl,
    details: [
      { label: 'Booking ID', value: booking.id },
      { label: 'Provider', value: providerName },
      { label: 'Date & Time', value: `${booking.date} at ${booking.time}` },
      { label: 'Format', value: booking.plan || 'Standard' },
    ],
    footerNote: 'Please join using the Google Meet button above a couple of minutes before your scheduled slot.',
  });

  const providerText =
    `Hi ${providerName},\n\n` +
    `Reminder: Your Aurora Care appointment with patient ${patientName} starts in about 10 minutes!\n\n` +
    `--- Appointment Details ---\n` +
    `• Booking ID: ${booking.id}\n` +
    `• Patient: ${patientName} (${patientEmail})\n` +
    `• Date: ${booking.date}\n` +
    `• Time: ${booking.time}\n` +
    `• Format: ${booking.plan || 'Standard'}\n` +
    (meetUrl ? `• Join Google Meet: ${meetUrl}\n` : '') +
    `\nBest regards,\n` +
    `Aurora Care Team`;

  const providerHtml = buildEmailHtml({
    title: 'Upcoming Appointment in 10 Minutes',
    greeting: `Hi ${providerName},`,
    intro: `Your appointment with patient ${patientName} is starting in about 10 minutes.`,
    meetUrl,
    details: [
      { label: 'Booking ID', value: booking.id },
      { label: 'Patient', value: patientName },
      { label: 'Patient Email', value: patientEmail },
      { label: 'Date & Time', value: `${booking.date} at ${booking.time}` },
      { label: 'Format', value: booking.plan || 'Standard' },
    ],
    footerNote: 'Use the Google Meet button above to start the session.',
  });

  const jobs = [
    sendMail({
      to: patientEmail,
      subject: `Reminder (10 mins): Appointment with ${providerName} at ${booking.time}`,
      text: patientText,
      html: patientHtml,
    }),
  ];

  if (providerEmail) {
    jobs.push(
      sendMail({
        to: providerEmail,
        subject: `Reminder (10 mins): Appointment with ${patientName} at ${booking.time}`,
        text: providerText,
        html: providerHtml,
      })
    );
  }

  return Promise.all(jobs);
}
