/**
 * Monthly meal-pool calculation (brief §14, rules taken from the spreadsheet this app replaces).
 *
 * All money is integer poisha (৳1 = 100 poisha). Never pass floating-point taka in.
 *
 *   meal rate        = total bazar ÷ total meals
 *   member meal cost = ROUNDUP(member meals × meal rate) to the next whole taka
 *   contribution     = bazar paid + cash deposited
 *   NET              = contribution − meal cost   (positive: the mess owes the member)
 */

const POISHA_PER_TAKA = 100

export interface MealMemberInput {
  memberId: string
  /** Whole meal units for the month, guests included on the host's count. */
  meals: number
  /** Bazar this member paid for, in poisha. */
  bazarPaid: number
  /** Cash this member handed to the mess, in poisha. */
  cashDeposited: number
}

export interface MealMonthInput {
  members: MealMemberInput[]
  /** Bazar paid from the mess fund (no member credited), in poisha. Counts toward the meal rate. */
  fundBazar?: number
}

export interface MealMemberResult {
  memberId: string
  meals: number
  mealCost: number
  contribution: number
  net: number
}

export interface MealMonthResult {
  totalMeals: number
  totalBazar: number
  /** Meal rate in poisha per meal, for display only. Costs never use this rounded value. */
  mealRate: number
  members: MealMemberResult[]
  totalCharged: number
  /** totalCharged − totalBazar. Positive when round-up charged slightly more than was spent. */
  roundingSurplus: number
}

/** ceil(a / b) for non-negative integers, exact (no floating point). */
function ceilDiv(a: number, b: number): number {
  return Math.floor((a + b - 1) / b)
}

export function computeMealMonth(input: MealMonthInput): MealMonthResult {
  const totalMeals = input.members.reduce((sum, m) => sum + m.meals, 0)
  const totalBazar = input.members.reduce((sum, m) => sum + m.bazarPaid, 0) + (input.fundBazar ?? 0)

  const members = input.members.map((m) => {
    // meals × (totalBazar / totalMeals), rounded up to whole taka, computed exactly:
    // ceil(meals × totalBazar / (totalMeals × 100)) taka.
    const mealCost =
      totalMeals === 0
        ? 0
        : ceilDiv(m.meals * totalBazar, totalMeals * POISHA_PER_TAKA) * POISHA_PER_TAKA
    const contribution = m.bazarPaid + m.cashDeposited
    return { memberId: m.memberId, meals: m.meals, mealCost, contribution, net: contribution - mealCost }
  })

  const totalCharged = members.reduce((sum, m) => sum + m.mealCost, 0)

  return {
    totalMeals,
    totalBazar,
    mealRate: totalMeals === 0 ? 0 : totalBazar / totalMeals,
    members,
    totalCharged,
    roundingSurplus: totalCharged - totalBazar,
  }
}
