import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { friendlyError } from '@/lib/errors'
import { notify } from '@/lib/notify'
import { supabase } from '@/lib/supabase'
import { PasswordInput } from '@/components/brand'
import { AuthScreenFrame } from './auth-page'

export function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const email = String(new FormData(e.currentTarget).get('email')).trim()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    setBusy(false)
    if (error) setError(friendlyError(error))
    else setSent(true)
  }

  return (
    <AuthScreenFrame>
      {sent ? (
        <Alert>
          <AlertDescription>
            If that email has an account, a reset link is on its way. Open it on this device.
          </AlertDescription>
        </Alert>
      ) : (
        <form onSubmit={onSubmit}>
          <FieldGroup>
            <h2 className="text-xl font-bold tracking-[-0.02em]">Reset your password</h2>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Field>
              <FieldLabel htmlFor="forgot-email">Email</FieldLabel>
              <Input id="forgot-email" name="email" type="email" autoComplete="email" required />
              <FieldDescription>We will email you a link to set a new password.</FieldDescription>
            </Field>
            <Button type="submit" size="lg" disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}
              Send reset link
            </Button>
          </FieldGroup>
        </form>
      )}
      <Link to="/" className="text-sm text-primary underline-offset-4 hover:underline">
        Back to sign in
      </Link>
    </AuthScreenFrame>
  )
}

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const password = String(new FormData(e.currentTarget).get('password'))
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) return setError(friendlyError(error))
    notify.saved('Password changed')
    void navigate('/', { replace: true })
  }

  return (
    <AuthScreenFrame>
      <form onSubmit={onSubmit}>
        <FieldGroup>
          <h2 className="text-xl font-bold tracking-[-0.02em]">Set a new password</h2>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Field>
            <FieldLabel htmlFor="new-password">New password</FieldLabel>
            <PasswordInput id="new-password" name="password" autoComplete="new-password" placeholder="At least 6 characters" minLength={6} required />
          </Field>
          <Button type="submit" size="lg" disabled={busy}>
            {busy && <Spinner data-icon="inline-start" />}
            Save new password
          </Button>
        </FieldGroup>
      </form>
    </AuthScreenFrame>
  )
}
