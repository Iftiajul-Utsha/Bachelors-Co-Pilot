import type { CSSProperties, ReactNode } from 'react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { AvatarPicker } from '@/components/avatar'
import { Logo, PasswordInput, TAGLINE, Wordmark } from '@/components/brand'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DEFAULT_AVATAR, type AvatarTraits } from '@/lib/avatar'
import { friendlyError } from '@/lib/errors'
import { supabase } from '@/lib/supabase'

export function AuthScreenFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid min-h-svh max-w-5xl items-center gap-10 px-5 py-10 lg:grid-cols-[1.1fr_1fr]">
      <div data-rise="" className="flex flex-col gap-5">
        <Logo className="size-12 rounded-[14px]" />
        <h1 className="flex flex-col gap-3">
          <Wordmark className="text-[2.6rem] leading-[1] tracking-[-0.025em] lg:text-[3.6rem]" />
          <span className="subtext text-[1.15rem] text-muted-foreground lg:text-[1.3rem]">{TAGLINE}</span>
        </h1>
      </div>
      <div data-rise="" style={{ '--rise-delay': '90ms' } as CSSProperties} className="glass-strong rounded-[28px] p-6 sm:p-8">
        {children}
      </div>
    </div>
  )
}

export function AuthPage() {
  const [tab, setTab] = useState<string>('signin')
  return (
    <AuthScreenFrame>
      <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
        <TabsList className="w-full">
          <TabsTrigger value="signin">Sign in</TabsTrigger>
          <TabsTrigger value="signup">Create account</TabsTrigger>
        </TabsList>
        <TabsContent value="signin" className="pt-5">
          <SignInForm />
        </TabsContent>
        <TabsContent value="signup" className="pt-5">
          <SignUpForm />
        </TabsContent>
      </Tabs>
    </AuthScreenFrame>
  )
}

function SignInForm() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')).trim(),
      password: String(form.get('password')),
    })
    setBusy(false)
    if (error) setError(friendlyError(error))
  }

  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Field>
          <FieldLabel htmlFor="signin-email">Email</FieldLabel>
          <Input id="signin-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="signin-password">Password</FieldLabel>
          <PasswordInput id="signin-password" name="password" autoComplete="current-password" placeholder="Your password" required />
          <FieldDescription>
            <Link to="/forgot-password">Forgot your password?</Link>
          </FieldDescription>
        </Field>
        <Button type="submit" size="lg" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          Sign in
        </Button>
      </FieldGroup>
    </form>
  )
}

function SignUpForm() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needsConfirm, setNeedsConfirm] = useState(false)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState<AvatarTraits>(DEFAULT_AVATAR)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.auth.signUp({
      email: String(form.get('email')).trim(),
      password: String(form.get('password')),
      options: { data: { display_name: String(form.get('name')).trim(), avatar } },
    })
    setBusy(false)
    if (error) setError(friendlyError(error))
    else if (!data.session) setNeedsConfirm(true)
  }

  if (needsConfirm) {
    return (
      <Alert>
        <AlertDescription>Check your email and open the confirmation link, then sign in.</AlertDescription>
      </Alert>
    )
  }

  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Field>
          <FieldLabel htmlFor="signup-name">Your name</FieldLabel>
          <Input id="signup-name" name="name" autoComplete="nickname" placeholder="What your flatmates call you" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Pick your look</legend>
          <AvatarPicker value={avatar} onChange={setAvatar} name={name || 'You'} />
        </fieldset>
        <Field>
          <FieldLabel htmlFor="signup-email">Email</FieldLabel>
          <Input id="signup-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="signup-password">Password</FieldLabel>
          <PasswordInput id="signup-password" name="password" autoComplete="new-password" placeholder="At least 6 characters" minLength={6} required />
        </Field>
        <Button type="submit" size="lg" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          Create account
        </Button>
      </FieldGroup>
    </form>
  )
}
