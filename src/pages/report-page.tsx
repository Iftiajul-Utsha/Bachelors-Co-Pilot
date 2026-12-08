import { CheckCircle2Icon, PrinterIcon, TriangleAlertIcon } from 'lucide-react'
import { useState } from 'react'
import { Amount, Balance } from '@/components/amount'
import { AnimatedNumber } from '@/components/animated-number'
import { Avatar } from '@/components/avatar'
import { PageHeader } from '@/components/app-shell'
import { PeriodSwitcher } from '@/components/month-switcher'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useMonth } from '@/data/use-month'
import { currentMonth, formatMonth, shiftMonth } from '@/lib/dates'
import { formatTaka } from '@/lib/money'
import { rise } from '@/lib/ui'
import { useCurrentMess } from '@/providers/mess'

const th = 'pb-2 text-xs font-medium text-muted-foreground'
const thNum = `${th} text-right`

export function ReportPage() {
  const { mess, member: me } = useCurrentMess()
  const [month, setMonth] = useState(currentMonth())
  const data = useMonth(mess.id, month)
  const s = data.statement
  const isCurrent = month === currentMonth()

  return (
    <>
      <PageHeader title="Report" subtitle={isCurrent ? `${formatMonth(month)} so far` : `${formatMonth(month)}, final`}>
        <PeriodSwitcher
          className="no-print"
          label={formatMonth(month)}
          onPrev={() => setMonth(shiftMonth(month, -1))}
          onNext={() => setMonth(shiftMonth(month, 1))}
          nextDisabled={isCurrent}
          prevLabel="Previous month"
          nextLabel="Next month"
        />
        <Button variant="outline" size="sm" className="no-print rounded-full" onClick={() => window.print()}>
          <PrinterIcon data-icon="inline-start" />
          Print
        </Button>
      </PageHeader>

      {!s ? (
        <Skeleton className="h-96 rounded-[20px]" />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          <Card tone="ink" {...rise(1)} className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-[1.35rem] text-on-ink">Len-Den</CardTitle>
              <CardDescription>Who owes, who gets back</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col">
                {s.members.map((m) => (
                  <li key={m.memberId} className="flex items-center justify-between gap-3 border-t border-white/10 py-3 first:border-t-0">
                    <span className="flex items-center gap-2.5 font-semibold">
                      <Avatar traits={data.members?.find((x) => x.id === m.memberId)?.avatar} name={m.name} size={28} />
                      <span>
                        {m.name}
                        {m.memberId === me.id && <span className="subtext font-normal text-on-ink-muted"> you</span>}
                      </span>
                    </span>
                    <span className="flex items-baseline gap-2">
                      <AnimatedNumber value={Math.abs(m.totalNet)} format={(n) => formatTaka(n)} className="text-lg font-bold" />
                      <span className="subtext w-16 text-right text-[0.8125rem] text-on-ink-muted">{m.totalNet > 0 ? 'gets back' : m.totalNet < 0 ? 'owes' : 'settled'}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card {...rise(2)} className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Balance check</CardTitle>
              <CardDescription>Every taka accounted for</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-[0.9375rem]">
              <p className="flex items-start gap-2">
                {s.check.balanced ? (
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-gets" aria-hidden />
                ) : (
                  <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-owes" aria-hidden />
                )}
                <span>
                  {s.check.balanced ? 'Balanced. ' : 'Not balanced. '}
                  Everyone's balances add up to <b className="num">{formatTaka(s.check.sumOfBalances)}</b>, which is the mess fund{' '}
                  <b className="num">{formatTaka(s.fund.balance)}</b> minus rounding <b className="num">{formatTaka(s.meal.roundingSurplus + s.shared.roundingSurplus)}</b>.
                </span>
              </p>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-[0.8125rem] sm:grid-cols-4">
                {[
                  ['Cash in', s.fund.cashIn],
                  ['Cash out', s.fund.cashOut],
                  ['Fund spent', s.fund.spentOnBazar + s.fund.spentOnBills],
                  ['Fund holds', s.fund.balance],
                ].map(([label, value]) => (
                  <div key={label as string} className="flex flex-col">
                    <dt className="subtext text-muted-foreground">{label}</dt>
                    <dd className="num font-semibold">{formatTaka(value as number)}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>

          <Card {...rise(3)} className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Meals</CardTitle>
              <CardDescription>
                {formatTaka(s.meal.totalBazar)} bazar ÷ {s.meal.totalMeals} meals = {formatTaka(s.meal.mealRate, { decimals: 2 })} a meal, each cost rounded up to the taka
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto px-0">
              <table className="w-full text-[0.875rem]">
                <thead>
                  <tr>
                    <th scope="col" className={`${th} pl-5 text-left`}>Member</th>
                    <th scope="col" className={thNum}>Meals</th>
                    <th scope="col" className={thNum}>Cost</th>
                    <th scope="col" className={thNum}>Paid</th>
                    <th scope="col" className={`${thNum} pr-5`}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {s.members.map((m) => (
                    <tr key={m.memberId} className="border-t border-hairline text-right">
                      <th scope="row" className="max-w-32 truncate py-2.5 pl-5 text-left font-semibold">{m.name}</th>
                      <td className="num py-2.5">{m.meals}</td>
                      <td className="py-2.5"><Amount poisha={m.mealCost} /></td>
                      <td className="py-2.5"><Amount poisha={m.bazarPaid + m.cashNet} /></td>
                      <td className="py-2.5 pr-5"><Balance poisha={m.mealNet} showLabel={false} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="subtext px-5 pt-3 text-muted-foreground">Paid is bazar paid personally plus cash in, minus cash out.</p>
            </CardContent>
          </Card>

          <Card {...rise(4)} className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Utility bills</CardTitle>
              <CardDescription>
                {s.shared.total === 0
                  ? 'No bills this month'
                  : `${formatTaka(s.shared.total)} ÷ ${s.shared.members.length} members = ${formatTaka(s.shared.members[0]?.share ?? 0)} each`}
              </CardDescription>
            </CardHeader>
            {s.shared.total > 0 && (
              <CardContent className="px-0">
                <table className="w-full text-[0.875rem]">
                  <thead>
                    <tr>
                      <th scope="col" className={`${th} pl-5 text-left`}>Member</th>
                      <th scope="col" className={thNum}>Paid</th>
                      <th scope="col" className={thNum}>Share</th>
                      <th scope="col" className={`${thNum} pr-5`}>Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.members.map((m) => (
                      <tr key={m.memberId} className="border-t border-hairline text-right">
                        <th scope="row" className="max-w-28 truncate py-2.5 pl-5 text-left font-semibold">{m.name}</th>
                        <td className="py-2.5"><Amount poisha={m.sharedPaid} /></td>
                        <td className="py-2.5"><Amount poisha={m.sharedShare} /></td>
                        <td className="py-2.5 pr-5"><Balance poisha={m.sharedNet} showLabel={false} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            )}
          </Card>
        </div>
      )}
    </>
  )
}
