import { describe, expect, test } from 'vitest'
import { computeMealMonth } from './meal-month'

const taka = (n: number) => n * 100 // all money is integer poisha

// October 2026 reference month.
const october = {
  members: [
    { memberId: 'asif', meals: 40, bazarPaid: taka(2345), cashDeposited: 0 },
    { memberId: 'babu', meals: 42, bazarPaid: taka(1850), cashDeposited: 0 },
    { memberId: 'chayan', meals: 54, bazarPaid: taka(2785), cashDeposited: 0 },
  ],
}

describe('computeMealMonth: reference month, October 2026', () => {
  test('totals meals and bazar spend', () => {
    const result = computeMealMonth(october)
    expect(result.totalMeals).toBe(136)
    expect(result.totalBazar).toBe(taka(6980))
  })

  test('rounds each member meal cost up to the next whole taka', () => {
    const costs = computeMealMonth(october).members.map((m) => m.mealCost)
    expect(costs).toEqual([taka(2053), taka(2156), taka(2772)])
  })

  test('NET is contribution minus meal cost', () => {
    const nets = computeMealMonth(october).members.map((m) => m.net)
    expect(nets).toEqual([taka(292), taka(-306), taka(13)])
  })

  test('reports the rounding surplus openly (October)', () => {
    const result = computeMealMonth(october)
    expect(result.totalCharged).toBe(taka(6981))
    expect(result.roundingSurplus).toBe(taka(1))
  })
})

describe('computeMealMonth: edge cases', () => {
  test('does not round up when the cost is already a whole taka', () => {
    const result = computeMealMonth({
      members: [
        { memberId: 'a', meals: 10, bazarPaid: taka(500), cashDeposited: 0 },
        { memberId: 'b', meals: 10, bazarPaid: taka(500), cashDeposited: 0 },
      ],
    })
    expect(result.members.map((m) => m.mealCost)).toEqual([taka(500), taka(500)])
    expect(result.roundingSurplus).toBe(0)
  })

  test('rounds a fraction of a poisha up to the next taka', () => {
    // 100 taka over 3 meals: each meal costs 33.33 taka, so 1 meal is charged 34 and 2 meals 67.
    const result = computeMealMonth({
      members: [
        { memberId: 'a', meals: 1, bazarPaid: taka(100), cashDeposited: 0 },
        { memberId: 'b', meals: 2, bazarPaid: 0, cashDeposited: 0 },
      ],
    })
    expect(result.members.map((m) => m.mealCost)).toEqual([taka(34), taka(67)])
    expect(result.roundingSurplus).toBe(taka(1))
  })

  test('counts cash deposits as contribution alongside bazar', () => {
    const result = computeMealMonth({
      members: [
        { memberId: 'a', meals: 10, bazarPaid: taka(300), cashDeposited: taka(200) },
        { memberId: 'b', meals: 10, bazarPaid: taka(700), cashDeposited: 0 },
      ],
    })
    expect(result.members[0]?.contribution).toBe(taka(500))
    expect(result.members[0]?.net).toBe(0)
  })

  test('a member who ate nothing is owed everything they paid', () => {
    const result = computeMealMonth({
      members: [
        { memberId: 'away', meals: 0, bazarPaid: taka(400), cashDeposited: 0 },
        { memberId: 'home', meals: 20, bazarPaid: 0, cashDeposited: 0 },
      ],
    })
    expect(result.members[0]?.mealCost).toBe(0)
    expect(result.members[0]?.net).toBe(taka(400))
    expect(result.members[1]?.mealCost).toBe(taka(400))
  })

  test('a month with no meals charges nothing and shows unspent bazar as a shortfall', () => {
    const result = computeMealMonth({
      members: [{ memberId: 'a', meals: 0, bazarPaid: taka(150), cashDeposited: 0 }],
    })
    expect(result.mealRate).toBe(0)
    expect(result.members[0]?.mealCost).toBe(0)
    expect(result.roundingSurplus).toBe(taka(-150))
  })
})
