// Fills a DEMO account with a made-up mess, so every screen has something to show.
// The account must already exist and its email must start with "demo".
// Usage: pnpm cloud:demo      (asks for the password; DEMO_EMAIL changes the default email)
// It goes through the normal API and security rules, so it only ever touches the demo mess.
import { createClient } from '@supabase/supabase-js'
import { createPrompter, requireCloudEnv, stop } from './env.mjs'

const { url, key } = requireCloudEnv()
const email = process.env.DEMO_EMAIL || 'demo@example.com'
if (!email.startsWith('demo')) stop('This script only fills accounts whose email starts with "demo".')

let password = process.env.DEMO_PASSWORD
if (!password) {
  const prompt = createPrompter()
  password = await prompt.ask(`Password for ${email} (hidden): `, { secret: true })
  prompt.close()
}

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const login = await db.auth.signInWithPassword({ email, password })
if (login.error) stop(`Sign-in failed: ${login.error.message}`)

function unwrap({ data, error }, what) {
  if (error) stop(`${what} failed: ${error.message}`)
  return data
}

if (unwrap(await db.rpc('my_owned_mess'), 'Looking for a mess')) {
  // Let the connection settle first: exiting at once can crash Node on Windows.
  await new Promise((resolve) => setTimeout(resolve, 300))
  stop('This demo account already has its mess. Nothing was changed.')
}

const people = [
  { name: 'Demo', joined: '2026-11-01', avatar: { skin: 'medium', hair: 'short', build: 'average', glasses: false } },
  { name: 'Tanvir', joined: '2026-11-01', avatar: { skin: 'tan', hair: 'long', build: 'slim', glasses: false } },
  { name: 'Nabil', joined: '2026-11-01', avatar: { skin: 'dark', hair: 'curly', build: 'chubby', glasses: true } },
  // Joins in December, so November bills are split three ways and December bills four ways.
  { name: 'Rafi', joined: '2026-12-01', avatar: { skin: 'fair', hair: 'short', build: 'average', glasses: true } },
]

const messId = unwrap(
  await db.rpc('create_mess', {
    p_name: 'Demo Mess',
    p_my_name: people[0].name,
    p_other_members: people.slice(1).map((p) => p.name),
  }),
  'Creating the mess',
)
unwrap(await db.from('messes').update({ address: 'Sample House, Road 1, Dhaka' }).eq('id', messId), 'Address')
const members = unwrap(await db.from('mess_members').select('id, display_name').eq('mess_id', messId), 'Members')
const idOf = Object.fromEntries(members.map((m) => [m.display_name, m.id]))
for (const p of people) {
  unwrap(
    await db.from('mess_members').update({ joined_on: p.joined, avatar: p.avatar }).eq('id', idOf[p.name]),
    `Details for ${p.name}`,
  )
}

// Meals: every day from 1 November up to today (Dhaka time).
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date())
const pattern = [2, 2, 1, 2, 0, 3, 2, 1, 2, 2]
const meals = []
for (let d = new Date('2026-11-01T00:00:00Z'), n = 0; d.toISOString().slice(0, 10) <= today; d.setUTCDate(d.getUTCDate() + 1), n++) {
  const date = d.toISOString().slice(0, 10)
  people.forEach((p, i) => {
    if (date >= p.joined) {
      meals.push({ mess_id: messId, member_id: idOf[p.name], meal_date: date, meals: pattern[(n + i * 3) % pattern.length] })
    }
  })
}
for (let i = 0; i < meals.length; i += 500) {
  unwrap(await db.from('meal_entries').insert(meals.slice(i, i + 500)), 'Meals')
}

// [date, who, kind, taka, note, category, paid from the mess fund]
const money = [
  ['11-01', 'Tanvir', 'deposit', 2000, 'Cash for the fund'],
  ['11-01', 'Nabil', 'deposit', 1500, 'Cash for the fund'],
  ['11-02', 'Demo', 'bazar', 1250, 'chal, dal, tel'],
  ['11-05', 'Tanvir', 'bazar', 640, 'murgi, alu'],
  ['11-07', 'Demo', 'shared', 1050, 'October gas', 'gas'],
  ['11-09', 'Nabil', 'bazar', 480, 'mach, sobji'],
  ['11-10', 'Tanvir', 'shared', 1480, 'October electricity', 'electricity'],
  ['11-12', 'Demo', 'bazar', 650, 'dim, peyaj, morich', null, true],
  ['11-15', 'Demo', 'shared', 900, 'Wi-Fi', 'internet'],
  ['11-16', 'Nabil', 'bazar', 1120, 'chal 20 kg'],
  ['11-20', 'Demo', 'shared', 400, 'Water jars', 'water', true],
  ['11-21', 'Tanvir', 'bazar', 530, 'mach, begun'],
  ['11-25', 'Demo', 'bazar', 760, 'gorur mangsho'],
  ['11-28', 'Nabil', 'shared', 3000, 'Cook salary', 'cook'],
  ['11-29', 'Nabil', 'withdrawal', 200, 'Took back change'],
  ['12-01', 'Rafi', 'deposit', 2000, 'Joining cash'],
  ['12-02', 'Rafi', 'bazar', 870, 'chal, tel, lobon'],
  ['12-03', 'Demo', 'bazar', 410, 'dim, sobji'],
  ['12-04', 'Tanvir', 'shared', 1320, 'November electricity', 'electricity'],
  ['12-05', 'Nabil', 'bazar', 560, 'murgi', null, true],
  ['12-06', 'Demo', 'shared', 900, 'Wi-Fi', 'internet'],
  ['12-07', 'Tanvir', 'bazar', 350, 'dal, alu'],
]
for (const [day, who, kind, taka, note, category = null, fromFund = false] of money) {
  const date = `2026-${day}`
  if (date > today) continue
  unwrap(
    await db.from('transactions').insert({
      mess_id: messId,
      member_id: idOf[who],
      kind,
      amount: taka * 100,
      txn_date: date,
      category,
      description: note,
      paid_from_fund: fromFund,
    }),
    `Entry ${note}`,
  )
}

// One entry added twice and then removed, to show how corrections look.
const duplicate = unwrap(
  await db
    .from('transactions')
    .insert({ mess_id: messId, member_id: idOf.Demo, kind: 'bazar', amount: 41000, txn_date: '2026-12-03', description: 'dim, sobji' })
    .select('id')
    .single(),
  'Duplicate entry',
)
unwrap(
  await db
    .from('transactions')
    .update({ voided_at: new Date().toISOString(), void_reason: 'Entered twice' })
    .eq('id', duplicate.id),
  'Removing the duplicate',
)

console.log(`Created "Demo Mess" with ${people.length} members, ${meals.length} meal records and ${money.length + 1} entries.`)
process.exit(0)
