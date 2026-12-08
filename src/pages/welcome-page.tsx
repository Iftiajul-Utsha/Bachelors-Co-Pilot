import type { CSSProperties } from 'react'
import { PlusIcon, XIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Brand } from '@/components/brand'
import { useCreateMess, useJoinMess, useOwnedMessId, usePreviewInvite } from '@/data/queries'
import { friendlyError } from '@/lib/errors'
import { notify } from '@/lib/notify'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/providers/auth'
import { useMess } from '@/providers/mess'

export function WelcomePage() {
  const [params, setParams] = useSearchParams()
  const { messes } = useMess()
  const { session } = useAuth()
  const owned = useOwnedMessId(session?.user.id)
  const ownsMess = Boolean(owned.data)
  const requested = params.get('mode')
  const mode = requested === 'join' || requested === 'create' ? requested : ownsMess ? 'join' : 'create'

  return (
    <div className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-6 px-5 py-10">
      <Brand showTagline />
      <div data-rise="" className="flex flex-col gap-2">
        <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.03em]">
          {messes.length === 0 ? 'Set up your mess' : 'Join another mess'}
        </h1>
        <p className="text-muted-foreground">
          Create your mess and list your flatmates, or join one a friend already made. Each person can create one mess.
        </p>
      </div>
      <div data-rise="" style={{ '--rise-delay': '70ms' } as CSSProperties} className="glass-strong rounded-[28px] p-6">
        <Tabs value={mode} onValueChange={(v) => setParams({ mode: String(v) })}>
          <TabsList className="w-full">
            <TabsTrigger value="create">Create a mess</TabsTrigger>
            <TabsTrigger value="join">Join with code</TabsTrigger>
          </TabsList>
          <TabsContent value="create" className="pt-5">
            {ownsMess ? (
              <Alert>
                <AlertDescription>
                  You already created a mess. Each person can create one; you can still join others with an invite code.
                </AlertDescription>
              </Alert>
            ) : (
              <CreateMessForm />
            )}
          </TabsContent>
          <TabsContent value="join" className="pt-5">
            <JoinMessForm initialCode={params.get('code') ?? ''} />
          </TabsContent>
        </Tabs>
      </div>
      <div className="flex justify-between text-sm">
        {messes.length > 0 ? (
          <Link to="/" className="text-foreground underline-offset-4 hover:underline">
            Back to my mess
          </Link>
        ) : (
          <span />
        )}
        <button type="button" className="text-muted-foreground underline-offset-4 hover:underline" onClick={() => void supabase.auth.signOut()}>
          Sign out
        </button>
      </div>
    </div>
  )
}

function CreateMessForm() {
  const { session } = useAuth()
  const { select } = useMess()
  const navigate = useNavigate()
  const createMess = useCreateMess()
  const defaultName = (session?.user.user_metadata.display_name as string | undefined) ?? ''
  const [others, setOthers] = useState<string[]>(['', ''])

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    try {
      const messId = await createMess.mutateAsync({
        name: String(form.get('messName')),
        myName: String(form.get('myName')),
        others: others.map((o) => o.trim()).filter(Boolean),
      })
      select(messId)
      notify.saved('Mess created', 'Invite your flatmates from Settings.')
      void navigate('/', { replace: true })
    } catch (error) {
      notify.error(error)
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="mess-name">Mess name</FieldLabel>
          <Input id="mess-name" name="messName" placeholder="e.g. Sunrise Flat" required maxLength={80} />
        </Field>
        <Field>
          <FieldLabel htmlFor="my-name">Your name in this mess</FieldLabel>
          <Input id="my-name" name="myName" defaultValue={defaultName} required maxLength={60} />
        </Field>
        <FieldSet>
          <FieldLegend variant="label">Flatmates who share meals and costs</FieldLegend>
          <FieldDescription>
            They can join later with the invite code and pick their name. Costs are split equally among
            everyone listed.
          </FieldDescription>
          <FieldGroup className="gap-2">
            {others.map((value, i) => (
              <InputGroup key={i}>
                <InputGroupInput
                  aria-label={`Flatmate ${i + 1} name`}
                  placeholder={`Flatmate ${i + 1}`}
                  value={value}
                  maxLength={60}
                  onChange={(e) => setOthers((o) => o.map((x, j) => (j === i ? e.target.value : x)))}
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    aria-label={`Remove flatmate ${i + 1}`}
                    size="icon-xs"
                    onClick={() => setOthers((o) => o.filter((_, j) => j !== i))}
                  >
                    <XIcon />
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            ))}
            <Button type="button" variant="outline" onClick={() => setOthers((o) => [...o, ''])}>
              <PlusIcon data-icon="inline-start" />
              Add flatmate
            </Button>
          </FieldGroup>
        </FieldSet>
        <Button type="submit" size="lg" disabled={createMess.isPending}>
          {createMess.isPending && <Spinner data-icon="inline-start" />}
          Create mess
        </Button>
      </FieldGroup>
    </form>
  )
}

function JoinMessForm({ initialCode }: { initialCode: string }) {
  const { select } = useMess()
  const navigate = useNavigate()
  const preview = usePreviewInvite()
  const join = useJoinMess()
  const [code, setCode] = useState(initialCode)
  const [slot, setSlot] = useState<string>('new')
  const [error, setError] = useState<string | null>(null)

  const rows = preview.data ?? []
  const messName = rows[0]?.mess_name
  const openSlots = rows.filter((r) => r.member_id)

  async function lookUp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    try {
      const result = await preview.mutateAsync(code)
      if (result.length === 0) setError('That invite code does not match any mess. Check it and try again.')
      setSlot(result.find((r) => r.member_id)?.member_id ?? 'new')
    } catch (err) {
      setError(friendlyError(err))
    }
  }

  async function onJoin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const name = String(new FormData(e.currentTarget).get('displayName') ?? '')
    try {
      const messId = await join.mutateAsync({
        code,
        memberId: slot === 'new' ? undefined : slot,
        displayName: slot === 'new' ? name : undefined,
      })
      select(messId)
      notify.saved(`Joined ${messName}`)
      void navigate('/', { replace: true })
    } catch (err) {
      setError(friendlyError(err))
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={lookUp}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="invite-code">Invite code</FieldLabel>
            <Input
              id="invite-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="8 letters and numbers"
              autoCapitalize="characters"
              className="num tracking-widest"
              required
            />
            <FieldDescription>Ask whoever created the mess. It is in Settings, under Invite flatmates.</FieldDescription>
          </Field>
          <Button type="submit" variant={messName ? 'outline' : 'default'} disabled={preview.isPending}>
            {preview.isPending && <Spinner data-icon="inline-start" />}
            Find mess
          </Button>
        </FieldGroup>
      </form>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {messName && (
        <form onSubmit={onJoin}>
          <FieldGroup>
            <FieldSet>
              <FieldLegend variant="label">Which one are you in {messName}?</FieldLegend>
              <ToggleGroup
                value={[slot]}
                onValueChange={(v) => v[0] && setSlot(String(v[0]))}
                className="flex-wrap justify-start"
                variant="outline"
              >
                {openSlots.map((r) => (
                  <ToggleGroupItem key={r.member_id} value={r.member_id!} className="h-11 px-4">
                    {r.member_name}
                  </ToggleGroupItem>
                ))}
                <ToggleGroupItem value="new" className="h-11 px-4">
                  Someone new
                </ToggleGroupItem>
              </ToggleGroup>
            </FieldSet>
            {slot === 'new' && (
              <Field>
                <FieldLabel htmlFor="join-name">Your name</FieldLabel>
                <Input id="join-name" name="displayName" required maxLength={60} />
              </Field>
            )}
            <Button type="submit" size="lg" disabled={join.isPending}>
              {join.isPending && <Spinner data-icon="inline-start" />}
              Join {messName}
            </Button>
          </FieldGroup>
        </form>
      )}
    </div>
  )
}
