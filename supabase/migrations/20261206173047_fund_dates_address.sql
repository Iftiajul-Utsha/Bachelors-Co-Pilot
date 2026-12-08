-- 6 Dec 2026: make every balance add up.
-- 1. Mess fund: bazar or a bill can be paid from the shared cash box instead of by a member.
-- 2. Membership dates: a month's utility bills are split among people who were in the mess
--    that month (not "whoever is active today"), so past months never change.
-- 3. Mess address, shown under the mess name.

alter table public.transactions
  add column paid_from_fund boolean not null default false,
  add constraint transactions_fund_kind check (not paid_from_fund or kind in ('bazar', 'shared'));

grant insert (paid_from_fund) on public.transactions to authenticated;

alter table public.mess_members
  add column joined_on date not null default ((now() at time zone 'Asia/Dhaka')::date),
  add column left_on date,
  add constraint mess_members_dates check (left_on is null or left_on >= joined_on);

-- Marking someone as left stamps today's date; bringing them back clears it.
create function private.stamp_membership_dates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_active is distinct from old.is_active then
    if new.is_active then
      new.left_on := null;
    else
      new.left_on := coalesce(new.left_on, greatest(new.joined_on, (now() at time zone 'Asia/Dhaka')::date));
    end if;
  end if;
  return new;
end;
$$;

create trigger mess_members_dates
  before update on public.mess_members
  for each row execute function private.stamp_membership_dates();

grant update (joined_on) on public.mess_members to authenticated;

alter table public.messes
  add column address text check (char_length(address) <= 160);

grant update (address) on public.messes to authenticated;
