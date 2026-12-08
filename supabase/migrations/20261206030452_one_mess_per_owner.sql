-- Owner rule (6 Dec 2026): one person can create only one mess.
-- Joining other messes with an invite code is still allowed.

create unique index messes_one_per_owner on public.messes (created_by);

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
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if exists (select 1 from public.messes where created_by = v_uid) then
    raise exception 'You already created a mess. Each person can create one mess.';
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

revoke execute on function public.create_mess(text, text, text[]) from public, anon;
grant execute on function public.create_mess(text, text, text[]) to authenticated;

-- Lets the app know whether the signed-in user already owns a mess (even one they are not
-- currently viewing), without exposing other people's messes.
create function public.my_owned_mess()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.messes where created_by = (select auth.uid()) limit 1;
$$;

revoke execute on function public.my_owned_mess() from public, anon;
grant execute on function public.my_owned_mess() to authenticated;
