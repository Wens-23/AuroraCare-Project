// All slots are open by default for every date. A slot only becomes
// unavailable once another patient has an Upcoming booking with the same
// provider at that exact date + time. Cancelling a booking frees the slot
// back up automatically, since availability is computed live from bookings.

function pad(n) {
  return n.toString().padStart(2, '0');
}

export function to12h(hour24, minute) {
  const period = hour24 < 12 ? 'AM' : 'PM';
  let h = hour24 % 12;
  if (h === 0) h = 12;
  return `${h}:${pad(minute)} ${period}`;
}

export function periodFor(hour24) {
  if (hour24 < 12) return 'Morning';
  if (hour24 < 17) return 'Afternoon';
  return 'Evening';
}

export function parseTimeToMinutes(str) {
  if (!str) return null;
  const s = str.trim().toUpperCase();
  const match12 = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (match12) {
    let hour = parseInt(match12[1], 10);
    const minute = match12[2] ? parseInt(match12[2], 10) : 0;
    const meridian = match12[3];
    if (meridian === 'AM' && hour === 12) hour = 0;
    if (meridian === 'PM' && hour !== 12) hour += 12;
    return hour * 60 + minute;
  }
  const match24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hour = parseInt(match24[1], 10);
    const minute = parseInt(match24[2], 10);
    return hour * 60 + minute;
  }
  return null;
}

export function generateSlotsBetween(startStr, endStr) {
  const startMin = parseTimeToMinutes(startStr);
  const endMin = parseTimeToMinutes(endStr);

  // Fallback to standard day hours (8:00 AM to 7:30 PM) if invalid or inverted
  if (startMin === null || endMin === null || startMin >= endMin) {
    return generateDaySlots();
  }

  const slots = [];
  for (let m = startMin; m < endMin; m += 30) {
    const hour = Math.floor(m / 60);
    const minute = m % 60;
    slots.push({
      time: to12h(hour, minute),
      period: periodFor(hour),
    });
  }

  // If the range was so small no slot was added, at least add the start slot
  if (slots.length === 0) {
    const hour = Math.floor(startMin / 60);
    const minute = startMin % 60;
    slots.push({
      time: to12h(hour, minute),
      period: periodFor(hour),
    });
  }

  return slots;
}

export function generateDaySlots() {
  const slots = [];
  for (let h = 8; h <= 19; h++) {
    for (const m of [0, 30]) {
      if (h === 19 && m === 30) continue; // stop at 7:30 PM
      slots.push({ time: to12h(h, m), period: periodFor(h) });
    }
  }
  return slots;
}

export function normalizeTimeOption(str) {
  const mins = parseTimeToMinutes(str);
  if (mins === null) return str || '';
  return to12h(Math.floor(mins / 60), mins % 60);
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function getDayNameFromDateStr(dateStr) {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [year, month, day] = parts;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return Number.isNaN(dt.getTime()) ? null : WEEKDAYS[dt.getUTCDay()];
}

export function getProviderSlotsForDate(provider, dateStr) {
  if (provider && provider.availableDays && dateStr) {
    const dayName = getDayNameFromDateStr(dateStr);
    if (dayName) {
      const allowedDays = provider.availableDays
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean);
      if (allowedDays.length > 0 && !allowedDays.includes(dayName.toLowerCase())) {
        return {
          slots: [],
          unavailableReason: `${provider.name || 'Provider'} is not available on ${dayName}s.`,
        };
      }
    }
  }

  const baseSlots = (provider && provider.availableFrom && provider.availableTo)
    ? generateSlotsBetween(provider.availableFrom, provider.availableTo)
    : ALL_SLOTS;

  return { slots: baseSlots, unavailableReason: null };
}

export const ALL_SLOTS = generateDaySlots();

// Standard 30-minute time intervals across the day for dropdowns
export const TIME_OPTIONS = (() => {
  const list = [];
  for (let h = 6; h <= 22; h++) {
    for (const m of [0, 30]) {
      list.push(to12h(h, m));
    }
  }
  return list;
})();

/**
 * Computes UTC ISO timestamps for slot start, slot end (+30 min), and
 * reminderTime (-10 min before slot start).
 */
export function computeSlotTimestamps(dateStr, timeStr, clientSlotStartIso) {
  let slotStart = null;

  if (clientSlotStartIso) {
    const parsed = new Date(clientSlotStartIso);
    if (!Number.isNaN(parsed.getTime())) {
      slotStart = parsed;
    }
  }

  if (!slotStart && dateStr && timeStr) {
    const parts = dateStr.split('-').map((n) => parseInt(n, 10));
    const minutes = parseTimeToMinutes(timeStr);
    if (parts.length === 3 && !parts.some(Number.isNaN) && minutes !== null) {
      const [year, month, day] = parts;
      const hour = Math.floor(minutes / 60);
      const minute = minutes % 60;
      const offsetMinutes = Number(process.env.APP_TIMEZONE_OFFSET_MINUTES ?? 330);
      const utcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0) - offsetMinutes * 60 * 1000;
      slotStart = new Date(utcMs);
    }
  }

  if (!slotStart || Number.isNaN(slotStart.getTime())) {
    return { startIso: null, endIso: null, reminderTime: null };
  }

  const slotEnd = new Date(slotStart.getTime() + 30 * 60 * 1000);
  const reminderTime = new Date(slotStart.getTime() - 10 * 60 * 1000);

  return {
    startIso: slotStart.toISOString(),
    endIso: slotEnd.toISOString(),
    reminderTime: reminderTime.toISOString(),
  };
}
