import { describe, expect, test } from 'vitest'
import { addDays, monthBounds, shiftMonth, todayInDhaka } from './dates'

describe('dates (Asia/Dhaka business dates as YYYY-MM-DD)', () => {
  test('today uses Dhaka time, not UTC', () => {
    // 2026-12-06 20:30 UTC is already 7 Dec 02:30 in Dhaka (UTC+6).
    expect(todayInDhaka(new Date('2026-12-06T20:30:00Z'))).toBe('2026-12-07')
  })

  test('month bounds cover the whole month', () => {
    expect(monthBounds('2026-10')).toEqual({ from: '2026-10-01', to: '2026-10-31' })
    expect(monthBounds('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  })

  test('adds days across a month end', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01')
    expect(addDays('2026-11-01', -1)).toBe('2026-10-31')
  })

  test('shifts months across a year end', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
  })
})

describe('labels', () => {
  test('month-day label puts the short month first, e.g. "Dec 1"', async () => {
    const { monthDayLabel } = await import('./dates')
    expect(monthDayLabel('2026-12-01')).toBe('Dec 1')
    expect(monthDayLabel('2026-10-31')).toBe('Oct 31')
  })

  test('12-hour clock time in Dhaka, e.g. "2:41 PM"', async () => {
    const { formatTime12 } = await import('./dates')
    // 08:41 UTC is 14:41 in Dhaka (UTC+6).
    expect(formatTime12('2026-12-06T08:41:00Z')).toBe('2:41 PM')
    // 18:05 UTC is 00:05 the next day in Dhaka.
    expect(formatTime12('2026-12-06T18:05:00Z')).toBe('12:05 AM')
  })

  test('full date with year, e.g. "6 Dec 2026"', async () => {
    const { formatDateLong } = await import('./dates')
    expect(formatDateLong('2026-12-06T08:41:00Z')).toBe('6 Dec 2026')
    // 20:30 UTC on the 6th is already the 7th in Dhaka.
    expect(formatDateLong('2026-12-06T20:30:00Z')).toBe('7 Dec 2026')
  })
})

describe('week helpers (Bangladesh week: Saturday to Friday)', () => {
  test('a week starts on the Saturday on or before the date', async () => {
    const { weekStart } = await import('./dates')
    expect(weekStart('2026-12-06')).toBe('2026-12-05') // Sun -> Sat
    expect(weekStart('2026-12-05')).toBe('2026-12-05') // Sat stays
    expect(weekStart('2026-12-04')).toBe('2026-11-28') // Fri -> previous Sat
  })

  test('lists every day in a range, inclusive', async () => {
    const { daysBetween } = await import('./dates')
    expect(daysBetween('2026-10-30', '2026-11-02')).toEqual(['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02'])
  })
})
