import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AvatarTraits } from '@/lib/avatar'
import type { Database } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'

type Tables = Database['public']['Tables']
export type Mess = Tables['messes']['Row']
export type Member = Tables['mess_members']['Row']
export type MealEntry = Tables['meal_entries']['Row']
export type Transaction = Tables['transactions']['Row']
export type AuditRow = Tables['audit_log']['Row']
export type TransactionKind = Database['public']['Enums']['transaction_kind']

export const SHARED_CATEGORIES = [
  { value: 'electricity', label: 'Electricity' },
  { value: 'gas', label: 'Gas' },
  { value: 'water', label: 'Water' },
  { value: 'internet', label: 'Internet / Wi-Fi' },
  { value: 'cook', label: 'Cook / Bua' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'rent', label: 'Rent' },
  { value: 'other', label: 'Other' },
] as const

export const categoryLabel = (value: string | null) =>
  SHARED_CATEGORIES.find((c) => c.value === value)?.label ?? 'Shared cost'

function unwrap<T>({ data, error }: { data: T | null; error: unknown }): T {
  if (error) throw error
  return data as T
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export interface MyMess {
  member: Member
  mess: Mess
}

export function useMyMesses(userId: string | undefined) {
  return useQuery({
    queryKey: ['my-messes', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<MyMess[]> => {
      const members = unwrap(
        await supabase.from('mess_members').select('*').eq('user_id', userId!).eq('is_active', true),
      )
      if (members.length === 0) return []
      const messes = unwrap(
        await supabase
          .from('messes')
          .select('*')
          .in(
            'id',
            members.map((m) => m.mess_id),
          ),
      )
      return members
        .map((member) => ({ member, mess: messes.find((m) => m.id === member.mess_id)! }))
        .filter((x) => x.mess)
        .sort((a, b) => a.mess.created_at.localeCompare(b.mess.created_at))
    },
  })
}

/** The mess this user created, if any (one per person). */
export function useOwnedMessId(userId: string | undefined) {
  return useQuery({
    queryKey: ['owned-mess', userId],
    enabled: Boolean(userId),
    queryFn: async () => unwrap(await supabase.rpc('my_owned_mess')) as string | null,
  })
}

export function useMembers(messId: string) {
  return useQuery({
    queryKey: ['members', messId],
    queryFn: async () =>
      unwrap(
        await supabase
          .from('mess_members')
          .select('*')
          .eq('mess_id', messId)
          .order('created_at', { ascending: true }),
      ),
  })
}

export function useMealEntries(messId: string, from: string, to: string) {
  return useQuery({
    queryKey: ['meals', messId, from, to],
    queryFn: async () =>
      unwrap(
        await supabase
          .from('meal_entries')
          .select('*')
          .eq('mess_id', messId)
          .gte('meal_date', from)
          .lte('meal_date', to),
      ),
  })
}

export function useTransactions(messId: string, from: string, to: string) {
  return useQuery({
    queryKey: ['transactions', messId, from, to],
    queryFn: async () =>
      unwrap(
        await supabase
          .from('transactions')
          .select('*')
          .eq('mess_id', messId)
          .gte('txn_date', from)
          .lte('txn_date', to)
          .order('txn_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ),
  })
}

export function useAuditLog(messId: string) {
  return useQuery({
    queryKey: ['audit', messId],
    queryFn: async () =>
      unwrap(
        await supabase
          .from('audit_log')
          .select('*')
          .eq('mess_id', messId)
          .order('created_at', { ascending: false })
          .limit(150),
      ),
  })
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

function useInvalidate() {
  const qc = useQueryClient()
  return (...keys: string[]) => Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: [k] })))
}

export function useSaveMeals(messId: string) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: { date: string; counts: { memberId: string; meals: number }[] }) => {
      unwrap(
        await supabase.from('meal_entries').upsert(
          input.counts.map((c) => ({
            mess_id: messId,
            member_id: c.memberId,
            meal_date: input.date,
            meals: c.meals,
          })),
          { onConflict: 'mess_id,member_id,meal_date' },
        ),
      )
    },
    onSuccess: () => invalidate('meals', 'audit'),
  })
}

/**
 * Save one member's meals for one day, optimistically: every cached meal list whose date range
 * covers the day updates at once, then the server write confirms it (or rolls back on error).
 */
export function useSetMeal(messId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: ['set-meal', messId],
    mutationFn: async (input: { memberId: string; date: string; meals: number }) => {
      unwrap(
        await supabase
          .from('meal_entries')
          .upsert(
            { mess_id: messId, member_id: input.memberId, meal_date: input.date, meals: input.meals },
            { onConflict: 'mess_id,member_id,meal_date' },
          ),
      )
    },
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: ['meals', messId] })
      const snapshots = qc.getQueriesData<MealEntry[]>({ queryKey: ['meals', messId] })
      for (const [key, list] of snapshots) {
        const [, , from, to] = key as [string, string, string, string]
        if (!list || input.date < from || input.date > to) continue
        const exists = list.some((e) => e.member_id === input.memberId && e.meal_date === input.date)
        qc.setQueryData<MealEntry[]>(
          key,
          exists
            ? list.map((e) =>
                e.member_id === input.memberId && e.meal_date === input.date ? { ...e, meals: input.meals } : e,
              )
            : [
                ...list,
                {
                  id: -Date.now(),
                  mess_id: messId,
                  member_id: input.memberId,
                  meal_date: input.date,
                  meals: input.meals,
                  updated_by: null,
                  updated_at: new Date().toISOString(),
                },
              ],
        )
      }
      return { snapshots }
    },
    onError: (_err, _input, ctx) => {
      ctx?.snapshots.forEach(([key, data]) => qc.setQueryData(key, data))
    },
    onSettled: () => {
      // Only the last of several quick taps refetches, so an older response never overwrites a newer tap.
      if (qc.isMutating({ mutationKey: ['set-meal', messId] }) > 1) return
      void qc.invalidateQueries({ queryKey: ['meals', messId] })
      void qc.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

export interface NewTransaction {
  kind: TransactionKind
  memberId: string
  amount: number
  date: string
  category?: string | null
  description?: string
  /** Bazar or bill paid from the mess fund instead of the member's own money. */
  fromFund?: boolean
}

export function useAddTransaction(messId: string) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (t: NewTransaction) => {
      unwrap(
        await supabase.from('transactions').insert({
          mess_id: messId,
          kind: t.kind,
          member_id: t.memberId,
          amount: t.amount,
          txn_date: t.date,
          category: t.kind === 'shared' ? (t.category ?? 'other') : null,
          description: t.description?.trim() || null,
          paid_from_fund: (t.kind === 'bazar' || t.kind === 'shared') && Boolean(t.fromFund),
          client_id: crypto.randomUUID(),
        }),
      )
    },
    onSuccess: () => invalidate('transactions', 'audit'),
  })
}

export function useVoidTransaction() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: { id: string; reason: string }) => {
      unwrap(
        await supabase
          .from('transactions')
          .update({ voided_at: new Date().toISOString(), void_reason: input.reason.trim() || null })
          .eq('id', input.id),
      )
    },
    onSuccess: () => invalidate('transactions', 'audit'),
  })
}

export function useCreateMess() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: { name: string; myName: string; others: string[] }) =>
      unwrap(
        await supabase.rpc('create_mess', {
          p_name: input.name,
          p_my_name: input.myName,
          p_other_members: input.others,
        }),
      ),
    onSuccess: () => invalidate('my-messes', 'owned-mess'),
  })
}

export function usePreviewInvite() {
  return useMutation({
    mutationFn: async (code: string) => unwrap(await supabase.rpc('preview_invite', { p_code: code })),
  })
}

export function useJoinMess() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: { code: string; memberId?: string; displayName?: string }) => {
      const messId = unwrap(
        await supabase.rpc('join_mess', {
          p_code: input.code,
          p_member_id: input.memberId,
          p_display_name: input.displayName,
        }),
      )
      // Someone marked as left still has their old record, so the join "succeeds" but they cannot
      // read the mess. Say so instead of sending them back here in silence.
      const mine = unwrap(await supabase.from('mess_members').select('id').eq('mess_id', messId).limit(1))
      if (mine.length === 0) {
        throw new Error('You were marked as left in this mess. Ask the owner to mark you as active again.')
      }
      return messId
    },
    onSuccess: () => invalidate('my-messes', 'members'),
  })
}

export function useAddMember(messId: string) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: { name: string; avatar?: AvatarTraits }) =>
      unwrap(
        await supabase
          .from('mess_members')
          .insert({ mess_id: messId, display_name: input.name.trim(), ...(input.avatar && { avatar: { ...input.avatar } }) }),
      ),
    onSuccess: () => invalidate('members', 'audit'),
  })
}

/** Change my own look everywhere (my profile and every mess I belong to). */
export function useSetMyAvatar() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (avatar: AvatarTraits) => unwrap(await supabase.rpc('set_my_avatar', { p_avatar: { ...avatar } })),
    onSuccess: () => invalidate('members', 'my-messes'),
  })
}

export function useUpdateMember() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: { id: string; displayName?: string; isActive?: boolean; joinedOn?: string; avatar?: AvatarTraits }) =>
      unwrap(
        await supabase
          .from('mess_members')
          .update({
            ...(input.avatar !== undefined && { avatar: { ...input.avatar } }),
            ...(input.displayName !== undefined && { display_name: input.displayName.trim() }),
            ...(input.isActive !== undefined && { is_active: input.isActive }),
            ...(input.joinedOn !== undefined && { joined_on: input.joinedOn }),
          })
          .eq('id', input.id),
      ),
    onSuccess: () => invalidate('members', 'my-messes', 'audit'),
  })
}

export function useRenameMess() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: { id: string; name: string; address?: string }) =>
      unwrap(
        await supabase
          .from('messes')
          .update({ name: input.name.trim(), ...(input.address !== undefined && { address: input.address.trim() || null }) })
          .eq('id', input.id),
      ),
    onSuccess: () => invalidate('my-messes', 'audit'),
  })
}

export function useRegenerateInvite() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (messId: string) =>
      unwrap(await supabase.rpc('regenerate_invite_code', { p_mess_id: messId })),
    onSuccess: () => invalidate('my-messes'),
  })
}
