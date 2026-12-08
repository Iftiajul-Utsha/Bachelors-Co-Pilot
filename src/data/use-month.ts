import { useMemo } from 'react'
import { wasInMessDuring } from '@/domain/membership'
import { buildMonthStatement } from '@/domain/statement'
import { monthBounds } from '@/lib/dates'
import { useMealEntries, useMembers, useTransactions } from './queries'

/**
 * Everything one month needs, loaded once and shared through the React Query cache:
 * members, meal entries, transactions, and the computed statement.
 * Members who left still appear in a month where they have records.
 */
export function useMonth(messId: string, month: string) {
  const { from, to } = monthBounds(month)
  const members = useMembers(messId)
  const meals = useMealEntries(messId, from, to)
  const transactions = useTransactions(messId, from, to)

  const statement = useMemo(() => {
    if (!members.data || !meals.data || !transactions.data) return null
    // Everyone who was in the mess this month, plus anyone with records in it.
    const inMonth = (m: (typeof members.data)[number]) => wasInMessDuring({ joinedOn: m.joined_on, leftOn: m.left_on }, { from, to })
    const relevant = members.data.filter(
      (m) => inMonth(m) || meals.data.some((e) => e.member_id === m.id) || transactions.data.some((t) => t.member_id === m.id),
    )
    return buildMonthStatement({
      members: relevant.map((m) => ({ id: m.id, name: m.display_name, sharesBills: inMonth(m) })),
      mealEntries: meals.data.map((e) => ({ memberId: e.member_id, meals: e.meals })),
      transactions: transactions.data.map((t) => ({
        memberId: t.member_id,
        kind: t.kind,
        amount: t.amount,
        voided: t.voided_at !== null,
        fromFund: t.paid_from_fund,
      })),
    })
  }, [members.data, meals.data, transactions.data, from, to])

  return {
    from,
    to,
    members: members.data,
    meals: meals.data,
    transactions: transactions.data,
    statement,
    isLoading: members.isLoading || meals.isLoading || transactions.isLoading,
  }
}
