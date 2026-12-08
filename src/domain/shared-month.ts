/**
 * Monthly shared-cost pool: utilities, gas, internet, cleaning, cook/Bua, maintenance, other.
 * Split equally among the mess's active members (brief §14, "Utilities / shared costs").
 *
 * All money is integer poisha. Each share is rounded UP to the next whole taka, the same rule
 * as meal costs. (Assumption pending owner confirmation, 6 Dec 2026.)
 */

const POISHA_PER_TAKA = 100

export interface SharedPayment {
  memberId: string
  amount: number
}

export interface SharedMonthInput {
  memberIds: string[]
  payments: SharedPayment[]
}

export interface SharedMemberResult {
  memberId: string
  paid: number
  share: number
  net: number
}

export interface SharedMonthResult {
  total: number
  members: SharedMemberResult[]
  totalCharged: number
  roundingSurplus: number
}

export function computeSharedMonth(input: SharedMonthInput): SharedMonthResult {
  const total = input.payments.reduce((sum, p) => sum + p.amount, 0)
  const n = input.memberIds.length
  const share =
    n === 0 ? 0 : Math.ceil(total / (n * POISHA_PER_TAKA)) * POISHA_PER_TAKA

  const members = input.memberIds.map((memberId) => {
    const paid = input.payments
      .filter((p) => p.memberId === memberId)
      .reduce((sum, p) => sum + p.amount, 0)
    return { memberId, paid, share, net: paid - share }
  })

  const totalCharged = share * n
  // With nobody to split among, nothing is charged and the whole total shows as a shortfall,
  // so the balance check still adds up.
  return { total, members, totalCharged, roundingSurplus: totalCharged - total }
}
