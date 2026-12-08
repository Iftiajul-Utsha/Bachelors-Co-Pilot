import { CopyIcon, HistoryIcon, LogInIcon, LogOutIcon, PencilIcon, RefreshCwIcon, UserPlusIcon, UsersIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { PageHeader } from '@/components/app-shell'
import { Avatar, AvatarPicker } from '@/components/avatar'
import { MessName } from '@/components/brand'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import {
  useAddMember,
  useMembers,
  useRegenerateInvite,
  useRenameMess,
  useSetMyAvatar,
  useUpdateMember,
  type Member,
} from '@/data/queries'
import { formatDay } from '@/lib/dates'
import { notify } from '@/lib/notify'
import { supabase } from '@/lib/supabase'
import { resolveAvatar, type AvatarTraits } from '@/lib/avatar'
import { rise } from '@/lib/ui'
import { useAuth } from '@/providers/auth'
import { useCurrentMess } from '@/providers/mess'

type Editing = Member | 'new' | 'mess' | 'invite' | 'look' | null

export function SettingsPage() {
  const { mess, member: me } = useCurrentMess()
  const { session } = useAuth()
  const navigate = useNavigate()
  const isOwner = me.role === 'owner'
  const members = useMembers(mess.id)
  const [editing, setEditing] = useState<Editing>(null)
  const list = members.data ?? []
  const activeCount = list.filter((m) => m.is_active).length
  const joinedCount = list.filter((m) => m.is_active && m.user_id).length

  return (
    <>
      <PageHeader title="Settings" subtitle="Your mess, its people and your account" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        <Card {...rise(1)} className="lg:col-span-12">
          <CardContent className="flex flex-wrap items-end justify-between gap-5 py-2">
            <div className="flex min-w-0 flex-col gap-2">
              <h2>
                <MessName name={mess.name} address={mess.address} size="lg" />
              </h2>
              <p className="subtext text-muted-foreground">
                {activeCount} members, {joinedCount} signed in
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" className="rounded-full" onClick={() => setEditing('invite')}>
                <UserPlusIcon data-icon="inline-start" />
                Invite flatmates
              </Button>
              {isOwner && (
                <Button size="sm" variant="outline" className="rounded-full" onClick={() => setEditing('mess')}>
                  <PencilIcon data-icon="inline-start" />
                  Edit
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card {...rise(2)} className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Members</CardTitle>
            <CardDescription>Shared bills are split equally among active members.</CardDescription>
            {isOwner && (
              <CardAction>
                <Button variant="outline" size="sm" className="rounded-full" onClick={() => setEditing('new')}>
                  <UsersIcon data-icon="inline-start" />
                  Add member
                </Button>
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="px-0">
            <table className="w-full text-[0.8125rem]">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th scope="col" className="pb-2 pl-5 font-medium">Name</th>
                  <th scope="col" className="pb-2 font-medium">Status</th>
                  <th scope="col" className="pr-5 pb-2">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((m) => (
                  <tr key={m.id} className="border-t border-hairline">
                    <th scope="row" className="py-2.5 pl-5 text-left font-semibold">
                      <span className="flex items-center gap-2.5">
                        <Avatar traits={m.avatar} name={m.display_name} size={30} />
                        <span className="truncate">{m.display_name}</span>
                        {m.id === me.id && <span className="font-normal text-muted-foreground">(you)</span>}
                      </span>
                    </th>
                    <td className="py-2.5 text-muted-foreground">
                      {!m.is_active ? <Badge variant="outline">Left</Badge> : m.role === 'owner' ? 'Owner' : m.user_id ? 'Joined' : 'Not joined yet'}
                    </td>
                    <td className="py-2.5 pr-5 text-right">
                      {isOwner && (
                        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${m.display_name}`} onClick={() => setEditing(m)}>
                          <PencilIcon />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4 lg:col-span-5 lg:gap-5">
          <Card {...rise(3)}>
            <CardHeader>
              <CardTitle className="text-lg font-bold">Your account</CardTitle>
              <CardDescription>
                {me.display_name}, {isOwner ? 'owner' : 'member'}. Signed in as {session?.user.email}.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => setEditing('look')}>
                <Avatar traits={me.avatar} name={me.display_name} size={18} />
                Change my look
              </Button>
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => navigate('/welcome?mode=join')}>
                <LogInIcon data-icon="inline-start" />
                Join another mess
              </Button>
              <Link to="/activity" viewTransition className={buttonVariants({ variant: 'outline', size: 'sm', className: 'rounded-full' })}>
                <HistoryIcon data-icon="inline-start" />
                Activity log
              </Link>
              <Button variant="ghost" size="sm" className="rounded-full" onClick={() => void supabase.auth.signOut()}>
                <LogOutIcon data-icon="inline-start" />
                Sign out
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className={editing === 'invite' || editing === 'mess' ? 'sm:max-w-md' : 'max-h-[92svh] overflow-y-auto sm:max-w-xl'}>
          {editing === 'invite' ? (
            <InviteDialog code={mess.invite_code} messId={mess.id} messName={mess.name} isOwner={isOwner} onDone={() => setEditing(null)} />
          ) : editing === 'mess' ? (
            <RenameMessForm id={mess.id} name={mess.name} address={mess.address ?? ''} onDone={() => setEditing(null)} />
          ) : editing === 'new' ? (
            <AddMemberForm messId={mess.id} onDone={() => setEditing(null)} />
          ) : editing === 'look' ? (
            <LookForm member={me} onDone={() => setEditing(null)} />
          ) : editing ? (
            <EditMemberForm member={editing} isMe={editing.id === me.id} onDone={() => setEditing(null)} />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}

function InviteDialog({ code, messId, messName, isOwner, onDone }: { code: string; messId: string; messName: string; isOwner: boolean; onDone: () => void }) {
  const regenerate = useRegenerateInvite()
  const link = `${window.location.origin}/welcome?mode=join&code=${code}`

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text)
      notify.saved(`${what} copied`)
    } catch {
      notify.error(new Error('Could not copy. Select the text and copy it manually.'))
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Invite flatmates to {messName}</DialogTitle>
        <DialogDescription>They create an account, enter this code and pick their name.</DialogDescription>
      </DialogHeader>
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-on-ink">
        <span className="num text-[1.6rem] font-bold tracking-[0.18em]">{code}</span>
        <Button variant="ghost" size="icon-sm" className="text-on-ink hover:bg-white/10 hover:text-on-ink" aria-label="Copy invite code" onClick={() => copy(code, 'Code')}>
          <CopyIcon />
        </Button>
      </div>
      <DialogFooter>
        {isOwner && (
          <Button
            variant="ghost"
            disabled={regenerate.isPending}
            onClick={async () => {
              try {
                await regenerate.mutateAsync(messId)
                notify.saved('New invite code made', 'The old code no longer works.')
              } catch (err) {
                notify.error(err)
              }
            }}
          >
            <RefreshCwIcon data-icon="inline-start" />
            New code
          </Button>
        )}
        <Button onClick={() => { void copy(link, 'Invite link'); onDone() }}>
          <CopyIcon data-icon="inline-start" />
          Copy invite link
        </Button>
      </DialogFooter>
    </div>
  )
}

function AddMemberForm({ messId, onDone }: { messId: string; onDone: () => void }) {
  const add = useAddMember(messId)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState<AvatarTraits>(() => resolveAvatar(null, ''))
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    try {
      await add.mutateAsync({ name, avatar })
      notify.saved(`${name.trim()} added`)
      onDone()
    } catch (err) {
      notify.error(err)
    }
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Add member</DialogTitle>
        <DialogDescription>They can join later with the invite code and pick this name.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="member-name">Name</FieldLabel>
          <Input id="member-name" name="name" required maxLength={60} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <AvatarPicker value={avatar} onChange={setAvatar} name={name || 'New member'} />
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={add.isPending}>
          {add.isPending && <Spinner data-icon="inline-start" />}
          Add member
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Change my own look (works for any signed-in member, not just the owner). */
function LookForm({ member, onDone }: { member: Member; onDone: () => void }) {
  const setLook = useSetMyAvatar()
  const [avatar, setAvatar] = useState<AvatarTraits>(() => resolveAvatar(member.avatar, member.display_name))
  async function onSave() {
    try {
      await setLook.mutateAsync(avatar)
      notify.saved('Look updated')
      onDone()
    } catch (err) {
      notify.error(err)
    }
  }
  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Change my look</DialogTitle>
        <DialogDescription>Shows next to your name everywhere.</DialogDescription>
      </DialogHeader>
      <AvatarPicker value={avatar} onChange={setAvatar} name={member.display_name} />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button onClick={onSave} disabled={setLook.isPending}>
          {setLook.isPending && <Spinner data-icon="inline-start" />}
          Save look
        </Button>
      </DialogFooter>
    </div>
  )
}

function EditMemberForm({ member, isMe, onDone }: { member: Member; isMe: boolean; onDone: () => void }) {
  const update = useUpdateMember()
  const [avatar, setAvatar] = useState<AvatarTraits>(() => resolveAvatar(member.avatar, member.display_name))
  async function run(input: { displayName?: string; isActive?: boolean; joinedOn?: string; avatar?: AvatarTraits }, message: string) {
    try {
      await update.mutateAsync({ id: member.id, ...input })
      notify.saved(message)
      onDone()
    } catch (err) {
      notify.error(err)
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        void run({ displayName: String(form.get('name')), joinedOn: String(form.get('joined')), avatar }, 'Member updated')
      }}
      className="flex flex-col gap-5"
    >
      <DialogHeader>
        <DialogTitle>Edit {member.display_name}</DialogTitle>
        <DialogDescription>Bills are split among everyone who lived here that month, from the day they joined.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="edit-name">Name</FieldLabel>
          <Input id="edit-name" name="name" defaultValue={member.display_name} required maxLength={60} />
        </Field>
        <Field>
          <FieldLabel htmlFor="edit-joined">Joined the mess on</FieldLabel>
          <Input id="edit-joined" name="joined" type="date" defaultValue={member.joined_on} max={member.left_on ?? undefined} required />
          {member.left_on && <FieldDescription>Left on {formatDay(member.left_on)}</FieldDescription>}
        </Field>
        <AvatarPicker value={avatar} onChange={setAvatar} name={member.display_name} />
      </FieldGroup>
      <DialogFooter>
        {!isMe &&
          (member.is_active ? (
            <Button type="button" variant="destructive" onClick={() => void run({ isActive: false }, `${member.display_name} marked as left`)}>
              Mark as left
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={() => void run({ isActive: true }, `${member.display_name} is back`)}>
              Mark as active
            </Button>
          ))}
        <Button type="submit" disabled={update.isPending}>
          {update.isPending && <Spinner data-icon="inline-start" />}
          Save
        </Button>
      </DialogFooter>
    </form>
  )
}

function RenameMessForm({ id, name, address, onDone }: { id: string; name: string; address: string; onDone: () => void }) {
  const rename = useRenameMess()
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    try {
      await rename.mutateAsync({ id, name: String(form.get('name')), address: String(form.get('address')) })
      notify.saved('Mess updated')
      onDone()
    } catch (err) {
      notify.error(err)
    }
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Edit mess</DialogTitle>
        <DialogDescription>Everyone in the mess sees these.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="mess-rename">Mess name</FieldLabel>
          <Input id="mess-rename" name="name" defaultValue={name} required maxLength={80} autoFocus />
        </Field>
        <Field>
          <FieldLabel htmlFor="mess-address">Address</FieldLabel>
          <Input id="mess-address" name="address" defaultValue={address} maxLength={160} placeholder="House, road, area" />
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={rename.isPending}>
          {rename.isPending && <Spinner data-icon="inline-start" />}
          Save
        </Button>
      </DialogFooter>
    </form>
  )
}