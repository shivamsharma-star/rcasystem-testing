import type { WorkshopEventRecord } from '@/types/rca';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIsoDateParts(raw?: string | null): { year: number; month: number; day: number } | null {
  const clean = (raw || '').trim();
  const match = clean.match(ISO_DATE_RE);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function isValidIsoDate(raw?: string | null): boolean {
  return parseIsoDateParts(raw) !== null;
}

export function getWorkshopStartDate(ev: Pick<WorkshopEventRecord, 'date' | 'startDate'>): string {
  return (ev.startDate || ev.date || '').trim();
}

export function getWorkshopEndDate(
  ev: Pick<WorkshopEventRecord, 'date' | 'startDate' | 'endDate'>
): string {
  const start = getWorkshopStartDate(ev);
  const end = (ev.endDate || '').trim();
  if (end && (!start || end >= start)) return end;
  return start;
}

export function isWorkshopUpcomingOrOngoing(
  ev: Pick<WorkshopEventRecord, 'status' | 'date' | 'startDate' | 'endDate'>,
  todayIst: string
): boolean {
  if (ev.status !== 'live') return false;
  const end = getWorkshopEndDate(ev);
  return Boolean(end && end >= todayIst);
}

/**
 * Formats single-day or multi-day workshop dates cleanly:
 * - Single day:        "30 Jan 2027"
 * - Same month range:  "30–31 Jan 2027"
 * - Cross-month range: "30 Jan – 2 Feb 2027"
 * - Cross-year range:  "30 Dec 2026 – 2 Jan 2027"
 */
export function formatWorkshopDateRange(
  startDate?: string | null,
  endDate?: string | null
): string {
  const startRaw = (startDate || '').trim();
  const endRaw = (endDate || '').trim();
  const s = parseIsoDateParts(startRaw);
  if (!s) return startRaw || 'TBD';

  const e = parseIsoDateParts(endRaw);
  if (!e || endRaw <= startRaw) {
    return `${s.day} ${SHORT_MONTHS[s.month - 1]} ${s.year}`;
  }

  if (s.year === e.year && s.month === e.month) {
    return `${s.day}–${e.day} ${SHORT_MONTHS[s.month - 1]} ${s.year}`;
  }

  if (s.year === e.year) {
    return `${s.day} ${SHORT_MONTHS[s.month - 1]} – ${e.day} ${SHORT_MONTHS[e.month - 1]} ${s.year}`;
  }

  return `${s.day} ${SHORT_MONTHS[s.month - 1]} ${s.year} – ${e.day} ${SHORT_MONTHS[e.month - 1]} ${e.year}`;
}

export function validateWorkshopDateRange(
  startDate: string,
  endDate?: string | null
): { ok: true; startDate: string; endDate: string } | { ok: false; error: string } {
  const cleanStart = startDate.trim();
  if (!isValidIsoDate(cleanStart)) {
    return { ok: false, error: 'Please provide a valid Start Date (YYYY-MM-DD).' };
  }
  const cleanEnd = (endDate || '').trim() || cleanStart;
  if (!isValidIsoDate(cleanEnd)) {
    return { ok: false, error: 'Please provide a valid End Date (YYYY-MM-DD).' };
  }
  if (cleanEnd < cleanStart) {
    return { ok: false, error: 'End Date cannot be earlier than Start Date.' };
  }
  return { ok: true, startDate: cleanStart, endDate: cleanEnd };
}
