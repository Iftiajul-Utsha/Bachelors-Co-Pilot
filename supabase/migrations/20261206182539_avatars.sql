-- 7 Dec 2026: small cartoon avatars built from traits chosen at sign-up.
-- Traits live on the profile (the person) and are copied onto each mess membership.
-- Shape: {"skin":"dark","hair":"long","build":"chubby","glasses":true}; the app validates the values,
-- the database only guarantees it is a small JSON object.

alter table public.profiles
  add column avatar jsonb check (avatar is null or (jsonb_typeof(avatar) = 'object' and length(avatar::text) <= 200));

alter table public.mess_members
  add column avatar jsonb check (avatar is null or (jsonb_typeof(avatar) = 'object' and length(avatar::text) <= 200));

grant insert (avatar) on public.mess_members to authenticated;
grant update (avatar) on public.mess_members to authenticated;

-- Sign-up stores the chosen traits (user metadata) on the profile.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_avatar jsonb := new.raw_user_meta_data -> 'avatar';
begin
  if jsonb_typeof(v_avatar) is distinct from 'object' or length(v_avatar::text) > 200 then
    v_avatar := null;
  end if;
  insert into public.profiles (id, display_name, avatar)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1)),
    v_avatar
  );
  return new;
end;
$$;

-- create_mess: the owner's membership gets the owner's avatar.
create or replace function public.create_mess(p_name text, p_my_name text, p_other_members text[] default '{}')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_mess_id uuid;
  v_name text;
  v_avatar jsonb;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if exists (select 1 from public.messes where created_by = v_uid) then
    raise exception 'You already created a mess. Each person can create one mess.';
  end if;
  select avatar into v_avatar from public.profiles where id = v_uid;
  insert into public.messes (name, created_by) values (trim(p_name), v_uid) returning id into v_mess_id;
  insert into public.mess_members (mess_id, user_id, display_name, role, avatar)
  values (v_mess_id, v_uid, trim(p_my_name), 'owner', v_avatar);
  foreach v_name in array coalesce(p_other_members, '{}') loop
    if nullif(trim(v_name), '') is not null then
      insert into public.mess_members (mess_id, display_name) values (v_mess_id, trim(v_name));
    end if;
  end loop;
  return v_mess_id;
end;
$$;

-- join_mess: whoever joins brings their own avatar (a slot the owner already styled keeps its look).
create or replace function public.join_mess(p_code text, p_member_id uuid default null, p_display_name text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_mess_id uuid;
  v_claimed int;
  v_avatar jsonb;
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
  select avatar into v_avatar from public.profiles where id = v_uid;
  if p_member_id is not null then
    update public.mess_members set user_id = v_uid, avatar = coalesce(avatar, v_avatar)
    where id = p_member_id and mess_id = v_mess_id and user_id is null and is_active;
    get diagnostics v_claimed = row_count;
    if v_claimed = 0 then
      raise exception 'That name is already taken';
    end if;
  else
    if nullif(trim(p_display_name), '') is null then
      raise exception 'Enter your name';
    end if;
    insert into public.mess_members (mess_id, user_id, display_name, avatar)
    values (v_mess_id, v_uid, trim(p_display_name), v_avatar);
  end if;
  return v_mess_id;
end;
$$;

-- Change my own look everywhere (profile and every mess I belong to).
create function public.set_my_avatar(p_avatar jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if jsonb_typeof(p_avatar) is distinct from 'object' or length(p_avatar::text) > 200 then
    raise exception 'Invalid avatar';
  end if;
  update public.profiles set avatar = p_avatar where id = v_uid;
  update public.mess_members set avatar = p_avatar where user_id = v_uid;
end;
$$;

revoke execute on function public.set_my_avatar(jsonb) from public, anon;
grant execute on function public.set_my_avatar(jsonb) to authenticated;
