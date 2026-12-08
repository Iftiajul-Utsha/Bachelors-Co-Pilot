/**
 * Who shares a month's utility bills: everyone who was in the mess at any point that month
 * (joined on or before its last day, and had not left before its first day).
 * Dates are 'YYYY-MM-DD' (Asia/Dhaka business dates), compared as strings.
 */
export function wasInMessDuring(
  member: { joinedOn: string; leftOn: string | null },
  month: { from: string; to: string },
): boolean {
  return member.joinedOn <= month.to && (member.leftOn === null || member.leftOn >= month.from)
}

/**
 * Who is listed when editing one day's meals: everyone in the mess now, plus anyone who has since
 * left but lived there on that date or has meals recorded on it, so past days stay correctable.
 */
export function dayRoster<T extends { id: string; isActive: boolean; joinedOn: string; leftOn: string | null }>(
  members: T[],
  date: string,
  withMeals: ReadonlySet<string>,
): T[] {
  return members.filter((m) => m.isActive || withMeals.has(m.id) || wasInMessDuring(m, { from: date, to: date }))
}
