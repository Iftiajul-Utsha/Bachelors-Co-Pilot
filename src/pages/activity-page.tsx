import { HistoryIcon } from 'lucide-react'
import { PageHeader } from '@/components/app-shell'
import { Avatar } from '@/components/avatar'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { categoryLabel, useAuditLog, useMembers, type AuditRow, type Member } from '@/data/queries'
import { formatDateLong, formatDay, formatTime12 } from '@/lib/dates'
import { formatTaka } from '@/lib/money'
import { rise } from '@/lib/ui'
import { useCurrentMess } from '@/providers/mess'

type Json = Record<string, unknown> | null

/** Cell padding plus a very thin vertical line between columns (none before the first). */
const cellBase = 'border-l border-black/[0.08] px-2 py-2.5 first:border-l-0 sm:px-4 sm:py-3'

export function ActivityPage() {
  const { mess } = useCurrentMess()
  const log = useAuditLog(mess.id)
  const members = useMembers(mess.id)
  const list = members.data ?? []
  const rows = log.data ?? []

  return (
    <>
      <PageHeader title="Activity" subtitle="Every change, newest first. Nothing here can be edited" />

      {log.isLoading || members.isLoading ? (
        <Skeleton className="mx-auto h-64 w-full max-w-4xl rounded-[20px]" />
      ) : rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HistoryIcon />
            </EmptyMedia>
            <EmptyTitle>No activity yet</EmptyTitle>
            <EmptyDescription className="subtext">Meals, costs and member changes will show up here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="mx-auto w-full max-w-4xl">
          <Card {...rise(1)} className="p-2.5 sm:p-3">
            <div className="overflow-hidden rounded-[14px] border border-black/[0.1] bg-white/40">
              <table className="w-full border-collapse text-[0.875rem]">
                <thead>
                  <tr className="bg-black/[0.035] text-left text-xs text-muted-foreground">
                    <th scope="col" className={`${cellBase} w-[5.25rem] py-2.5 font-medium sm:w-32`}>Date</th>
                    <th scope="col" className={`${cellBase} hidden w-24 py-2.5 font-medium md:table-cell`}>Time</th>
                    <th scope="col" className={`${cellBase} w-[4.5rem] py-2.5 font-medium sm:w-44`}>Member</th>
                    <th scope="col" className={`${cellBase} py-2.5 font-medium`}>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const who = list.find((m) => m.user_id === row.actor_id)
                    const { tag, details } = describe(row, list)
                    return (
                      <tr key={row.id} className="border-t border-black/[0.08] align-top">
                        <td className={`${cellBase} text-[0.75rem] sm:whitespace-nowrap sm:text-[0.875rem]`}>
                          <span className="num block font-semibold text-date">{formatDateLong(row.created_at)}</span>
                          <span className="num block text-[0.75rem] text-muted-foreground md:hidden">{formatTime12(row.created_at)}</span>
                        </td>
                        <td className={`${cellBase} num hidden whitespace-nowrap text-muted-foreground md:table-cell`}>{formatTime12(row.created_at)}</td>
                        <td className={cellBase}>
                          <span className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-2">
                            <Avatar traits={who?.avatar} name={who?.display_name ?? 'Someone'} size={22} />
                            <span className="max-w-full truncate text-[0.75rem] font-semibold sm:text-[0.875rem]">{who?.display_name ?? 'Someone'}</span>
                          </span>
                        </td>
                        <td className={`${cellBase} text-[0.8125rem] sm:text-[0.875rem]`}>
                          <span className="mr-2 inline-block rounded-full bg-black/[0.06] px-2 py-0.5 align-baseline text-[0.6875rem] font-medium whitespace-nowrap">{tag}</span>
                          <span>{details}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <p className="subtext mt-3 text-center text-muted-foreground">Showing the latest {rows.length} changes. Times are Dhaka time.</p>
        </div>
      )}
    </>
  )
}

/** One plain label and one sentence of detail per change; who did it is shown in its own column. */
function describe(row: AuditRow, members: Member[]): { tag: string; details: string } {
  const n = (row.new_data ?? row.old_data) as Json
  const o = row.old_data as Json
  const nameOf = (id: unknown) => members.find((m) => m.id === id)?.display_name ?? 'a member'
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

  switch (row.table_name) {
    case 'meal_entries': {
      const day = formatDay(String(n?.meal_date))
      if (row.action === 'insert') return { tag: 'Meals', details: `${nameOf(n?.member_id)} had ${n?.meals} meals on ${day}` }
      return { tag: 'Meals', details: `${nameOf(n?.member_id)}'s meals on ${day} changed from ${o?.meals} to ${n?.meals}` }
    }
    case 'transactions': {
      const label =
        n?.kind === 'shared' ? categoryLabel(String(n?.category)) : n?.kind === 'bazar' ? 'Bazar' : n?.kind === 'deposit' ? 'Cash in' : 'Cash out'
      const amount = formatTaka(Number(n?.amount))
      const note = n?.description ? ` (${n.description})` : ''
      const who = nameOf(n?.member_id)
      if (row.action === 'void') {
        return { tag: 'Removed', details: `${label} of ${amount}, ${n?.paid_from_fund ? `mess fund, entered by ${who}` : who}${n?.void_reason ? `. Reason: ${n.void_reason}` : ''}` }
      }
      const how = n?.paid_from_fund
        ? `from the mess fund, entered by ${who}`
        : n?.kind === 'deposit'
          ? `given by ${who}`
          : n?.kind === 'withdrawal'
            ? `taken back by ${who}`
            : `paid by ${who}`
      return { tag: label, details: `${amount} ${how}${note}` }
    }
    case 'mess_members': {
      if (row.action === 'insert') return { tag: 'Member', details: `Added ${n?.display_name}` }
      if (o?.user_id === null && n?.user_id) return { tag: 'Member', details: `${n?.display_name} joined the mess` }
      if (o?.is_active !== n?.is_active) return { tag: 'Member', details: `${n?.display_name} marked as ${n?.is_active ? 'active' : 'left'}` }
      if (o?.display_name !== n?.display_name) return { tag: 'Member', details: `Renamed ${o?.display_name} to ${n?.display_name}` }
      if (!same(o?.avatar, n?.avatar)) return { tag: 'Member', details: `Changed the look of ${n?.display_name}` }
      if (o?.joined_on !== n?.joined_on) return { tag: 'Member', details: `Set the joining date of ${n?.display_name} to ${formatDay(String(n?.joined_on))}` }
      return { tag: 'Member', details: `Updated ${n?.display_name}` }
    }
    case 'messes':
      if (row.action === 'insert') return { tag: 'Mess', details: `Created ${n?.name}` }
      if (o?.invite_code !== n?.invite_code) return { tag: 'Mess', details: 'Made a new invite code' }
      return { tag: 'Mess', details: 'Edited the mess name or address' }
    default:
      return { tag: 'Change', details: `Updated ${row.table_name}` }
  }
}
