import { Link } from 'react-router'
import { Amount, Balance } from '@/components/amount'
import { AnimatedNumber } from '@/components/animated-number'
import { Avatar } from '@/components/avatar'
import { PageHeader } from '@/components/app-shell'
import { DayEditor } from '@/components/day-editor'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { categoryLabel } from '@/data/queries'
import { useMonth } from '@/data/use-month'
import { currentMonth, daysBetween, formatDay, formatMonth, formatShortDate, todayInDhaka } from '@/lib/dates'
import { formatTaka } from '@/lib/money'
import { KIND_LABEL, rise } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { useCurrentMess } from '@/providers/mess'

export function DashboardPage() {
  const { mess, member: me } = useCurrentMess()
  const today = todayInDhaka()
  const month = currentMonth()
  const data = useMonth(mess.id, month)
  const s = data.statement
  const mine = s?.members.find((m) => m.memberId === me.id)
  const active = (data.members ?? []).filter((m) => m.is_active)
  const loggedDays = new Set((data.meals ?? []).map((e) => e.meal_date))
  const monthDays = daysBetween(data.from, data.to)
  const recent = (data.transactions ?? []).filter((t) => !t.voided_at).slice(0, 4)
  const nameOf = (id: string) => data.members?.find((m) => m.id === id)?.display_name ?? 'Unknown'

  return (
    <>
      <PageHeader title={`Hi, ${me.display_name.split(/\s+/)[0]}!`} subtitle={formatDay(today)} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12 lg:gap-5">
        <Card tone="ink" {...rise(1)} className="md:col-span-2 lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-on-ink">{formatMonth(month)}</CardTitle>
            <CardDescription>Meal rate so far</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-5">
            {s ? (
              <div className="flex items-end gap-2">
                <AnimatedNumber value={s.meal.mealRate} format={(n) => formatTaka(n, { decimals: 2 })} className="text-[2.6rem] leading-none font-bold tracking-[-0.035em]" />
                <span className="subtext pb-1 text-on-ink-muted">per meal</span>
              </div>
            ) : (
              <Skeleton className="h-10 w-48 bg-white/10" />
            )}
            <dl className="grid grid-cols-3 gap-2">
              {[
                { label: 'Meals', value: s?.meal.totalMeals, fmt: (n: number) => String(Math.round(n)) },
                { label: 'Bazar', value: s?.meal.totalBazar, fmt: (n: number) => formatTaka(n) },
                { label: 'Bills', value: s?.shared.total, fmt: (n: number) => formatTaka(n) },
              ].map((t) => (
                <div key={t.label} className="flex flex-col gap-1 rounded-2xl bg-white/[0.08] px-3 py-3 ring-1 ring-white/10">
                  <dt className="subtext text-[0.8125rem] text-on-ink-muted">{t.label}</dt>
                  <dd className="text-lg font-bold">{t.value === undefined ? '…' : <AnimatedNumber value={t.value} format={t.fmt} />}</dd>
                </div>
              ))}
            </dl>
            <ol className="mt-auto grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${monthDays.length}, minmax(0, 1fr))` }} aria-label="Days with meals recorded">
              {monthDays.map((d) => (
                <li key={d}>
                  {d > today ? (
                    <span className="block h-4 rounded-[3px] bg-white/[0.06]" aria-hidden />
                  ) : (
                    <Link
                      to={`/meals?view=day&date=${d}`}
                      viewTransition
                      aria-label={`${formatDay(d)}: ${loggedDays.has(d) ? 'meals recorded' : 'no meals recorded'}`}
                      className={cn(
                        'block h-4 rounded-[3px] transition-[transform,background-color] duration-150 ease-(--ease-out) hover:scale-y-125',
                        loggedDays.has(d) ? 'bg-white/80' : 'bg-white/[0.12] ring-1 ring-white/30 ring-inset',
                        d === today && 'outline-2 outline-offset-2 outline-white/60',
                      )}
                    />
                  )}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card {...rise(2)} className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Today's meals</CardTitle>
            <CardDescription>Tap + or − for each person</CardDescription>
          </CardHeader>
          <div className="-mt-2">
            {data.members && data.meals ? (
              <DayEditor key={today} messId={mess.id} date={today} members={active} entries={data.meals} meId={me.id} compact />
            ) : (
              <Skeleton className="mx-5 h-40" />
            )}
          </div>
        </Card>

        <Card {...rise(3)} className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Your balance</CardTitle>
            <CardDescription>Meals and bills together</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-4">
            {mine ? <Balance poisha={mine.totalNet} className="text-[1.7rem] font-bold tracking-[-0.03em]" /> : <Skeleton className="h-8 w-32" />}
            {mine && (
              <dl className="flex flex-col gap-1.5 text-[0.8125rem]">
                <div className="flex justify-between">
                  <dt className="subtext text-muted-foreground">Meals ({mine.meals})</dt>
                  <dd><Balance poisha={mine.mealNet} showLabel={false} className="font-medium" /></dd>
                </div>
                <div className="flex justify-between">
                  <dt className="subtext text-muted-foreground">Bills</dt>
                  <dd><Balance poisha={mine.sharedNet} showLabel={false} className="font-medium" /></dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>

        <Card {...rise(4)} className="md:col-span-2 lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-[1.35rem]">Len-Den</CardTitle>
            <CardDescription>Who owes, who gets back</CardDescription>
            <CardAction>
              <Link to="/report" viewTransition className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'rounded-full' })}>
                Full report
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent className="px-0">
            {s ? (
              <ul>
                {s.members.map((m) => (
                  <li key={m.memberId} className="flex items-center justify-between gap-3 border-t border-hairline px-5 py-3">
                    <span className="flex items-center gap-2.5 font-semibold">
                      <Avatar traits={data.members?.find((x) => x.id === m.memberId)?.avatar} name={m.name} size={28} />
                      <span>
                        {m.name}
                        {m.memberId === me.id && <span className="subtext font-normal text-muted-foreground"> you</span>}
                      </span>
                    </span>
                    <Balance poisha={m.totalNet} />
                  </li>
                ))}
              </ul>
            ) : (
              <Skeleton className="mx-5 h-32" />
            )}
          </CardContent>
        </Card>

        <Card {...rise(5)} className="md:col-span-2 lg:col-span-5">
          <CardHeader>
            <CardTitle>Latest costs</CardTitle>
            <CardDescription>This month</CardDescription>
            <CardAction>
              <Link to="/costing" viewTransition className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'rounded-full' })}>
                See all
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent className="px-0">
            {!data.transactions ? (
              <Skeleton className="mx-5 h-24" />
            ) : recent.length === 0 ? (
              <p className="subtext px-5 text-muted-foreground">Nothing yet this month.</p>
            ) : (
              <ul>
                {recent.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 border-t border-hairline px-5 py-2.5">
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-semibold">
                        {t.paid_from_fund ? 'Mess fund' : nameOf(t.member_id)}
                        <span className="font-normal text-muted-foreground"> {t.kind === 'shared' ? categoryLabel(t.category) : KIND_LABEL[t.kind].toLowerCase()}</span>
                      </span>
                      <span className="subtext truncate text-[0.8125rem] text-muted-foreground">
                        {formatShortDate(t.txn_date)}
                        {t.description ? `, ${t.description}` : ''}
                      </span>
                    </div>
                    <Amount poisha={t.kind === 'withdrawal' ? -t.amount : t.amount} className="font-semibold" />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
