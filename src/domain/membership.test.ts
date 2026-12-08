import { describe, expect, test } from 'vitest'
import { dayRoster, wasInMessDuring } from './membership'

const oct = { from: '2026-10-01', to: '2026-10-31' }

describe('wasInMessDuring (who shares a month\'s utility bills)', () => {
  test('a member who joined before the month and never left is in', () => {
    expect(wasInMessDuring({ joinedOn: '2026-09-01', leftOn: null }, oct)).toBe(true)
  })
  test('joining in the middle of the month still counts for that month', () => {
    expect(wasInMessDuring({ joinedOn: '2026-10-20', leftOn: null }, oct)).toBe(true)
  })
  test('joining after the month means not in it', () => {
    expect(wasInMessDuring({ joinedOn: '2026-12-06', leftOn: null }, oct)).toBe(false)
  })
  test('leaving during the month still counts for that month', () => {
    expect(wasInMessDuring({ joinedOn: '2026-01-01', leftOn: '2026-10-05' }, oct)).toBe(true)
  })
  test('leaving before the month means not in it', () => {
    expect(wasInMessDuring({ joinedOn: '2026-01-01', leftOn: '2026-09-30' }, oct)).toBe(false)
  })
})

describe('dayRoster (who is listed when editing one day)', () => {
  const stayed = { id: 'a', isActive: true, joinedOn: '2026-12-08', leftOn: null }
  const left = { id: 'c', isActive: false, joinedOn: '2026-11-01', leftOn: '2026-12-08' }
  const ids = (date: string, withMeals: string[] = []) =>
    dayRoster([stayed, left], date, new Set(withMeals)).map((m) => m.id)

  test('current members are always listed, even before the date they were added', () => {
    expect(ids('2026-10-05')).toEqual(['a'])
  })
  test('a member who left is listed on days they lived there', () => {
    expect(ids('2026-12-07')).toEqual(['a', 'c'])
    expect(ids('2026-12-08')).toEqual(['a', 'c'])
  })
  test('a member who left is not listed after leaving', () => {
    expect(ids('2026-12-09')).toEqual(['a'])
  })
  test('anyone with meals recorded that day is listed, so it can be corrected', () => {
    expect(ids('2026-12-09', ['c'])).toEqual(['a', 'c'])
  })
})
