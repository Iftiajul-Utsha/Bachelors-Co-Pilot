import { describe, expect, test } from 'vitest'
import { buildMonthStatement } from './statement'

const taka = (n: number) => n * 100
const members = [
  { id: 'u', name: 'Asif', sharesBills: true },
  { id: 'r', name: 'Babu', sharesBills: true },
  { id: 'a', name: 'Chayan', sharesBills: true },
]

describe('buildMonthStatement', () => {
  test('reproduces the October reference month from raw daily records', () => {
    const statement = buildMonthStatement({
      members,
      mealEntries: [
        { memberId: 'u', meals: 40 },
        { memberId: 'r', meals: 42 },
        { memberId: 'a', meals: 54 },
      ],
      transactions: [
        { memberId: 'u', kind: 'bazar', amount: taka(2345), voided: false },
        { memberId: 'r', kind: 'bazar', amount: taka(1850), voided: false },
        { memberId: 'a', kind: 'bazar', amount: taka(2785), voided: false },
      ],
    })
    expect(statement.members.map((m) => m.mealNet)).toEqual([taka(292), taka(-306), taka(13)])
  })

  test('adds up several daily meal entries per member', () => {
    const statement = buildMonthStatement({
      members,
      mealEntries: [
        { memberId: 'u', meals: 2 },
        { memberId: 'u', meals: 1 },
      ],
      transactions: [],
    })
    expect(statement.meal.members[0]?.meals).toBe(3)
  })

  test('ignores voided entries', () => {
    const statement = buildMonthStatement({
      members,
      mealEntries: [{ memberId: 'u', meals: 10 }],
      transactions: [
        { memberId: 'u', kind: 'bazar', amount: taka(500), voided: false },
        { memberId: 'u', kind: 'bazar', amount: taka(9999), voided: true },
      ],
    })
    expect(statement.meal.totalBazar).toBe(taka(500))
  })

  test('a withdrawal reduces the member contribution', () => {
    const statement = buildMonthStatement({
      members,
      mealEntries: [],
      transactions: [
        { memberId: 'r', kind: 'deposit', amount: taka(1000), voided: false },
        { memberId: 'r', kind: 'withdrawal', amount: taka(300), voided: false },
      ],
    })
    expect(statement.meal.members[1]?.contribution).toBe(taka(700))
  })

  test('shared costs are split only among members who share bills that month', () => {
    const statement = buildMonthStatement({
      members: [...members.slice(0, 2), { id: 'a', name: 'Chayan', sharesBills: false }],
      mealEntries: [],
      transactions: [{ memberId: 'u', kind: 'shared', amount: taka(1000), voided: false }],
    })
    expect(statement.meal.totalBazar).toBe(0)
    expect(statement.shared.members.map((m) => m.memberId)).toEqual(['u', 'r'])
    expect(statement.shared.members.map((m) => m.share)).toEqual([taka(500), taka(500)])
  })

  test('total NET is meal NET plus shared NET', () => {
    const statement = buildMonthStatement({
      members: members.slice(0, 2),
      mealEntries: [
        { memberId: 'u', meals: 10 },
        { memberId: 'r', meals: 10 },
      ],
      transactions: [
        { memberId: 'u', kind: 'bazar', amount: taka(1000), voided: false },
        { memberId: 'r', kind: 'shared', amount: taka(600), voided: false },
      ],
    })
    // Asif: meal +500, shared -300 => +200. Babu: meal -500, shared +300 => -200.
    expect(statement.members.map((m) => m.totalNet)).toEqual([taka(200), taka(-200)])
  })
})

describe('buildMonthStatement: mess fund and balance check', () => {
  const two = [
    { id: 'u', name: 'Asif', sharesBills: true },
    { id: 'r', name: 'Babu', sharesBills: true },
  ]

  test('cash in goes to the mess fund, and bazar paid from the fund counts in the meal rate', () => {
    const s = buildMonthStatement({
      members: two,
      mealEntries: [
        { memberId: 'u', meals: 10 },
        { memberId: 'r', meals: 10 },
      ],
      transactions: [
        { memberId: 'u', kind: 'deposit', amount: taka(1000), voided: false },
        { memberId: 'r', kind: 'bazar', amount: taka(600), voided: false, fromFund: true },
      ],
    })
    expect(s.meal.totalBazar).toBe(taka(600))
    expect(s.fund.balance).toBe(taka(400))
    // Asif gave 1000, ate 300 -> +700. Babu did the shopping with fund money, ate 300 -> -300.
    expect(s.members.map((m) => m.mealNet)).toEqual([taka(700), taka(-300)])
  })

  test('a bill paid from the fund is split but credits nobody', () => {
    const s = buildMonthStatement({
      members: two,
      mealEntries: [],
      transactions: [
        { memberId: 'u', kind: 'deposit', amount: taka(1000), voided: false },
        { memberId: 'u', kind: 'shared', amount: taka(800), voided: false, fromFund: true },
      ],
    })
    expect(s.shared.total).toBe(taka(800))
    expect(s.members.map((m) => m.sharedNet)).toEqual([taka(-400), taka(-400)])
    expect(s.fund.balance).toBe(taka(200))
  })

  test('balances always add up: sum = fund balance - rounding surpluses (random months)', () => {
    let seed = 7
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed % n
    }
    const kinds = ['bazar', 'deposit', 'withdrawal', 'shared'] as const
    for (let round = 0; round < 300; round++) {
      const members = Array.from({ length: 1 + rand(5) }, (_, i) => ({ id: `m${i}`, name: `M${i}`, sharesBills: rand(5) > 0 }))
      if (!members.some((m) => m.sharesBills)) members[0]!.sharesBills = true
      const mealEntries = Array.from({ length: rand(40) }, () => ({ memberId: members[rand(members.length)]!.id, meals: rand(5) }))
      const transactions = Array.from({ length: rand(25) }, () => {
        const kind = kinds[rand(4)]!
        return {
          memberId: members[rand(members.length)]!.id,
          kind,
          amount: 1 + rand(500000),
          voided: rand(8) === 0,
          fromFund: (kind === 'bazar' || kind === 'shared') && rand(3) === 0,
        }
      })
      const s = buildMonthStatement({ members, mealEntries, transactions })
      const sum = s.members.reduce((t, m) => t + m.totalNet, 0)
      expect(sum).toBe(s.check.expected)
      expect(s.check.balanced).toBe(true)
      expect(s.check.expected).toBe(s.fund.balance - s.meal.roundingSurplus - s.shared.roundingSurplus)
    }
  })
})
