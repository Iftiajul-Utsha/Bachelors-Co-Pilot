// Cross-mess isolation check against the LOCAL stack (brief §17, §21 security tests).
// Needs the demo seed (pnpm db:seed-demo). Usage: pnpm db:check-isolation
import { createClient } from '@supabase/supabase-js'
import { requireLocalEnv } from './env.mjs'

const env = requireLocalEnv()
const client = () =>
  createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } })

async function as(email, name) {
  const c = client()
  const r = await c.auth.signInWithPassword({ email, password: 'demo1234' })
  if (r.error) {
    const s = await c.auth.signUp({ email, password: 'demo1234', options: { data: { display_name: name } } })
    if (s.error) throw s.error
  }
  return c
}

let failures = 0
function expect(label, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`)
  if (!ok) failures++
}

const asif = await as('asif@example.com', 'Asif')
const { data: home } = await asif.from('messes').select('id, invite_code').eq('name', 'Sunrise Flat').single()
const { data: homeMembers } = await asif.from('mess_members').select('id').eq('mess_id', home.id)

// 1. Signed-out visitor sees nothing.
const anon = client()
for (const table of ['messes', 'mess_members', 'meal_entries', 'transactions', 'audit_log']) {
  const { data, error } = await anon.from(table).select('*').limit(1)
  expect(`anonymous cannot read ${table}`, Boolean(error) || data.length === 0, error?.message)
}

// 2. A signed-in stranger (not in any mess) sees nothing of Sunrise Flat.
const stranger = await as('stranger@example.com', 'Stranger')
for (const table of ['meal_entries', 'transactions', 'audit_log']) {
  const { data } = await stranger.from(table).select('*').eq('mess_id', home.id)
  expect(`stranger cannot read Sunrise Flat ${table}`, (data ?? []).length === 0)
}

// 3. A member of ANOTHER mess cannot read or write Sunrise Flat.
const other = await as('othermess@example.com', 'Other')
let { data: otherMessId } = await other.rpc('create_mess', { p_name: 'Mess B', p_my_name: 'Other', p_other_members: [] })
if (!otherMessId) ({ data: { id: otherMessId } } = await other.from('messes').select('id').eq('name', 'Mess B').single())
const { data: readMeals } = await other.from('meal_entries').select('*').eq('mess_id', home.id)
expect('Mess B member cannot read Sunrise Flat meals', (readMeals ?? []).length === 0)

const insertMeal = await other.from('meal_entries').insert({
  mess_id: home.id, member_id: homeMembers[0].id, meal_date: '2026-12-01', meals: 9,
})
expect('Mess B member cannot add meals to Sunrise Flat', Boolean(insertMeal.error), insertMeal.error?.code)

const insertTxn = await other.from('transactions').insert({
  mess_id: home.id, kind: 'bazar', member_id: homeMembers[0].id, amount: 100, txn_date: '2026-12-01',
})
expect('Mess B member cannot add money to Sunrise Flat', Boolean(insertTxn.error), insertTxn.error?.code)

// Cross-mess reference: put an Sunrise Flat member into Mess B's own records.
const crossRef = await other.from('transactions').insert({
  mess_id: otherMessId, kind: 'bazar', member_id: homeMembers[0].id, amount: 100, txn_date: '2026-12-01',
})
expect('cannot point a Mess B entry at an Sunrise Flat member', Boolean(crossRef.error), crossRef.error?.code)

// 4. Financial rows cannot be edited or deleted, only voided once.
const { data: aTxn } = await asif.from('transactions').select('id').eq('mess_id', home.id).limit(1).single()
const edit = await asif.from('transactions').update({ amount: 1 }).eq('id', aTxn.id)
expect('amount cannot be edited after saving', Boolean(edit.error), edit.error?.code)
const del = await asif.from('transactions').delete().eq('id', aTxn.id).select()
expect('transactions cannot be deleted', Boolean(del.error) || (del.data ?? []).length === 0, del.error?.code)

// 5. Members cannot promote themselves to owner.
const babu = await as('babu@example.com', 'Babu')
const promote = await babu.from('mess_members').update({ role: 'owner' }).eq('mess_id', home.id)
expect('a member cannot change roles', Boolean(promote.error), promote.error?.code)

// 6. One person can create only one mess.
const second = await asif.rpc('create_mess', { p_name: 'Second mess', p_my_name: 'Asif', p_other_members: [] })
expect('an owner cannot create a second mess', Boolean(second.error), second.error?.message?.slice(0, 50))
const { data: owned } = await asif.rpc('my_owned_mess')
expect('my_owned_mess returns the one mess', owned === home.id)

// 7. Avatars: stored from sign-up traits, changeable only by their owner, junk rejected.
{
  const mail = `avatar.${Date.now()}@example.com`
  const c = client()
  const su = await c.auth.signUp({
    email: mail,
    password: 'demo1234',
    options: { data: { display_name: 'Avatar Test', avatar: { skin: 'dark', hair: 'long', build: 'chubby', glasses: true } } },
  })
  if (su.error) throw su.error
  const { data: prof } = await c.from('profiles').select('avatar').eq('id', su.data.user.id).single()
  expect('sign-up traits are stored on the profile', prof?.avatar?.skin === 'dark' && prof?.avatar?.glasses === true)

  const junk = await c.rpc('set_my_avatar', { p_avatar: 'long hair' })
  expect('a non-object avatar is rejected', Boolean(junk.error), junk.error?.message?.slice(0, 40))
  const big = await c.rpc('set_my_avatar', { p_avatar: { skin: 'x'.repeat(400) } })
  expect('an oversized avatar is rejected', Boolean(big.error), big.error?.message?.slice(0, 40))
  const ok = await c.rpc('set_my_avatar', { p_avatar: { skin: 'tan', hair: 'curly', build: 'slim', glasses: false } })
  const { data: prof2 } = await c.from('profiles').select('avatar').eq('id', su.data.user.id).single()
  expect('a valid avatar can be set', !ok.error && prof2?.avatar?.hair === 'curly')

  const hijack = await stranger.from('mess_members').update({ avatar: { skin: 'fair' } }).eq('mess_id', home.id).select()
  expect('a stranger cannot restyle Sunrise Flat members', Boolean(hijack.error) || (hijack.data ?? []).length === 0, hijack.error?.code)
  const hijack2 = await babu.from('mess_members').update({ avatar: { skin: 'fair' } }).eq('mess_id', home.id).select()
  expect('a plain member cannot restyle others directly (only the owner or set_my_avatar can)', Boolean(hijack2.error) || (hijack2.data ?? []).length === 0, hijack2.error?.code)
}

// 8. The October reference totals, read back through the API.
const { data: oct } = await asif
  .from('meal_entries').select('meals').eq('mess_id', home.id).gte('meal_date', '2026-10-01').lte('meal_date', '2026-10-31')
const { data: octBazar } = await asif
  .from('transactions').select('amount').eq('mess_id', home.id).eq('kind', 'bazar')
  .gte('txn_date', '2026-10-01').lte('txn_date', '2026-10-31')
const meals = oct.reduce((s, r) => s + r.meals, 0)
const bazar = octBazar.reduce((s, r) => s + r.amount, 0) / 100
expect('October total meals = 136', meals === 136, String(meals))
expect('October total bazar = 6980', bazar === 6980, String(bazar))

console.log(failures === 0 ? '\nAll isolation checks passed.' : `\n${failures} check(s) FAILED.`)
process.exit(failures === 0 ? 0 : 1)
