// Seeds the LOCAL database with made-up demo accounts and a reference month (October 2026),
// going through the normal API + RLS exactly like the app does.
// Usage: pnpm db:reset && pnpm db:seed-demo
//
// Demo logins (password for all: demo1234):
//   asif@example.com (owner), babu@example.com, chayan@example.com
import { createClient } from '@supabase/supabase-js'
import { requireLocalEnv } from './env.mjs'

const env = requireLocalEnv()
const URL = env.VITE_SUPABASE_URL
const KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY
const PASSWORD = 'demo1234'
const taka = (n) => n * 100

// Traits are picked at sign-up in the real app.
const LOOKS = {
  Asif: { skin: 'medium', hair: 'long', build: 'average', glasses: false },
  Babu: { skin: 'dark', hair: 'short', build: 'chubby', glasses: false },
  Chayan: { skin: 'tan', hair: 'short', build: 'average', glasses: true },
}

async function signIn(name, email) {
  const client = createClient(URL, KEY, { auth: { persistSession: false } })
  const signedIn = await client.auth.signInWithPassword({ email, password: PASSWORD })
  if (signedIn.error) {
    const { error } = await client.auth.signUp({ email, password: PASSWORD, options: { data: { display_name: name, avatar: LOOKS[name] } } })
    if (error) throw error
  }
  return client
}

function check({ error }, what) {
  if (error) throw new Error(`${what}: ${error.message}`)
}

// [first, second, third member] meals per day in October.
const octMeals = [
  [2, 2, 2], [2, 2, 2], [2, 2, 2], [1, 2, 2], [0, 2, 2], [2, 2, 4], [1, 2, 4], [1, 2, 2], [1, 2, 2], [1, 0, 2],
  [1, 1, 1], [2, 0, 2], [2, 2, 2], [0, 0, 0], [2, 2, 2], [1, 2, 2], [2, 2, 2], [1, 1, 2], [2, 2, 2], [0, 0, 0],
  [0, 0, 0], [2, 0, 2], [2, 2, 2], [2, 2, 2], [2, 2, 2], [0, 0, 0], [2, 2, 2], [1, 1, 2], [2, 2, 2], [1, 1, 1],
]
// Bazar: [day, payer, taka, description]
const octBazar = [
  [1, 'u', 150, ''], [8, 'u', 1000, ''], [8, 'r', 730, ''], [8, 'a', 400, ''], [9, 'u', 35, ''],
  [10, 'u', 330, ''], [10, 'a', 250, ''], [12, 'a', 270, 'dim lau'], [15, 'a', 500, 'mach + begun'],
  [16, 'u', 150, 'chaal, morich'], [16, 'a', 100, 'chaal, morich'],
  [18, 'u', 150, 'tel, dim, mach, alu, peyaj, vim, dal'], [18, 'a', 465, 'tel, dim, mach, alu, peyaj, vim, dal'],
  [19, 'u', 80, 'baigan'], [21, 'u', 150, 'tomato, tel, anda'], [21, 'r', 130, 'tomato, tel, anda'],
  [22, 'r', 200, 'chal, begun'], [22, 'a', 30, 'chal, begun'],
  [23, 'r', 200, 'tel, lobon, dim, kacha morich, holud'], [23, 'a', 100, 'tel, lobon, dim, kacha morich, holud'],
  [24, 'a', 100, 'dim'], [25, 'a', 170, 'dim, sim'], [26, 'r', 440, 'murgi, alu, lau'], [28, 'a', 350, 'dim, chal, tel'],
  [30, 'u', 200, 'dim'], [30, 'r', 50, 'dim'], [31, 'u', 100, 'dim'], [31, 'r', 100, 'dim'], [31, 'a', 50, 'dim'],
]
// Early-December sample data.
const decMeals = [[2, 2, 2], [1, 2, 2], [0, 0, 0], [2, 1, 2], [0, 2, 1]]
const decBazar = [[3, 'a', 570, ''], [5, 'u', 165, '']]
// Invented sample shared bills so the Shared costs section has something to show.
const decShared = [[2, 'u', 1200, 'electricity', 'November bill'], [4, 'r', 600, 'internet', 'Wi-Fi']]

const day = (m, d) => `2026-${m}-${String(d).padStart(2, '0')}`

const asif = await signIn('Asif', 'asif@example.com')
const babu = await signIn('Babu', 'babu@example.com')
const chayan = await signIn('Chayan', 'chayan@example.com')

const { data: existing } = await asif.from('messes').select('id, invite_code').eq('name', 'Sunrise Flat')
if (existing?.length) {
  console.log('Demo mess "Sunrise Flat" already exists. Run `pnpm db:reset` first for a clean seed.')
  process.exit(0)
}

const { data: messId, error } = await asif.rpc('create_mess', {
  p_name: 'Sunrise Flat',
  p_my_name: 'Asif',
  p_other_members: ['Babu', 'Chayan'],
})
if (error) throw error
const { data: mess } = await asif.from('messes').select('invite_code').eq('id', messId).single()
const { data: members } = await asif.from('mess_members').select('id, display_name').eq('mess_id', messId)
const idOf = (name) => members.find((m) => m.display_name === name).id
const ids = { u: idOf('Asif'), r: idOf('Babu'), a: idOf('Chayan') }

// This mess has existed since before October; record that so October's bills split correctly.
check(await asif.from('mess_members').update({ joined_on: '2026-10-01' }).eq('mess_id', messId), 'Joined dates')
check(
  await asif.from('messes').update({ address: 'House 1, Road 2, Example Area, Dhaka' }).eq('id', messId),
  'Mess address',
)
check(await babu.rpc('join_mess', { p_code: mess.invite_code, p_member_id: ids.r }), 'Babu joins')
check(await chayan.rpc('join_mess', { p_code: mess.invite_code, p_member_id: ids.a }), 'Chayan joins')

const mealRows = (month, rows) =>
  rows.flatMap((counts, i) =>
    [ids.u, ids.r, ids.a].map((member_id, j) => ({
      mess_id: messId,
      member_id,
      meal_date: day(month, i + 1),
      meals: counts[j],
    })),
  )
check(await asif.from('meal_entries').insert(mealRows('10', octMeals)), 'October meals')
check(await babu.from('meal_entries').insert(mealRows('12', decMeals)), 'December meals')

const by = { u: asif, r: babu, a: chayan }
for (const [d, who, amount, description] of octBazar) {
  check(
    await by[who].from('transactions').insert({
      mess_id: messId, kind: 'bazar', member_id: ids[who], amount: taka(amount), txn_date: day('10', d),
      description: description || null,
    }),
    'October bazar',
  )
}
for (const [d, who, amount, description] of decBazar) {
  check(
    await by[who].from('transactions').insert({
      mess_id: messId, kind: 'bazar', member_id: ids[who], amount: taka(amount), txn_date: day('12', d),
      description: description || null,
    }),
    'December bazar',
  )
}
for (const [d, who, amount, category, description] of decShared) {
  check(
    await by[who].from('transactions').insert({
      mess_id: messId, kind: 'shared', category, member_id: ids[who], amount: taka(amount), txn_date: day('12', d),
      description,
    }),
    'December shared',
  )
}

console.log(`Seeded mess "Sunrise Flat" (invite code ${mess.invite_code}).`)
console.log('Sign in as asif@example.com / babu@example.com / chayan@example.com, password demo1234.')
console.log('October 2026 report should match the reference month: costs 2053 / 2156 / 2772, NET +292 / -306 / +13.')
