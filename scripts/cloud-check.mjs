// Read-only check of the cloud project: reachable, tables created, closed to strangers.
// Usage: pnpm cloud:check
import { createClient } from '@supabase/supabase-js'
import { requireCloudEnv, stop } from './env.mjs'

const { url, key } = requireCloudEnv()
const client = createClient(url, key, { auth: { persistSession: false } })

const settings = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } }).catch(() => null)
if (!settings) stop(`Cannot reach ${url}. Check the URL, your internet, and that the project is not paused.`)
if (!settings.ok) stop(`The project answered ${settings.status}. The publishable key is probably from another project.`)
const auth = await settings.json()
console.log(`Connected to ${url}\n`)

let failures = 0
function report(label, error, rows) {
  // 42501 = "permission denied": the object exists and signed-out visitors are locked out.
  const ok = error?.code === '42501'
  const why = ok
    ? ''
    : error
      ? /PGRST20[25]/.test(error.code ?? '')
        ? 'missing. Run: pnpm cloud:push'
        : `${error.code ?? ''} ${error.message}`
      : `OPEN to signed-out visitors (${rows?.length ?? 0} rows)`
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${why ? `  (${why})` : ''}`)
  if (!ok) failures++
}

for (const table of ['profiles', 'messes', 'mess_members', 'meal_entries', 'transactions', 'audit_log']) {
  const { data, error } = await client.from(table).select('*').limit(1)
  report(`table ${table} exists and is private`, error, data)
}
const rpcs = {
  my_owned_mess: {},
  set_my_avatar: { p_avatar: {} },
  join_mess: { p_code: 'XXXXXXXX' },
}
for (const [name, args] of Object.entries(rpcs)) {
  const { data, error } = await client.rpc(name, args)
  report(`function ${name} exists and needs sign-in`, error, data)
}

console.log('\nLogin settings (change in the dashboard under Authentication):')
console.log(`  New sign-ups allowed:      ${auth.disable_signup ? 'NO' : 'yes'}`)
console.log(`  Email confirmation needed: ${auth.mailer_autoconfirm ? 'no' : 'yes (needs working email, see CLOUD.md)'}`)

console.log(failures === 0 ? '\nCloud database is ready.' : `\n${failures} check(s) FAILED.`)
process.exit(failures === 0 ? 0 : 1)
