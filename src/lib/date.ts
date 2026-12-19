const IST_TZ = 'Asia/Kolkata';

/**
 * Parses database timestamps (including naive Postgres `timestamp without time zone`
 * strings that represent UTC without a trailing `Z`) consistently on server and browser.
 */
export function parseDbDate(input?: string | Date | null): Date | null {
  if (!input) return null;
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }

  let trimmed = String(input).trim();
  if (!trimmed) return null;

  // Normalize "YYYY-MM-DD HH:MM:SS..." to ISO and treat timezone-less DB strings as UTC
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(trimmed)) {
    trimmed = trimmed.replace(' ', 'T');
    if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
      trimmed = `${trimmed}Z`;
    }
  }

  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatIstDate(input?: string | Date | null, withYear = false): string {
  const d = parseDbDate(input);
  if (!d) return '';
  try {
    return new Intl.DateTimeFormat('hi-IN', {
      timeZone: IST_TZ,
      day: 'numeric',
      month: 'short',
      ...(withYear ? { year: 'numeric' } : {}),
    }).format(d);
  } catch {
    return '';
  }
}

export function formatIstDateLong(input?: string | Date | null): string {
  const d = parseDbDate(input);
  if (!d) return '';
  try {
    return new Intl.DateTimeFormat('hi-IN', {
      timeZone: IST_TZ,
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    return '';
  }
}

export function formatIstDateTime(input?: string | Date | null): string {
  const d = parseDbDate(input);
  if (!d) return '';
  try {
    return new Intl.DateTimeFormat('hi-IN', {
      timeZone: IST_TZ,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return '';
  }
}

export function formatRelativeIst(
  input?: string | Date | null,
  referenceMs?: number
): string {
  const d = parseDbDate(input);
  if (!d) return '';
  const now = referenceMs ?? Date.now();
  const diffSec = Math.floor((now - d.getTime()) / 1000);
  if (diffSec < 90) return 'अभी';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} मिनट पहले`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs} घंटे पहले`;
  return formatIstDate(d, true);
}

export function formatHeaderIstClock(nowMs: number): string {
  const d = new Date(nowMs);
  if (Number.isNaN(d.getTime())) return 'Live Desk · IST';
  try {
    const datePart = new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TZ,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
    const timePart = new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TZ,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
      .format(d)
      .toUpperCase();
    return `${datePart} · ${timePart} IST`;
  } catch {
    return 'Live Desk · IST';
  }
}
