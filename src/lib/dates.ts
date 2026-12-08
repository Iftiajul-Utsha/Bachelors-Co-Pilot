/**
 * Business dates are plain 'YYYY-MM-DD' strings in Asia/Dhaka time (brief: fix every date to Dhaka).
 * Months are 'YYYY-MM'. Date arithmetic is done in UTC on those strings so the browser's own
 * time zone never shifts a day.
 */

const DHAKA = 'Asia/Dhaka'

export function todayInDhaka(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: DHAKA }).format(now)
}

export function currentMonth(now: Date = new Date()): string {
  return todayInDhaka(now).slice(0, 7)
}

function toUtc(date: string): Date {
  return new Date(`${date}T00:00:00Z`)
}

function fromUtc(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function addDays(date: string, days: number): string {
  const d = toUtc(date)
  d.setUTCDate(d.getUTCDate() + days)
  return fromUtc(d)
}

export function monthBounds(month: string): { from: string; to: string } {
  const from = `${month}-01`
  const next = toUtc(from)
  next.setUTCMonth(next.getUTCMonth() + 1)
  next.setUTCDate(0)
  return { from, to: fromUtc(next) }
}

export function shiftMonth(month: string, delta: number): string {
  const d = toUtc(`${month}-01`)
  d.setUTCMonth(d.getUTCMonth() + delta)
  return fromUtc(d).slice(0, 7)
}

/** Bangladesh week runs Saturday to Friday. Returns the Saturday on or before `date`. */
export function weekStart(date: string): string {
  const dow = toUtc(date).getUTCDay() // 0 Sun ... 6 Sat
  return addDays(date, -((dow + 1) % 7))
}

/** Every date from `from` to `to`, inclusive. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

export function weekdayLetter(date: string): string {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'narrow', timeZone: 'UTC' }).format(toUtc(date))
}

export function weekdayShort(date: string): string {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(toUtc(date))
}

export function formatShortDate(date: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(toUtc(date))
}

/** "Dec 1": short month first, so a date never reads like an amount. */
export function monthDayLabel(date: string): string {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(toUtc(date))
}

/** 12-hour clock time in Dhaka, e.g. "2:41 PM". */
export function formatTime12(iso: string): string {
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: DHAKA }).format(new Date(iso))
}

/** Dhaka calendar date of a timestamp with the year, e.g. "6 Dec 2026". */
export function formatDateLong(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: DHAKA }).format(new Date(iso))
}

export function formatDay(date: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(toUtc(date))
}

export function formatMonth(month: string): string {
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    toUtc(`${month}-01`),
  )
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: DHAKA,
  }).format(new Date(iso))
}
