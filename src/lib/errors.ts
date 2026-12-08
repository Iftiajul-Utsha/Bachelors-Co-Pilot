/** Turns Supabase / Postgres errors into one plain sentence that says what to do. */
export function friendlyError(error: unknown): string {
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error)

  if (/invalid login credentials/i.test(message)) return 'Wrong email or password.'
  if (/user already registered/i.test(message)) return 'An account with this email already exists. Sign in instead.'
  if (/password should be at least/i.test(message)) return 'Use a password of at least 6 characters.'
  if (/already created a mess|messes_one_per_owner/i.test(message))
    return 'You already created a mess. Each person can create one mess; you can still join others with a code.'
  if (/invite code not found/i.test(message)) return 'That invite code does not match any mess. Check it and try again.'
  if (/already taken/i.test(message)) return 'Someone already joined as that name. Pick another or join as new.'
  if (/row-level security|permission denied/i.test(message)) return 'You do not have access to do that in this mess.'
  if (/failed to fetch|network/i.test(message)) return 'Cannot reach the server. Check your connection and try again.'
  if (/already voided/i.test(message)) return 'This entry was already removed.'
  return message
}
