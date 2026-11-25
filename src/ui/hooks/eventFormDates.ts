// Pure helpers for the admin event form (useAddEditEventViewModel): parse what the admin typed into
// an instant, format a stored instant back into the form's fields, and parse the price.
//
// Dates are validated here, not by `new Date(string)`: JS engines roll impossible dates over
// (2026-02-30 -> 2 March, T24:00 -> next day) instead of rejecting them (findings 23, 24). The form
// works in LOCAL time throughout, both directions (finding 25: the date used to be read in UTC).
// A DST-gap time (e.g. 29 Mar 02:30 in Europe/Zurich) is accepted and lands an hour later: see O9.

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

const pad = (n: number) => String(n).padStart(2, '0')

/** "YYYY-MM-DD" + "HH:MM" (local time) -> Date, or null if either is malformed or the day doesn't exist. */
export function parseLocalDateTime(dateRaw: string, timeRaw: string): Date | null {
  if (!DATE_RE.test(dateRaw) || !TIME_RE.test(timeRaw)) return null
  const [y, m, d] = dateRaw.split('-').map(Number)
  const [hh, mm] = timeRaw.split(':').map(Number)
  const date = new Date(y, m - 1, d, hh, mm)
  // An impossible day (Feb 30, Apr 31, Feb 29 in a non-leap year) rolls into the next month.
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null
  return date
}

/** The ISO instant for what the admin typed, or null if it isn't a valid local date and time. */
export function buildISO(dateRaw: string, timeRaw: string): string | null {
  return parseLocalDateTime(dateRaw, timeRaw)?.toISOString() ?? null
}

/** A stored instant -> the form's date field, "YYYY-MM-DD" in local time ('' if none). */
export function formatLocalDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** A stored instant -> the form's time field, "HH:MM" in local time ('' if none). */
export function formatLocalTime(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const AMOUNT_RE = /^\d+([.,]\d+)?$/

/**
 * The price field -> amount. Empty -> null (no amount). A non-negative number, with "." or the Swiss
 * decimal "," (findings 32-34) -> that number. Anything else (letters, a minus sign) -> undefined.
 */
export function parseAmount(raw: string): number | null | undefined {
  const s = raw.trim()
  if (!s) return null
  if (!AMOUNT_RE.test(s)) return undefined
  return Number(s.replace(',', '.'))
}
