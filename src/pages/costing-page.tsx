import { CheckIcon, LandmarkIcon, ReceiptIcon } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { Amount } from '@/components/amount'
import { Avatar } from '@/components/avatar'
import { PageHeader } from '@/components/app-shell'
import { PeriodSwitcher } from '@/components/month-switcher'
import { Segmented } from '@/components/segmented'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import {
  categoryLabel,
  SHARED_CATEGORIES,
  useAddTransaction,
  useVoidTransaction,
  type Member,
  type Transaction,
  type TransactionKind,
} from '@/data/queries'
import { useMonth } from '@/data/use-month'
import type { MonthStatement } from '@/domain/statement'
import { currentMonth, formatDateTime, formatDay, formatMonth, formatShortDate, shiftMonth, todayInDhaka } from '@/lib/dates'
import { formatTaka } from '@/lib/money'
import { notify } from '@/lib/notify'
import { KIND_LABEL, rise } from '@/lib/ui'
import { cn } from '@/lib/utils'
import { useCurrentMess } from '@/providers/mess'

type Tab = 'meal' | 'utility'
const TABS = [
  { value: 'meal', label: 'Meal costs' },
  { value: 'utility', label: 'Utility bills' },
] as const
const FUND = 'fund'

export function CostingPage() {
  const { mess, member: me } = useCurrentMess()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'utility' ? 'utility' : 'meal'
  const [month, setMonth] = useState(currentMonth())
  const [selected, setSelected] = useState<Transaction | null>(null)
  const data = useMonth(mess.id, month)
  const members = data.members ?? []
  const active = members.filter((m) => m.is_active)
  const nameOf = (id: string) => members.find((m) => m.id === id)?.display_name ?? 'Unknown'
  const isCurrent = month === currentMonth()
  const s = data.statement
  const rows = (data.transactions ?? []).filter((t) => (tab === 'utility' ? t.kind === 'shared' : t.kind !== 'shared'))

  return (
    <>
      <PageHeader title="Costing" subtitle={tab === 'meal' ? 'Bazar and groceries set the meal rate' : 'Gas, electricity, Wi-Fi and more, split equally'}>
        <PeriodSwitcher
          label={formatMonth(month)}
          onPrev={() => setMonth(shiftMonth(month, -1))}
          onNext={() => setMonth(shiftMonth(month, 1))}
          nextDisabled={isCurrent}
          prevLabel="Previous month"
          nextLabel="Next month"
        />
      </PageHeader>

      <div {...rise(1)}>
        <Segmented label="Costing section" value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} options={TABS} className="w-full max-w-xs" />
      </div>

      {!s ? (
        <Skeleton className="h-96 rounded-[20px]" />
      ) : (
        <>
          {isCurrent && (
            <Card {...rise(2)} className="px-5">
              <QuickAdd key={tab} messId={mess.id} meId={me.id} active={active} tab={tab} />
            </Card>
          )}

          <Card {...rise(3)} className="gap-0 py-0">
            <Summary tab={tab} s={s} active={active} />
            <Ledger rows={rows} nameOf={nameOf} onOpen={setSelected} empty={tab === 'meal' ? 'No bazar or cash this month.' : 'No bills this month.'} />
          </Card>
        </>
      )}

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-md">
          {selected && <EntryDetail txn={selected} who={nameOf(selected.member_id)} onDone={() => setSelected(null)} />}
        </DialogContent>
      </Dialog>
    </>
  )
}

/** One plain sentence plus a row of per-person (or per-bill) totals. */
function Summary({ tab, s, active }: { tab: Tab; s: MonthStatement; active: Member[] }) {
  if (tab === 'meal') {
    const people = s.members.filter((m) => m.bazarPaid > 0 || m.cashNet !== 0)
    return (
      <div className="flex flex-col gap-3 px-5 py-5">
        <p className="text-[0.9375rem]">
          Bazar <b className="num">{formatTaka(s.meal.totalBazar)}</b> over <b className="num">{s.meal.totalMeals}</b> meals ={' '}
          <b className="num">{formatTaka(s.meal.mealRate, { decimals: 2 })}</b> a meal.
          <span className="subtext text-muted-foreground"> Mess fund holds {formatTaka(s.fund.balance)}.</span>
        </p>
        {people.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {people.map((m) => (
              <li key={m.memberId} className="rounded-full bg-white/50 px-3 py-1 text-[0.8125rem]">
                <span className="font-semibold">{m.name}</span> <span className="num text-muted-foreground">{formatTaka(m.bazarPaid)} bazar</span>
                {m.cashNet !== 0 && <span className="num text-muted-foreground">, {formatTaka(m.cashNet)} cash</span>}
              </li>
            ))}
            {s.fund.spentOnBazar > 0 && (
              <li className="rounded-full bg-white/50 px-3 py-1 text-[0.8125rem]">
                <span className="font-semibold">Mess fund</span> <span className="num text-muted-foreground">{formatTaka(s.fund.spentOnBazar)} bazar</span>
              </li>
            )}
          </ul>
        )}
      </div>
    )
  }
  const share = s.shared.members[0]?.share ?? 0
  return (
    <div className="flex flex-col gap-3 px-5 py-5">
      <p className="text-[0.9375rem]">
        Bills <b className="num">{formatTaka(s.shared.total)}</b> split between <b className="num">{s.shared.members.length}</b> members ={' '}
        <b className="num">{formatTaka(share)}</b> each.
        {active.length !== s.shared.members.length && <span className="subtext text-muted-foreground"> Counts everyone who lived here this month.</span>}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {s.members
          .filter((m) => m.sharedPaid > 0)
          .map((m) => (
            <li key={m.memberId} className="rounded-full bg-white/50 px-3 py-1 text-[0.8125rem]">
              <span className="font-semibold">{m.name}</span> <span className="num text-muted-foreground">paid {formatTaka(m.sharedPaid)}</span>
            </li>
          ))}
        {s.fund.spentOnBills > 0 && (
          <li className="rounded-full bg-white/50 px-3 py-1 text-[0.8125rem]">
            <span className="font-semibold">Mess fund</span> <span className="num text-muted-foreground">paid {formatTaka(s.fund.spentOnBills)}</span>
          </li>
        )}
      </ul>
    </div>
  )
}

/**
 * The one entry form. Tap who paid (you by default, or the mess fund), type the amount, press Enter.
 * It clears and keeps focus for the next entry.
 */
function QuickAdd({ messId, meId, active, tab }: { messId: string; meId: string; active: Member[]; tab: Tab }) {
  const add = useAddTransaction(messId)
  const [kind, setKind] = useState<TransactionKind>(tab === 'utility' ? 'shared' : 'bazar')
  const [payer, setPayer] = useState<string>(meId)
  const [category, setCategory] = useState('gas')
  const [date, setDate] = useState(todayInDhaka())
  const [error, setError] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)
  const noteRef = useRef<HTMLInputElement>(null)
  const fundAllowed = kind === 'bazar' || kind === 'shared'
  const fromFund = fundAllowed && payer === FUND

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const amountTaka = Number((amountRef.current?.value ?? '').replace(/[,\s]/g, ''))
    if (!Number.isFinite(amountTaka) || amountTaka <= 0) return setError('Enter an amount above zero.')
    if (Math.round(amountTaka * 100) !== amountTaka * 100) return setError('Use at most two decimal places.')
    setError(null)
    const amount = Math.round(amountTaka * 100)
    try {
      await add.mutateAsync({
        kind,
        // A fund payment is still recorded against the person who entered it (who handled the cash).
        memberId: fromFund ? meId : payer,
        fromFund,
        amount,
        date,
        category: kind === 'shared' ? category : null,
        description: noteRef.current?.value ?? '',
      })
      const what = kind === 'shared' ? categoryLabel(category) : KIND_LABEL[kind]
      const who = fromFund ? 'the mess fund' : active.find((m) => m.id === payer)?.display_name
      notify.saved(`${what} added`, `${formatTaka(amount)} by ${who}`)
      if (amountRef.current) amountRef.current.value = ''
      if (noteRef.current) noteRef.current.value = ''
      amountRef.current?.focus()
      setJustSaved(true)
      window.setTimeout(() => setJustSaved(false), 1400)
    } catch (err) {
      notify.error(err)
    }
  }

  const chip = (on: boolean) =>
    cn(
      'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-medium transition-[background-color,color,transform] duration-150 ease-(--ease-out) active:scale-[0.96]',
      on ? 'ink-glass text-on-ink' : 'bg-white/50 hover:bg-white/80',
    )
  const payerLabel = kind === 'deposit' ? 'Given by' : kind === 'withdrawal' ? 'Taken back by' : 'Paid by'

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {tab === 'meal' ? (
        <Segmented
          label="Entry type"
          value={kind}
          onChange={(k) => {
            setKind(k)
            if (k !== 'bazar' && payer === FUND) setPayer(meId)
          }}
          options={[
            { value: 'bazar', label: 'Bazar' },
            { value: 'deposit', label: 'Cash in' },
            { value: 'withdrawal', label: 'Cash out' },
          ]}
          className="w-full max-w-sm"
        />
      ) : (
        <div role="group" aria-label="Bill" className="flex flex-wrap gap-1.5">
          {SHARED_CATEGORIES.map((c) => (
            <button key={c.value} type="button" aria-pressed={category === c.value} className={chip(category === c.value)} onClick={() => setCategory(c.value)}>
              {c.label}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <span className="subtext text-muted-foreground">{payerLabel}</span>
        <div role="group" aria-label={payerLabel} className="flex flex-wrap gap-1.5">
          {active.map((m) => (
            <button key={m.id} type="button" aria-pressed={payer === m.id} className={chip(payer === m.id)} onClick={() => setPayer(m.id)}>
              <Avatar traits={m.avatar} name={m.display_name} size={22} className={payer === m.id ? 'ring-1 ring-white/40' : ''} />
              {m.display_name}
            </button>
          ))}
          {fundAllowed && (
            <button type="button" aria-pressed={payer === FUND} className={chip(payer === FUND)} onClick={() => setPayer(FUND)}>
              <LandmarkIcon className="size-3.5" aria-hidden />
              Mess fund
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_minmax(0,9.5rem)_auto] sm:items-end">
        <Field>
          <FieldLabel htmlFor={`amount-${tab}`}>Amount</FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <InputGroupText>৳</InputGroupText>
            </InputGroupAddon>
            <InputGroupInput ref={amountRef} id={`amount-${tab}`} inputMode="decimal" placeholder="0" required className="num" aria-invalid={Boolean(error)} />
          </InputGroup>
        </Field>
        <Field>
          <FieldLabel htmlFor={`date-${tab}`}>Date</FieldLabel>
          <Input id={`date-${tab}`} type="date" value={date} max={todayInDhaka()} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field className="col-span-2 sm:col-span-1 sm:row-start-1 sm:col-start-2">
          <FieldLabel htmlFor={`note-${tab}`}>{kind === 'bazar' ? 'What was bought' : 'Note'}</FieldLabel>
          <Input ref={noteRef} id={`note-${tab}`} maxLength={200} placeholder={kind === 'bazar' ? 'dim, chal, tel, sobji' : 'optional'} />
        </Field>
        <Button type="submit" className="col-span-2 sm:col-span-1" disabled={add.isPending}>
          {add.isPending ? <Spinner data-icon="inline-start" /> : justSaved ? <CheckIcon data-icon="inline-start" /> : null}
          {justSaved ? 'Added' : 'Add'}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  )
}

function Ledger({ rows, nameOf, onOpen, empty }: { rows: Transaction[]; nameOf: (id: string) => string; onOpen: (t: Transaction) => void; empty: string }) {
  if (rows.length === 0) {
    return (
      <Empty className="border-t border-hairline py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ReceiptIcon />
          </EmptyMedia>
          <EmptyTitle>Nothing here yet</EmptyTitle>
          <EmptyDescription className="subtext">{empty}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  return (
    <table className="w-full text-[0.875rem]">
      <tbody>
        {rows.map((t) => (
          <tr key={t.id} onClick={() => onOpen(t)} className={cn('cursor-pointer border-t border-hairline transition-colors hover:bg-white/40', t.voided_at && 'text-muted-foreground')}>
            <td className="num w-20 py-3 pl-5 align-top whitespace-nowrap text-muted-foreground">{formatShortDate(t.txn_date)}</td>
            <td className="py-3 pr-3 align-top">
              <button type="button" className="text-left" onClick={(e) => { e.stopPropagation(); onOpen(t) }}>
                <span className="font-semibold">{t.paid_from_fund ? 'Mess fund' : nameOf(t.member_id)}</span>
                <span className="text-muted-foreground"> {t.kind === 'shared' ? categoryLabel(t.category) : KIND_LABEL[t.kind].toLowerCase()}</span>
              </button>
              {t.description && <span className="subtext block text-[0.8125rem] text-muted-foreground">{t.description}</span>}
            </td>
            <td className="py-3 pr-5 text-right align-top whitespace-nowrap">
              {t.voided_at ? <Badge variant="outline">Removed</Badge> : <Amount poisha={t.kind === 'withdrawal' ? -t.amount : t.amount} className="font-semibold" />}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function EntryDetail({ txn, who, onDone }: { txn: Transaction; who: string; onDone: () => void }) {
  const voidTxn = useVoidTransaction()
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')

  async function onVoid() {
    try {
      await voidTxn.mutateAsync({ id: txn.id, reason })
      notify.saved('Entry removed', 'It stays in Activity so everyone can see the change.')
      onDone()
    } catch (err) {
      notify.error(err)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>{txn.kind === 'shared' ? categoryLabel(txn.category) : KIND_LABEL[txn.kind]}</DialogTitle>
        <DialogDescription className="subtext">
          {txn.paid_from_fund ? `Paid from the mess fund, entered by ${who}` : who}, {formatDay(txn.txn_date)}
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1">
        <Amount poisha={txn.amount} className={cn('text-[2rem] font-bold tracking-[-0.03em]', txn.voided_at && 'line-through opacity-50')} />
        {txn.description && <p>{txn.description}</p>}
        <p className="subtext text-muted-foreground">Recorded {formatDateTime(txn.created_at)}</p>
        {txn.voided_at && (
          <p className="text-sm text-muted-foreground">
            Removed {formatDateTime(txn.voided_at)}
            {txn.void_reason ? `: ${txn.void_reason}` : ''}. It no longer counts in any total.
          </p>
        )}
      </div>
      {!txn.voided_at && confirming && (
        <Field>
          <FieldLabel htmlFor="void-reason">Why remove it?</FieldLabel>
          <Input id="void-reason" value={reason} maxLength={200} placeholder="Entered twice" onChange={(e) => setReason(e.target.value)} autoFocus />
          <FieldDescription>To fix an amount, remove it and add the correct one.</FieldDescription>
        </Field>
      )}
      <DialogFooter>
        <Button variant="ghost" onClick={onDone}>
          Close
        </Button>
        {!txn.voided_at &&
          (confirming ? (
            <Button variant="destructive" onClick={onVoid} disabled={voidTxn.isPending}>
              {voidTxn.isPending && <Spinner data-icon="inline-start" />}
              Remove entry
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setConfirming(true)}>
              Remove…
            </Button>
          ))}
      </DialogFooter>
    </div>
  )
}
