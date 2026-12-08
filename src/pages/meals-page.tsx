import { useMemo, useState, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router'
import { PageHeader } from '@/components/app-shell'
import { Avatar } from '@/components/avatar'
import { DayEditor } from '@/components/day-editor'
import { PeriodSwitcher } from '@/components/month-switcher'
import { Segmented } from '@/components/segmented'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { useMealEntries, useMembers, useSetMeal, type MealEntry, type Member } from '@/data/queries'
import { useMonth } from '@/data/use-month'
import { addDays, daysBetween, formatDay, formatMonth, monthBounds, monthDayLabel, shiftMonth, todayInDhaka, weekStart, weekdayShort } from '@/lib/dates'
import { dayRoster } from '@/domain/membership'
import { formatTaka } from '@/lib/money'
import { notify } from '@/lib/notify'
import { rise } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { useCurrentMess } from '@/providers/mess'

type View = 'calendar' | 'sheet' | 'day'
const VIEWS = [
  { value: 'calendar', label: 'Calendar' },
  { value: 'sheet', label: 'Sheet' },
] as const
const WEEKDAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']

export function MealsPage() {
  const { mess, member: me } = useCurrentMess()
  const today = todayInDhaka()
  const [params, setParams] = useSearchParams()
  const requested = params.get('view')
  const view: View = requested === 'sheet' || requested === 'day' ? requested : 'calendar'
  const date = params.get('date') ?? today
  const month = date.slice(0, 7)
  const set = (next: { view?: View; date?: string }) => setParams({ view: next.view ?? view, date: next.date ?? date }, { replace: true })
  const [openDay, setOpenDay] = useState<string | null>(null)

  const { from, to } = monthBounds(month)
  const members = useMembers(mess.id)
  const entries = useMealEntries(mess.id, from, to)
  const stats = useMonth(mess.id, month).statement
  const rosterFor = (day: string) =>
    dayRoster(
      (members.data ?? []).map((m) => ({ ...m, isActive: m.is_active, joinedOn: m.joined_on, leftOn: m.left_on })),
      day,
      new Set((entries.data ?? []).filter((e) => e.meal_date === day).map((e) => e.member_id)),
    )
  const shown = (members.data ?? []).filter((m) => m.is_active || (entries.data ?? []).some((e) => e.member_id === m.id && e.meals > 0))

  const step = (dir: 1 | -1) => (view === 'day' ? set({ date: addDays(date, dir) }) : set({ date: `${shiftMonth(month, dir)}-01` }))
  const nextDisabled = view === 'day' ? date >= today : month >= today.slice(0, 7)

  return (
    <>
      <PageHeader title="Meals" subtitle="One count per person per day. Guests go on the host's count.">
        <Segmented label="Meal view" value={view === 'day' ? 'calendar' : view} onChange={(v) => set({ view: v })} options={VIEWS} className="w-52" />
      </PageHeader>

      <div {...rise(1)} className="flex flex-wrap items-center gap-2">
        <PeriodSwitcher
          label={view === 'day' ? (date === today ? 'Today' : formatDay(date)) : formatMonth(month)}
          onPrev={() => step(-1)}
          onNext={() => step(1)}
          nextDisabled={nextDisabled}
          prevLabel={view === 'day' ? 'Previous day' : 'Previous month'}
          nextLabel={view === 'day' ? 'Next day' : 'Next month'}
        />
        {(date.slice(0, 7) !== today.slice(0, 7) || (view === 'day' && date !== today)) && (
          <Button variant="ghost" size="sm" className="rounded-full" onClick={() => set({ date: today })}>
            Today
          </Button>
        )}
        {stats && (
          <p className="subtext ml-auto text-muted-foreground">
            <span className="num font-sans font-semibold not-italic text-foreground">{stats.meal.totalMeals}</span> meals at{' '}
            <span className="num font-sans font-semibold not-italic text-foreground">{formatTaka(stats.meal.mealRate, { decimals: 2 })}</span>
          </p>
        )}
      </div>

      {members.isLoading || entries.isLoading ? (
        <Skeleton className="h-96 rounded-[20px]" />
      ) : view === 'day' ? (
        <Card {...rise(2)} className="max-w-xl">
          <CardHeader>
            <CardTitle>{formatDay(date)}</CardTitle>
            <CardDescription>Tap + or − for each person</CardDescription>
          </CardHeader>
          <div className="-mt-2">
            <DayEditor key={date} messId={mess.id} date={date} members={rosterFor(date)} entries={entries.data ?? []} meId={me.id} />
          </div>
        </Card>
      ) : view === 'calendar' ? (
        <CalendarView month={month} members={shown} entries={entries.data ?? []} today={today} onOpen={setOpenDay} />
      ) : (
        <Card {...rise(2)} className="gap-2 overflow-visible">
          <CardHeader>
            <CardTitle>{formatMonth(month)}</CardTitle>
            <CardDescription>Tap a number to change it. Tap a date to edit the whole day.</CardDescription>
          </CardHeader>
          <MealGrid
            messId={mess.id}
            days={daysBetween(from, to)}
            members={shown}
            entries={entries.data ?? []}
            today={today}
            onPick={(d) => setOpenDay(d)}
          />
        </Card>
      )}

      <Dialog open={openDay !== null} onOpenChange={(open) => !open && setOpenDay(null)}>
        <DialogContent className="gap-3 px-0 pb-4 sm:max-w-md">
          {openDay && (
            <>
              <DialogHeader className="px-5">
                <DialogTitle>{formatDay(openDay)}</DialogTitle>
                <DialogDescription className="subtext">Saves as you tap</DialogDescription>
              </DialogHeader>
              <DayEditor key={openDay} messId={mess.id} date={openDay} members={rosterFor(openDay)} entries={entries.data ?? []} meId={me.id} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

/**
 * Month as a calendar (Saturday to Friday). Every day shows "Dec 1" in its own colour, the day's
 * total as "6 meals", and each person by avatar + name + count, so no number stands alone.
 * On a phone the cells are small, so they show just the date and the total; tap a day for the rest.
 */
function CalendarView({
  month,
  members,
  entries,
  today,
  onOpen,
}: {
  month: string
  members: Member[]
  entries: MealEntry[]
  today: string
  onOpen: (date: string) => void
}) {
  const { from, to } = monthBounds(month)
  const days = daysBetween(from, to)
  const lead = daysBetween(weekStart(from), from).length - 1
  const byDay = useMemo(() => {
    const map = new Map<string, Map<string, number>>()
    for (const e of entries) {
      if (!map.has(e.meal_date)) map.set(e.meal_date, new Map())
      map.get(e.meal_date)!.set(e.member_id, e.meals)
    }
    return map
  }, [entries])

  return (
    <div {...rise(2)} className="glass rounded-[22px] p-2 sm:p-3">
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {WEEKDAYS.map((w) => (
          <div key={w} className="subtext pb-1 text-center text-[0.8125rem] text-muted-foreground">
            {w}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <div key={`lead-${i}`} aria-hidden />
        ))}
        {days.map((d) => {
          const counts = byDay.get(d)
          const total = counts ? [...counts.values()].reduce((s, n) => s + n, 0) : null
          const future = d > today
          const isToday = d === today
          return (
            <button
              key={d}
              type="button"
              disabled={future}
              onClick={() => onOpen(d)}
              aria-label={`${formatDay(d)}: ${total === null ? 'not recorded' : `${total} meals`}`}
              className={cn(
                'flex min-h-[4.25rem] flex-col rounded-[14px] p-1.5 text-left transition-[background-color,transform] duration-150 ease-(--ease-out) active:scale-[0.97] sm:min-h-32 sm:p-2.5',
                future && 'opacity-35',
                !future && !isToday && total === null && 'border border-dashed border-black/15 bg-white/20 hover:bg-white/55',
                !future && !isToday && total !== null && 'bg-white/60 hover:bg-white/90',
                isToday && 'ink-glass hover:bg-[#2a2a2f]',
              )}
            >
              <span className="flex items-start justify-between gap-1">
                <span className={cn('num text-[0.8125rem] leading-tight font-bold sm:text-sm', isToday ? 'text-date-on-ink' : 'text-date')}>
                  <span className="sm:hidden">{Number(d.slice(8))}</span>
                  <span className="hidden sm:inline">{monthDayLabel(d)}</span>
                </span>
                {total !== null && (
                  <span className={cn('hidden rounded-full px-2 py-0.5 text-[0.6875rem] whitespace-nowrap sm:inline', isToday ? 'bg-white/15 text-on-ink' : 'bg-black/[0.06]')}>
                    <b className="num font-bold">{total}</b> meals
                  </span>
                )}
              </span>
              {total !== null && <span className="num mt-1 text-lg leading-none font-bold sm:hidden">{total}</span>}
              {counts && (
                <ul className="mt-auto hidden flex-col gap-1 pt-2 sm:flex">
                  {members.map((m) => (
                    <li key={m.id} className="flex items-center gap-1.5 text-[0.75rem]">
                      <Avatar traits={m.avatar} name={m.display_name} size={16} />
                      <span className={cn('truncate', isToday ? 'text-on-ink-muted' : 'text-muted-foreground')}>{m.display_name}</span>
                      <span className="num ml-auto font-semibold">{counts.get(m.id) ?? '·'}</span>
                    </li>
                  ))}
                </ul>
              )}
              {total === null && !future && <span className={cn('subtext mt-auto hidden text-[0.75rem] sm:block', isToday ? 'text-on-ink-muted' : 'text-muted-foreground')}>Tap to add</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * The sheet, flipped: one row per day and one column per person, so a whole month is a few
 * columns wide instead of 31. Tap a cell to set that person's meals; tap a date for the whole day.
 */
function MealGrid({
  messId,
  days,
  members,
  entries,
  today,
  onPick,
}: {
  messId: string
  days: string[]
  members: Member[]
  entries: MealEntry[]
  today: string
  onPick: (date: string) => void
}) {
  const cell = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of entries) map.set(`${e.member_id}|${e.meal_date}`, e.meals)
    return map
  }, [entries])
  const rows = days.filter((d) => d <= today)
  const dayTotal = (d: string) => members.reduce((t, m) => t + (cell.get(`${m.id}|${d}`) ?? 0), 0)
  const memberTotal = (id: string) => rows.reduce((t, d) => t + (cell.get(`${id}|${d}`) ?? 0), 0)
  const grand = members.reduce((t, m) => t + memberTotal(m.id), 0)
  const headCell = 'sticky top-14 z-10 bg-white/85 px-1 py-2.5 backdrop-blur-md lg:top-0'

  return (
    <div className={cn(members.length > 5 && 'overflow-x-auto')}>
      <table className={cn('w-full table-fixed border-separate border-spacing-0', members.length > 5 && 'min-w-[560px]')}>
        <colgroup>
          <col className="w-24 sm:w-32" />
          {members.map((m) => (
            <col key={m.id} />
          ))}
          <col className="w-14 sm:w-20" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className={cn(headCell, 'pl-5 text-left')}>
              <span className="subtext text-muted-foreground">Date</span>
            </th>
            {members.map((m) => (
              <th key={m.id} scope="col" className={headCell}>
                <span className="flex flex-col items-center gap-1">
                  <Avatar traits={m.avatar} name={m.display_name} size={30} />
                  <span className="max-w-full truncate text-[0.8125rem] font-semibold">{m.display_name}</span>
                  <span className="subtext text-[0.75rem] text-muted-foreground">
                    <span className="num not-italic font-sans font-semibold text-foreground">{memberTotal(m.id)}</span> meals
                  </span>
                </span>
              </th>
            ))}
            <th scope="col" className={cn(headCell, 'pr-4 text-right')}>
              <span className="subtext block text-muted-foreground">Total</span>
              <span className="num block text-[0.8125rem] font-bold">{grand}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => {
            const isToday = d === today
            return (
              <tr key={d} className={cn(isToday && 'bg-black/[0.04]')}>
                <th scope="row" className="border-t border-hairline p-0 text-left font-normal">
                  <button
                    type="button"
                    onClick={() => onPick(d)}
                    aria-label={`Edit ${formatDay(d)}`}
                    className="flex h-12 w-full flex-col justify-center pl-5 text-left transition-colors hover:bg-white/50"
                  >
                    <span className="num text-[0.9375rem] leading-tight font-bold text-date">{monthDayLabel(d)}</span>
                    <span className="subtext text-[0.75rem] leading-tight text-muted-foreground">{isToday ? 'Today' : weekdayShort(d)}</span>
                  </button>
                </th>
                {members.map((m) => (
                  <td key={m.id} className="border-t border-hairline p-0.5 text-center">
                    <MealCell messId={messId} member={m} date={d} value={cell.get(`${m.id}|${d}`)} disabled={false} />
                  </td>
                ))}
                <td className="num border-t border-hairline pr-4 text-right text-[0.9375rem] font-bold">{dayTotal(d)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const QUICK_VALUES = [0, 1, 2, 3, 4, 5, 6]

/** One cell of the meal sheet: tap, pick a number, done (saved optimistically). Number keys work too. */
function MealCell({
  messId,
  member,
  date,
  value,
  disabled,
}: {
  messId: string
  member: Member
  date: string
  value: number | undefined
  disabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const setMeal = useSetMeal(messId)

  function pick(meals: number) {
    setOpen(false)
    if (meals === value) return
    setMeal.mutate(
      { memberId: member.id, date, meals },
      { onError: (err) => notify.error(err) },
    )
  }

  function onKeyDown(e: KeyboardEvent) {
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault()
      pick(Number(e.key))
    }
  }

  const label = `${member.display_name}, ${formatDay(date)}: ${value === undefined ? 'not recorded' : `${value} meals`}`

  if (disabled) {
    return <span className="block py-1.5 text-muted-foreground/30" aria-hidden>·</span>
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={label}
        className={cn(
          'num mx-auto flex h-10 w-full max-w-11 items-center justify-center rounded-[10px] text-[0.9375rem] transition-[background-color,transform] duration-150 ease-(--ease-out) hover:bg-white/80 active:scale-[0.94] data-popup-open:bg-ink data-popup-open:text-on-ink',
          value === undefined && 'text-muted-foreground/45',
          value === 0 && 'text-muted-foreground',
          value !== undefined && value > 2 && 'font-semibold',
        )}
      >
        {value === undefined ? '·' : value}
      </PopoverTrigger>
      <PopoverContent className="glass-strong w-auto rounded-2xl p-2 ring-0" sideOffset={6} onKeyDown={onKeyDown}>
        <p className="px-1 pb-1.5 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{member.display_name}</span>, {formatDay(date)}
        </p>
        <div className="flex gap-1" role="group" aria-label="Meals">
          {QUICK_VALUES.map((n) => (
            <button
              key={n}
              type="button"
              autoFocus={n === (value ?? 2)}
              onClick={() => pick(n)}
              aria-pressed={n === value}
              className={cn(
                'num flex size-9 items-center justify-center rounded-[10px] text-sm font-semibold transition-[background-color,transform] duration-150 ease-(--ease-out) hover:bg-black/[0.06] active:scale-[0.94]',
                n === value && 'bg-ink text-on-ink hover:bg-ink',
              )}
            >
              {n}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
