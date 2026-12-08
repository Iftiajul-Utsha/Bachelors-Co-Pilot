// Copies the local mess (members, meals, money entries) into your cloud account.
// It goes through the normal API and security rules, signed in as you; no secret key is used.
// Local logins are NOT copied. Safe to run again: it adds only what is missing.
// Usage: pnpm cloud:copy --dry-run     show what would be copied
//        pnpm cloud:copy               copy, then compare both sides record by record
import { createClient } from '@supabase/supabase-js'
import { createPrompter, requireCloudEnv, requireLocalEnv, stop } from './env.mjs'

const dryRun = process.argv.includes('--dry-run')
const connect = (url, key) => createClient(url, key, { auth: { persistSession: false } })

function unwrap({ data, error }, what) {
  if (error) stop(`${what} failed: ${error.message}`)
  return data
}

/** The API returns at most 1000 rows at a time. */
async function readAll(client, table, messId) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const page = unwrap(
      await client.from(table).select('*').eq('mess_id', messId).order('id').range(from, from + 999),
      `Reading ${table}`,
    )
    rows.push(...page)
    if (page.length < 1000) return rows
  }
}

async function readMess(client, messId) {
  const mess = unwrap(await client.from('messes').select('*').eq('id', messId).single(), 'Reading the mess')
  const members = unwrap(
    await client.from('mess_members').select('*').eq('mess_id', messId).order('created_at'),
    'Reading members',
  )
  const meals = await readAll(client, 'meal_entries', messId)
  const transactions = await readAll(client, 'transactions', messId)
  const nameOf = new Map(members.map((m) => [m.id, m.display_name]))
  return { mess, members, meals, transactions, nameOf }
}

const mealKey = (side, e) => `${side.nameOf.get(e.member_id)}|${e.meal_date}`
const moneyLine = (side, t) =>
  [t.txn_date, side.nameOf.get(t.member_id), t.kind, t.amount, t.category, t.description, t.paid_from_fund,
    t.voided_at !== null, t.void_reason].join('|')

/** Everything that affects a balance, in a form that can be compared across the two databases. */
function fingerprint(side) {
  return [
    `mess|${side.mess.name}|${side.mess.address}`,
    ...side.members.map((m) => `member|${m.display_name}|${m.joined_on}|${m.is_active}`),
    ...side.meals.map((e) => `meal|${mealKey(side, e)}|${e.meals}`),
    ...side.transactions.map((t) => `money|${moneyLine(side, t)}`),
  ].sort()
}

function summary(side) {
  const months = {}
  const month = (date) => (months[date.slice(0, 7)] ??= { meals: 0, bazar: 0, bills: 0, 'cash in': 0, 'cash out': 0 })
  for (const e of side.meals) month(e.meal_date).meals += e.meals
  const column = { bazar: 'bazar', shared: 'bills', deposit: 'cash in', withdrawal: 'cash out' }
  for (const t of side.transactions) if (!t.voided_at) month(t.txn_date)[column[t.kind]] += t.amount / 100
  console.log(`Mess "${side.mess.name}": ${side.members.map((m) => m.display_name).join(', ')}`)
  console.log(`${side.meals.length} daily meal records, ${side.transactions.length} money entries. Totals in taka:`)
  console.table(Object.fromEntries(Object.entries(months).sort()))
}

// ---------------------------------------------------------------------------
// 1. Read the local mess
// ---------------------------------------------------------------------------
const localEnv = requireLocalEnv()
const local = connect(localEnv.VITE_SUPABASE_URL, localEnv.VITE_SUPABASE_PUBLISHABLE_KEY)
const prompt = createPrompter()
const localEmail = process.env.SOURCE_EMAIL || (await prompt.ask('Email of the mess owner on THIS PC: '))
const localPassword = process.env.SOURCE_PASSWORD || (await prompt.ask('Its password (hidden): ', { secret: true }))
const localLogin = await local.auth.signInWithPassword({ email: localEmail, password: localPassword })
if (localLogin.error) stop(`Cannot sign in on this PC: ${localLogin.error.message}. Is the database running? (pnpm db:start)`)
const localMessId = unwrap(await local.rpc('my_owned_mess'), 'Finding the local mess')
if (!localMessId) stop('There is no local mess to copy.')
const source = await readMess(local, localMessId)

console.log('\nOn this PC:')
summary(source)

if (source.members.some((m) => !m.is_active)) {
  stop('A member is marked as left. Their leaving date cannot be copied, so nothing was changed.')
}
if (dryRun) {
  console.log('Dry run: nothing was sent to the cloud.')
  process.exit(0)
}

// ---------------------------------------------------------------------------
// 2. Sign in to the cloud
// ---------------------------------------------------------------------------
const cloudEnv = requireCloudEnv()
if (new URL(cloudEnv.url).host === new URL(localEnv.VITE_SUPABASE_URL).host) {
  stop('The cloud settings point at the local database. Run: pnpm cloud:env')
}

console.log(`\nCloud: ${cloudEnv.url}`)
const email = process.env.CLOUD_EMAIL || (await prompt.ask('Your cloud account email: '))
const password = process.env.CLOUD_PASSWORD || (await prompt.ask('Password (hidden): ', { secret: true }))
const cloud = connect(cloudEnv.url, cloudEnv.key)
const login = await cloud.auth.signInWithPassword({ email, password })
if (login.error) stop(`Sign-in failed: ${login.error.message}. Create the account first with pnpm dev:cloud.`)

// ---------------------------------------------------------------------------
// 3. Refuse to touch a cloud mess that holds anything different
// ---------------------------------------------------------------------------
let messId = unwrap(await cloud.rpc('my_owned_mess'), 'Looking for your cloud mess')
if (messId) {
  const existing = await readMess(cloud, messId)
  const names = new Set(source.members.map((m) => m.display_name))
  const meals = new Map(source.meals.map((e) => [mealKey(source, e), e.meals]))
  const ids = new Set(source.transactions.map((t) => t.id))
  if (
    existing.mess.name !== source.mess.name ||
    existing.members.some((m) => !names.has(m.display_name)) ||
    existing.meals.some((e) => meals.get(mealKey(existing, e)) !== e.meals) ||
    existing.transactions.some((t) => !ids.has(t.client_id))
  ) {
    stop(`Stopped: your cloud mess "${existing.mess.name}" already has its own records. Nothing was changed.`)
  }
}

const confirmed = process.env.CLOUD_CONFIRM || (await prompt.ask('Copy into this account? Type yes: '))
prompt.close()
if (confirmed !== 'yes') stop('Cancelled. Nothing was changed.')

// ---------------------------------------------------------------------------
// 4. Copy
// ---------------------------------------------------------------------------
const owner = source.members.find((m) => m.role === 'owner')
if (!messId) {
  messId = unwrap(
    await cloud.rpc('create_mess', {
      p_name: source.mess.name,
      p_my_name: owner.display_name,
      p_other_members: source.members.filter((m) => m !== owner).map((m) => m.display_name),
    }),
    'Creating the mess',
  )
}
unwrap(await cloud.from('messes').update({ address: source.mess.address }).eq('id', messId), 'Saving the address')

let target = await readMess(cloud, messId)
for (const m of source.members) {
  if (!target.members.some((x) => x.display_name === m.display_name)) {
    unwrap(await cloud.from('mess_members').insert({ mess_id: messId, display_name: m.display_name }), 'Adding a member')
  }
}
target = await readMess(cloud, messId)
const cloudId = new Map(target.members.map((m) => [m.display_name, m.id]))
const toCloud = (localMemberId) => cloudId.get(source.nameOf.get(localMemberId))

for (const m of source.members) {
  unwrap(
    await cloud
      .from('mess_members')
      .update({ joined_on: m.joined_on, ...(m.avatar && { avatar: m.avatar }) })
      .eq('id', toCloud(m.id)),
    'Saving member details',
  )
}

for (let i = 0; i < source.meals.length; i += 500) {
  unwrap(
    await cloud.from('meal_entries').upsert(
      source.meals.slice(i, i + 500).map((e) => ({
        mess_id: messId,
        member_id: toCloud(e.member_id),
        meal_date: e.meal_date,
        meals: e.meals,
      })),
      { onConflict: 'mess_id,member_id,meal_date' },
    ),
    'Copying meals',
  )
}

// The local entry id becomes the cloud client_id, so running this again never adds an entry twice.
const copied = new Map(target.transactions.map((t) => [t.client_id, t]))
for (const t of [...source.transactions].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
  let there = copied.get(t.id)
  if (!there) {
    there = unwrap(
      await cloud
        .from('transactions')
        .insert({
          mess_id: messId,
          kind: t.kind,
          member_id: toCloud(t.member_id),
          amount: t.amount,
          txn_date: t.txn_date,
          category: t.category,
          description: t.description,
          paid_from_fund: t.paid_from_fund,
          client_id: t.id,
        })
        .select()
        .single(),
      'Copying a money entry',
    )
  }
  if (t.voided_at && !there.voided_at) {
    unwrap(
      await cloud
        .from('transactions')
        .update({ voided_at: new Date().toISOString(), void_reason: t.void_reason })
        .eq('id', there.id),
      'Marking an entry as removed',
    )
  }
}

// ---------------------------------------------------------------------------
// 5. Prove both sides match
// ---------------------------------------------------------------------------
const result = await readMess(cloud, messId)
console.log('\nIn the cloud:')
summary(result)

const want = fingerprint(source)
const got = fingerprint(result)
if (JSON.stringify(want) !== JSON.stringify(got)) {
  console.error('MISMATCH between this PC and the cloud:')
  for (const line of want.filter((l) => !got.includes(l))) console.error(`  missing in cloud: ${line}`)
  for (const line of got.filter((l) => !want.includes(l))) console.error(`  only in cloud:    ${line}`)
  process.exit(1)
}
console.log(`MATCH: all ${want.length} records are the same on this PC and in the cloud.`)
console.log(`Invite code for your flatmates: ${result.mess.invite_code}`)
process.exit(0)
