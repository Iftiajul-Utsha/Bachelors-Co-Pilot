import { CheckIcon, MinusIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useSaveMeals, useSetMeal, type MealEntry, type Member } from '@/data/queries'
import { formatDay } from '@/lib/dates'
import { notify } from '@/lib/notify'
import { Avatar } from '@/components/avatar'
import { cn } from '@/lib/utils'

const DEFAULT_MEALS = 2
const MAX_MEALS = 20

/**
 * One day's meals for every active member.
 * - A day already recorded saves on every tap (optimistic, no Save button).
 * - A new day shows everyone at 2 (the usual) and saves with one tap on "Save day".
 * Render with key={date} so the draft resets when the day changes.
 */
export function DayEditor({
  messId,
  date,
  members,
  entries,
  meId,
  compact = false,
}: {
  messId: string
  date: string
  members: Member[]
  entries: MealEntry[]
  meId: string
  compact?: boolean
}) {
  const setMeal = useSetMeal(messId)
  const saveDay = useSaveMeals(messId)
  const saved = new Map(entries.filter((e) => e.meal_date === date).map((e) => [e.member_id, e.meals]))
  const recorded = saved.size > 0
  const [draft, setDraft] = useState<Record<string, number>>(() =>
    Object.fromEntries(members.map((m) => [m.id, DEFAULT_MEALS])),
  )

  const valueOf = (id: string) => (recorded ? (saved.get(id) ?? 0) : (draft[id] ?? DEFAULT_MEALS))
  const total = members.reduce((s, m) => s + valueOf(m.id), 0)

  function change(member: Member, delta: number) {
    const next = Math.min(MAX_MEALS, Math.max(0, valueOf(member.id) + delta))
    if (!recorded) {
      setDraft((d) => ({ ...d, [member.id]: next }))
      return
    }
    setMeal.mutate(
      { memberId: member.id, date, meals: next },
      { onError: (err) => notify.error(err) },
    )
  }

  async function onSaveDay() {
    try {
      await saveDay.mutateAsync({ date, counts: members.map((m) => ({ memberId: m.id, meals: valueOf(m.id) })) })
      notify.saved('Day saved', `${total} meals on ${formatDay(date)}. Taps now save on their own.`)
    } catch (error) {
      notify.error(error)
    }
  }

  if (members.length === 0) {
    return <p className="px-5 py-4 text-muted-foreground">No active members yet. Add them in Settings.</p>
  }

  return (
    <div className="flex flex-col">
      <ul className="flex flex-col">
        {members.map((m) => {
          const value = valueOf(m.id)
          return (
            <li key={m.id} className={cn('flex items-center gap-3 px-5', compact ? 'py-2' : 'py-2.5')}>
              <Avatar traits={m.avatar} name={m.display_name} size={34} />
              <span className="min-w-0 flex-1 truncate font-medium">
                {m.display_name}
                {m.id === meId && <span className="font-normal text-muted-foreground"> (you)</span>}
              </span>
              <div className="flex items-center gap-1 rounded-full bg-black/[0.05] p-0.5">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="rounded-full hover:bg-white"
                  aria-label={`One less meal for ${m.display_name}`}
                  disabled={value === 0}
                  onClick={() => change(m, -1)}
                >
                  <MinusIcon />
                </Button>
                <output
                  aria-live="polite"
                  aria-label={`${m.display_name} meals`}
                  className={cn('num w-7 text-center text-base font-semibold', !recorded && 'text-muted-foreground')}
                >
                  {value}
                </output>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="rounded-full hover:bg-white"
                  aria-label={`One more meal for ${m.display_name}`}
                  disabled={value === MAX_MEALS}
                  onClick={() => change(m, 1)}
                >
                  <PlusIcon />
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-1 flex min-h-12 items-center justify-between gap-3 border-t border-hairline px-5 pt-3">
        <span className="text-[0.8125rem] text-muted-foreground">
          <span className="num font-semibold text-foreground">{total}</span> meals
          {recorded ? (
            <span className="ml-2 inline-flex items-center gap-1">
              {setMeal.isPending ? <Spinner className="size-3" /> : <CheckIcon className="size-3.5" aria-hidden />}
              {setMeal.isPending ? 'Saving' : 'Saved as you tap'}
            </span>
          ) : (
            ', not recorded yet'
          )}
        </span>
        {!recorded && (
          <Button size="sm" onClick={onSaveDay} disabled={saveDay.isPending}>
            {saveDay.isPending && <Spinner data-icon="inline-start" />}
            Save day
          </Button>
        )}
      </div>
    </div>
  )
}
