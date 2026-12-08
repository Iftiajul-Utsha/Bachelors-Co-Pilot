-- BachelorCopilot initial schema (brief §13, §14, §17).
-- Money is bigint poisha (৳1 = 100). Financial rows are never deleted: they are voided.
-- Every mess-owned row carries mess_id; composite FKs stop cross-mess references.

create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now()
);

-- Display name only; never used for authorization.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Messes and members
-- ---------------------------------------------------------------------------
create function private.new_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 8));
$$;

create table public.messes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  invite_code text not null unique default private.new_invite_code(),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.mess_members (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null check (char_length(display_name) between 1 and 60),
  role text not null default 'member' check (role in ('owner', 'member')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (mess_id, user_id),
  unique (mess_id, id)
);
create index mess_members_user_id_idx on public.mess_members (user_id);

-- Membership helpers for RLS. Private schema (not exposed by the Data API); they check auth.uid().
create function private.is_mess_member(p_mess_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.mess_members
    where mess_id = p_mess_id and user_id = (select auth.uid()) and is_active
  );
$$;

create function private.is_mess_owner(p_mess_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.mess_members
    where mess_id = p_mess_id and user_id = (select auth.uid()) and is_active and role = 'owner'
  );
$$;

revoke execute on function private.is_mess_member(uuid) from public, anon;
revoke execute on function private.is_mess_owner(uuid) from public, anon;
grant execute on function private.is_mess_member(uuid) to authenticated;
grant execute on function private.is_mess_owner(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Meals: one whole-number count per member per day (guests on the host's count)
-- ---------------------------------------------------------------------------
create table public.meal_entries (
  id bigint generated always as identity primary key,
  mess_id uuid not null references public.messes (id) on delete cascade,
  member_id uuid not null,
  meal_date date not null,
  meals smallint not null check (meals between 0 and 20),
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now(),
  foreign key (mess_id, member_id) references public.mess_members (mess_id, id),
  unique (mess_id, member_id, meal_date)
);
create index meal_entries_mess_date_idx on public.meal_entries (mess_id, meal_date);
create index meal_entries_member_idx on public.meal_entries (member_id);

-- ---------------------------------------------------------------------------
-- Money: bazar, cash deposits, withdrawals, shared costs
-- ---------------------------------------------------------------------------
create type public.transaction_kind as enum ('bazar', 'deposit', 'withdrawal', 'shared');

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes (id) on delete cascade,
  kind public.transaction_kind not null,
  member_id uuid not null,
  amount bigint not null check (amount > 0 and amount <= 100000000),
  txn_date date not null,
  category text check (
    category in ('electricity', 'gas', 'water', 'internet', 'cleaning', 'cook', 'maintenance', 'rent', 'other')
  ),
  description text check (char_length(description) <= 200),
  client_id uuid unique,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references auth.users (id),
  void_reason text check (char_length(void_reason) <= 200),
  foreign key (mess_id, member_id) references public.mess_members (mess_id, id),
  check ((kind = 'shared') = (category is not null))
);
create index transactions_mess_date_idx on public.transactions (mess_id, txn_date);
create index transactions_member_idx on public.transactions (member_id);

-- ---------------------------------------------------------------------------
-- Actor stamping and edit rules (the client cannot choose who the actor is)
-- ---------------------------------------------------------------------------
create function private.stamp_meal_entry()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_by := (select auth.uid());
  new.updated_at := now();
  return new;
end;
$$;

create trigger meal_entries_stamp
  before insert or update on public.meal_entries
  for each row execute function private.stamp_meal_entry();

create function private.guard_transaction()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
    new.created_at := now();
    new.voided_at := null;
    new.voided_by := null;
    new.void_reason := null;
    return new;
  end if;
  -- UPDATE: the only allowed change is voiding, once.
  if old.voided_at is not null then
    raise exception 'This entry is already voided';
  end if;
  if new.voided_at is null then
    raise exception 'Financial entries cannot be edited; void it and add a corrected entry';
  end if;
  new.voided_at := now();
  new.voided_by := (select auth.uid());
  return new;
end;
$$;

create trigger transactions_guard
  before insert or update on public.transactions
  for each row execute function private.guard_transaction();

-- ---------------------------------------------------------------------------
-- Audit log (brief §17): actor, mess, action, target, time, before/after
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  mess_id uuid not null references public.messes (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  table_name text not null,
  record_id text not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_mess_created_idx on public.audit_log (mess_id, created_at desc);

create function private.write_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_action text := lower(tg_op);
begin
  -- Read through jsonb: a direct new.voided_at reference fails on tables without that column.
  if tg_table_name = 'transactions' and tg_op = 'UPDATE' and (v_row ->> 'voided_at') is not null then
    v_action := 'void';
  end if;
  insert into public.audit_log (mess_id, actor_id, action, table_name, record_id, old_data, new_data)
  values (
    case when tg_table_name = 'messes' then (v_row ->> 'id')::uuid else (v_row ->> 'mess_id')::uuid end,
    (select auth.uid()),
    v_action,
    tg_table_name,
    v_row ->> 'id',
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

create trigger messes_audit after insert or update on public.messes
  for each row execute function private.write_audit();
create trigger mess_members_audit after insert or update on public.mess_members
  for each row execute function private.write_audit();
create trigger meal_entries_audit after insert or update or delete on public.meal_entries
  for each row execute function private.write_audit();
create trigger transactions_audit after insert or update on public.transactions
  for each row execute function private.write_audit();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.messes enable row level security;
alter table public.mess_members enable row level security;
alter table public.meal_entries enable row level security;
alter table public.transactions enable row level security;
alter table public.audit_log enable row level security;

-- Column-level grants: clients may write only these columns. Nothing is granted to anon.
revoke all on public.profiles, public.messes, public.mess_members, public.meal_entries,
  public.transactions, public.audit_log from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

grant select on public.messes to authenticated;
grant update (name) on public.messes to authenticated;

grant select on public.mess_members to authenticated;
grant insert (mess_id, display_name) on public.mess_members to authenticated;
grant update (display_name, is_active) on public.mess_members to authenticated;

grant select on public.meal_entries to authenticated;
grant insert (mess_id, member_id, meal_date, meals) on public.meal_entries to authenticated;
-- Upsert (save a whole day) writes the conflict-key columns too; RLS + the composite FK keep the
-- row inside a mess the user belongs to.
grant update (mess_id, member_id, meal_date, meals) on public.meal_entries to authenticated;

grant select on public.transactions to authenticated;
grant insert (mess_id, kind, member_id, amount, txn_date, category, description, client_id)
  on public.transactions to authenticated;
grant update (voided_at, void_reason) on public.transactions to authenticated;

grant select on public.audit_log to authenticated;

-- profiles: yourself, and people who share a mess with you
create policy "profiles: read own and mess-mates" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.mess_members theirs
      where theirs.user_id = profiles.id and (select private.is_mess_member(theirs.mess_id))
    )
  );
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- messes
create policy "messes: members read" on public.messes
  for select to authenticated
  using ((select private.is_mess_member(id)));
create policy "messes: owner renames" on public.messes
  for update to authenticated
  using ((select private.is_mess_owner(id)))
  with check ((select private.is_mess_owner(id)));

-- mess_members
create policy "members: members read" on public.mess_members
  for select to authenticated
  using ((select private.is_mess_member(mess_id)));
create policy "members: owner adds" on public.mess_members
  for insert to authenticated
  with check ((select private.is_mess_owner(mess_id)));
create policy "members: owner edits" on public.mess_members
  for update to authenticated
  using ((select private.is_mess_owner(mess_id)))
  with check ((select private.is_mess_owner(mess_id)));

-- meal_entries: any active member records meals for the mess (shared sheet, like the spreadsheet it replaces)
create policy "meals: members read" on public.meal_entries
  for select to authenticated
  using ((select private.is_mess_member(mess_id)));
create policy "meals: members add" on public.meal_entries
  for insert to authenticated
  with check ((select private.is_mess_member(mess_id)));
create policy "meals: members edit" on public.meal_entries
  for update to authenticated
  using ((select private.is_mess_member(mess_id)))
  with check ((select private.is_mess_member(mess_id)));

-- transactions
create policy "transactions: members read" on public.transactions
  for select to authenticated
  using ((select private.is_mess_member(mess_id)));
create policy "transactions: members add" on public.transactions
  for insert to authenticated
  with check ((select private.is_mess_member(mess_id)));
create policy "transactions: members void" on public.transactions
  for update to authenticated
  using ((select private.is_mess_member(mess_id)))
  with check ((select private.is_mess_member(mess_id)));

-- audit_log: read-only for members; rows are written only by the audit trigger
create policy "audit: members read" on public.audit_log
  for select to authenticated
  using ((select private.is_mess_member(mess_id)));

-- ---------------------------------------------------------------------------
-- RPCs (the only security definer functions in public; each checks auth.uid())
-- ---------------------------------------------------------------------------

-- Create a mess with its owner and the other members' names in one transaction.
create function public.create_mess(p_name text, p_my_name text, p_other_members text[] default '{}')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_mess_id uuid;
  v_name text;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  insert into public.messes (name, created_by) values (trim(p_name), v_uid) returning id into v_mess_id;
  insert into public.mess_members (mess_id, user_id, display_name, role)
  values (v_mess_id, v_uid, trim(p_my_name), 'owner');
  foreach v_name in array coalesce(p_other_members, '{}') loop
    if nullif(trim(v_name), '') is not null then
      insert into public.mess_members (mess_id, display_name) values (v_mess_id, trim(v_name));
    end if;
  end loop;
  return v_mess_id;
end;
$$;

-- Look up a mess by invite code: its name and the member slots not yet linked to an account.
create function public.preview_invite(p_code text)
returns table (mess_id uuid, mess_name text, member_id uuid, member_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in';
  end if;
  return query
    select m.id, m.name, mm.id, mm.display_name
    from public.messes m
    left join public.mess_members mm
      on mm.mess_id = m.id and mm.user_id is null and mm.is_active
    where m.invite_code = upper(trim(p_code));
end;
$$;

-- Join a mess by invite code, either claiming an existing name slot or as a new member.
create function public.join_mess(p_code text, p_member_id uuid default null, p_display_name text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_mess_id uuid;
  v_claimed int;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  select id into v_mess_id from public.messes where invite_code = upper(trim(p_code));
  if v_mess_id is null then
    raise exception 'Invite code not found';
  end if;
  if exists (select 1 from public.mess_members where mess_id = v_mess_id and user_id = v_uid) then
    return v_mess_id;
  end if;
  if p_member_id is not null then
    update public.mess_members set user_id = v_uid
    where id = p_member_id and mess_id = v_mess_id and user_id is null and is_active;
    get diagnostics v_claimed = row_count;
    if v_claimed = 0 then
      raise exception 'That name is already taken';
    end if;
  else
    if nullif(trim(p_display_name), '') is null then
      raise exception 'Enter your name';
    end if;
    insert into public.mess_members (mess_id, user_id, display_name)
    values (v_mess_id, v_uid, trim(p_display_name));
  end if;
  return v_mess_id;
end;
$$;

-- Owner can issue a new invite code (e.g. if the old one was shared too widely).
create function public.regenerate_invite_code(p_mess_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if not private.is_mess_owner(p_mess_id) then
    raise exception 'Only the mess owner can do this';
  end if;
  update public.messes set invite_code = private.new_invite_code()
  where id = p_mess_id returning invite_code into v_code;
  return v_code;
end;
$$;

revoke execute on function public.create_mess(text, text, text[]) from public, anon;
revoke execute on function public.preview_invite(text) from public, anon;
revoke execute on function public.join_mess(text, uuid, text) from public, anon;
revoke execute on function public.regenerate_invite_code(uuid) from public, anon;
grant execute on function public.create_mess(text, text, text[]) to authenticated;
grant execute on function public.preview_invite(text) to authenticated;
grant execute on function public.join_mess(text, uuid, text) to authenticated;
grant execute on function public.regenerate_invite_code(uuid) to authenticated;
