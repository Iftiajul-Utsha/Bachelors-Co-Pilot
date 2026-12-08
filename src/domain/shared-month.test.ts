import { describe, expect, test } from 'vitest'
import { computeSharedMonth } from './shared-month'

const taka = (n: number) => n * 100

describe('computeSharedMonth', () => {
  test('splits the month total equally among members', () => {
    const result = computeSharedMonth({
      memberIds: ['a', 'b', 'c'],
      payments: [
        { memberId: 'a', amount: taka(600) },
        { memberId: 'b', amount: taka(300) },
      ],
    })
    expect(result.total).toBe(taka(900))
    expect(result.members.map((m) => m.share)).toEqual([taka(300), taka(300), taka(300)])
  })

  test('NET is what the member paid minus their share', () => {
    const result = computeSharedMonth({
      memberIds: ['a', 'b', 'c'],
      payments: [
        { memberId: 'a', amount: taka(600) },
        { memberId: 'b', amount: taka(300) },
      ],
    })
    expect(result.members.map((m) => m.paid)).toEqual([taka(600), taka(300), 0])
    expect(result.members.map((m) => m.net)).toEqual([taka(300), 0, taka(-300)])
  })

  test('rounds an uneven share up to the next whole taka and reports the surplus', () => {
    // 1000 taka / 3 = 333.33 -> 334 each, 2 taka surplus.
    const result = computeSharedMonth({
      memberIds: ['a', 'b', 'c'],
      payments: [{ memberId: 'a', amount: taka(1000) }],
    })
    expect(result.members.map((m) => m.share)).toEqual([taka(334), taka(334), taka(334)])
    expect(result.roundingSurplus).toBe(taka(2))
  })

  test('adds up several payments by the same member', () => {
    const result = computeSharedMonth({
      memberIds: ['a', 'b'],
      payments: [
        { memberId: 'a', amount: taka(100) },
        { memberId: 'a', amount: taka(100) },
      ],
    })
    expect(result.members[0]?.paid).toBe(taka(200))
  })

  test('with no members, nothing is shared', () => {
    const result = computeSharedMonth({ memberIds: [], payments: [] })
    expect(result.total).toBe(0)
    expect(result.members).toEqual([])
  })
})
