export const TURKEY_TIME_ZONE = 'Europe/Istanbul';
export const TURKEY_UTC_OFFSET = '+03:00';

const MS_PER_DAY = 86_400_000;

const partsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: TURKEY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const trDateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TURKEY_TIME_ZONE,
});

const trDateTimeFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: TURKEY_TIME_ZONE,
});

const trTimeFormatter = new Intl.DateTimeFormat('tr-TR', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: TURKEY_TIME_ZONE,
});

function toValidDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function extractTurkeyParts(date: Date): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
} {
  const parts = partsFormatter.formatToParts(date);
  const lookup: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      lookup[part.type] = part.value;
    }
  }
  const hour = lookup.hour === '24' ? '00' : (lookup.hour ?? '00');
  return {
    year: lookup.year ?? '1970',
    month: lookup.month ?? '01',
    day: lookup.day ?? '01',
    hour,
    minute: lookup.minute ?? '00',
  };
}

/**
 * Interprets a `YYYY-MM-DD` date and `HH:mm` time strictly in Turkey time
 * (`Europe/Istanbul`, UTC+03:00) regardless of the browser's local timezone.
 */
export function combineTurkeyDateTimeToIso(datePart: string, timePart = '13:00'): string | null {
  const trimmedDate = datePart.trim();
  if (!trimmedDate) return null;

  const dateMatch = trimmedDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) return null;

  const resolvedTime = (timePart || '13:00').trim();
  const timeMatch = resolvedTime.match(/^(\d{2}):(\d{2})$/);
  if (!timeMatch) return null;

  const yearNum = Number(dateMatch[1]);
  const monthNum = Number(dateMatch[2]);
  const dayNum = Number(dateMatch[3]);
  const hourNum = Number(timeMatch[1]);
  const minuteNum = Number(timeMatch[2]);

  if (
    monthNum < 1 || monthNum > 12
    || dayNum < 1 || dayNum > 31
    || hourNum < 0 || hourNum > 23
    || minuteNum < 0 || minuteNum > 59
  ) {
    return null;
  }

  const calendarCheck = new Date(Date.UTC(yearNum, monthNum - 1, dayNum));
  if (
    calendarCheck.getUTCFullYear() !== yearNum
    || calendarCheck.getUTCMonth() !== monthNum - 1
    || calendarCheck.getUTCDate() !== dayNum
  ) {
    return null;
  }

  return `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}T${timeMatch[1]}:${timeMatch[2]}:00${TURKEY_UTC_OFFSET}`;
}

/** Splits an ISO timestamp into `{ date, time }` strings in `Europe/Istanbul`. */
export function splitIsoToTurkeyDateTime(iso: string | null | undefined): { date: string; time: string } {
  const parsed = toValidDate(iso);
  if (!parsed) return { date: '', time: '' };
  const parts = extractTurkeyParts(parsed);
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** Returns `'YYYY-MM-DD'` in `Europe/Istanbul` for a Date or ISO string. */
export function getTurkeyDateKey(value: Date | string | null | undefined): string | null {
  const parsed = toValidDate(value);
  if (!parsed) return null;
  const parts = extractTurkeyParts(parsed);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Returns whole-day calendar difference (`target - now`) in `Europe/Istanbul`. */
export function getTurkeyCalendarDayDiff(targetIso: string, now: Date = new Date()): number | null {
  const targetKey = getTurkeyDateKey(targetIso);
  const todayKey = getTurkeyDateKey(now);
  if (!targetKey || !todayKey) return null;

  const [ty, tm, td] = targetKey.split('-').map(Number);
  const [ny, nm, nd] = todayKey.split('-').map(Number);
  const targetUtc = Date.UTC(ty, tm - 1, td);
  const todayUtc = Date.UTC(ny, nm - 1, nd);
  return Math.round((targetUtc - todayUtc) / MS_PER_DAY);
}

export function formatTurkeyDate(iso: string | null | undefined): string | null {
  const parsed = toValidDate(iso);
  return parsed ? trDateFormatter.format(parsed) : null;
}

export function formatTurkeyDateTime(iso: string | null | undefined): string | null {
  const parsed = toValidDate(iso);
  return parsed ? trDateTimeFormatter.format(parsed) : null;
}

export function formatTurkeyTime(iso: string | null | undefined): string | null {
  const parsed = toValidDate(iso);
  return parsed ? trTimeFormatter.format(parsed) : null;
}
