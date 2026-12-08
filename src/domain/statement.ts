import { computeMealMonth, type MealMonthResult } from './meal-month'
import { computeSharedMonth, type SharedMonthResult } from './shared-month'

/**
 * Turns one month's raw records into each member's statement.
 *
 * Two pools stay separate (brief §14): meals (bazar ÷ meals) and utility bills (equal split).
 * Cash in / cash out moves money between a member and the MESS FUND (the shared cash box).
 * Bazar or a bill can be paid by a member (that member is credited) or from the mess fund
 * (nobody is credited; the fund goes down).
 *
 * Balance check, always true:
 *   sum of every member's total balance
 *     = mess fund balance − meal rounding surplus − bill rounding surplus
 * i.e. what members are owed in total is exactly the cash the fund holds, give or take rounding.
 */

export type TransactionKind = 'bazar' | 'deposit' | 'withdrawal' | 'shared'

export interface StatementMember {
  id: string
  name: string
  /** True if the member was in the mess this month, so they share this month's utility bills. */
  sharesBills: boolean
}

export interface StatementTransaction {
  memberId: string
  kind: TransactionKind
  amount: number
  voided: boolean
  /** Bazar or bill paid from the mess fund rather than by the member (member = who handled it). */
  fromFund?: boolean
}

export interface StatementInput {
  members: StatementMember[]
  mealEntries: { memberId: string; meals: number }[]
  transactions: StatementTransaction[]
}

export interface MemberStatement {
  memberId: string
  name: string
  meals: number
  mealCost: number
  /** Bazar this member paid with their own money. */
  bazarPaid: number
  /** Cash in minus cash out. */
  cashNet: number
  mealNet: number
  /** Bills this member paid with their own money. */
  sharedPaid: number
  sharedShare: number
  sharedNet: number
  totalNet: number
}

export interface MonthStatement {
  meal: MealMonthResult
  shared: SharedMonthResult
  members: MemberStatement[]
  fund: { cashIn: number; cashOut: number; spentOnBazar: number; spentOnBills: number; balance: number }
  check: { sumOfBalances: number; expected: number; balanced: boolean }
}

const FUND = '__mess_fund__'

export function buildMonthStatement(input: StatementInput): MonthStatement {
  const live = input.transactions.filter((t) => !t.voided)
  const personal = (memberId: string, kind: TransactionKind) =>
    live.filter((t) => t.memberId === memberId && t.kind === kind && !t.fromFund).reduce((s, t) => s + t.amount, 0)
  const fromFund = (kind: TransactionKind) => live.filter((t) => t.kind === kind && t.fromFund).reduce((s, t) => s + t.amount, 0)
  const total = (kind: TransactionKind) => live.filter((t) => t.kind === kind).reduce((s, t) => s + t.amount, 0)

  const meal = computeMealMonth({
    members: input.members.map((m) => ({
      memberId: m.id,
      meals: input.mealEntries.filter((e) => e.memberId === m.id).reduce((s, e) => s + e.meals, 0),
      bazarPaid: personal(m.id, 'bazar'),
      cashDeposited: personal(m.id, 'deposit') - personal(m.id, 'withdrawal'),
    })),
    fundBazar: fromFund('bazar'),
  })

  const shared = computeSharedMonth({
    memberIds: input.members.filter((m) => m.sharesBills).map((m) => m.id),
    payments: live
      .filter((t) => t.kind === 'shared')
      .map((t) => ({ memberId: t.fromFund ? FUND : t.memberId, amount: t.amount })),
  })

  const members = input.members.map((m, i) => {
    const mm = meal.members[i]!
    const sharedPaid = personal(m.id, 'shared')
    const sharedShare = shared.members.find((s) => s.memberId === m.id)?.share ?? 0
    const sharedNet = sharedPaid - sharedShare
    return {
      memberId: m.id,
      name: m.name,
      meals: mm.meals,
      mealCost: mm.mealCost,
      bazarPaid: personal(m.id, 'bazar'),
      cashNet: personal(m.id, 'deposit') - personal(m.id, 'withdrawal'),
      mealNet: mm.net,
      sharedPaid,
      sharedShare,
      sharedNet,
      totalNet: mm.net + sharedNet,
    }
  })

  const fund = {
    cashIn: total('deposit'),
    cashOut: total('withdrawal'),
    spentOnBazar: fromFund('bazar'),
    spentOnBills: fromFund('shared'),
    balance: total('deposit') - total('withdrawal') - fromFund('bazar') - fromFund('shared'),
  }
  const sumOfBalances = members.reduce((s, m) => s + m.totalNet, 0)
  const expected = fund.balance - meal.roundingSurplus - shared.roundingSurplus

  return { meal, shared, members, fund, check: { sumOfBalances, expected, balanced: sumOfBalances === expected } }
}
