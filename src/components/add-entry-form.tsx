import { useState, type FormEvent } from 'react'
import { KIND_LABEL } from '@/lib/ui'
import { Segmented } from '@/components/segmented'
import { Button } from '@/components/ui/button'
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { SHARED_CATEGORIES, useAddTransaction, useMembers, type TransactionKind } from '@/data/queries'
import { todayInDhaka } from '@/lib/dates'
import { notify } from '@/lib/notify'
import { useCurrentMess } from '@/providers/mess'

const KINDS = (Object.keys(KIND_LABEL) as TransactionKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))

export default function AddEntryForm({ initialKind, onDone }: { initialKind: TransactionKind; onDone: () => void }) {
  const { mess, member: me } = useCurrentMess()
  const members = (useMembers(mess.id).data ?? []).filter((m) => m.is_active)
  const add = useAddTransaction(mess.id)
  const [kind, setKind] = useState<TransactionKind>(initialKind)
  const [memberId, setMemberId] = useState(me.id)
  const [category, setCategory] = useState('electricity')
  const [error, setError] = useState<string | null>(null)
  const fundAllowed = kind === 'bazar' || kind === 'shared'
  const memberItems = [
    ...members.map((m) => ({ label: m.display_name, value: m.id })),
    ...(fundAllowed ? [{ label: 'Mess fund', value: 'fund' }] : []),
  ]
  const fromFund = fundAllowed && memberId === 'fund'
  const categoryItems = SHARED_CATEGORIES.map((c) => ({ label: c.label, value: c.value }))

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const amountTaka = Number(String(form.get('amount')).replace(/[,\s]/g, ''))
    if (!Number.isFinite(amountTaka) || amountTaka <= 0) return setError('Enter an amount above zero.')
    if (Math.round(amountTaka * 100) !== amountTaka * 100) return setError('Use at most two decimal places.')
    try {
      await add.mutateAsync({
        kind,
        memberId: fromFund ? me.id : memberId,
        fromFund,
        amount: Math.round(amountTaka * 100),
        date: String(form.get('date')),
        category: kind === 'shared' ? category : null,
        description: String(form.get('description') ?? ''),
      })
      notify.saved(`${KIND_LABEL[kind]} added`)
      onDone()
    } catch (err) {
      notify.error(err)
    }
  }

  const whoLabel = { bazar: 'Paid by', deposit: 'Given by', withdrawal: 'Taken by', shared: 'Paid by' }[kind]

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>New entry</DialogTitle>
        <DialogDescription>Everyone in {mess.name} will see it.</DialogDescription>
      </DialogHeader>
      <FieldGroup className="gap-4">
        <Field>
          <Segmented label="Entry type" value={kind} onChange={setKind} options={KINDS} />
          <FieldDescription>
            {kind === 'bazar' && 'Groceries for meals. Counts toward the meal rate.'}
            {kind === 'deposit' && 'Cash a member handed to the mess.'}
            {kind === 'withdrawal' && 'Cash a member took back from the mess.'}
            {kind === 'shared' && 'A bill split equally among all members, kept apart from meals.'}
          </FieldDescription>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel htmlFor="entry-amount">Amount</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText>৳</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput id="entry-amount" name="amount" inputMode="decimal" placeholder="0" autoFocus required className="num" />
            </InputGroup>
          </Field>
          <Field>
            <FieldLabel htmlFor="entry-date">Date</FieldLabel>
            <Input id="entry-date" name="date" type="date" defaultValue={todayInDhaka()} max={todayInDhaka()} required />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field className={kind === 'shared' ? '' : 'col-span-2'}>
            <FieldLabel htmlFor="entry-member">{whoLabel}</FieldLabel>
            <Select items={memberItems} value={memberId} onValueChange={(v) => v && setMemberId(String(v))}>
              <SelectTrigger id="entry-member" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {memberItems.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          {kind === 'shared' && (
            <Field>
              <FieldLabel htmlFor="entry-category">Bill</FieldLabel>
              <Select items={categoryItems} value={category} onValueChange={(v) => v && setCategory(String(v))}>
                <SelectTrigger id="entry-category" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {categoryItems.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}
        </div>
        <Field>
          <FieldLabel htmlFor="entry-note">{kind === 'bazar' ? 'What was bought' : 'Note'}</FieldLabel>
          <Input id="entry-note" name="description" maxLength={200} placeholder={kind === 'bazar' ? 'dim, chal, tel' : 'Optional'} />
        </Field>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={add.isPending}>
          {add.isPending && <Spinner data-icon="inline-start" />}
          Save {KIND_LABEL[kind].toLowerCase()}
        </Button>
      </DialogFooter>
    </form>
  )
}
