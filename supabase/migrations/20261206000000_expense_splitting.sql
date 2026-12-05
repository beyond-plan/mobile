-- Expense splitting. User decisions, 2026-12-05:
--   * A shared expense is split equally among the travellers ticked.
--   * Whoever adds the expense records who paid it: any traveller.
--   * The app shows who owes whom. A repayment made outside the app can be recorded as paid by either
--     of the two people, and either of them can undo it. No money moves through the app.
--
-- Adds two optional columns to expenses, one rule checking them, and one new table. No rows change:
-- existing expenses stay unsplit. App versions already installed ignore the new columns.

-- ─── expenses: who paid, and who shares it ─────────────────────────────────────

-- Both empty (not split) or both filled. Each person's share isn't stored; the app works it out from
-- the amount, so changing the amount can't leave shares that no longer add up.
-- No foreign keys: if someone deletes their account, the expense and everyone's balances stay.
alter table public.expenses
  add column paid_by       uuid,
  add column split_between uuid[],
  add constraint expenses_split_complete check ((paid_by is null) = (split_between is null)),
  add constraint expenses_split_not_empty check (
    split_between is null or (cardinality(split_between) between 1 and 100 and array_position(split_between, null) is null)
  );

comment on column public.expenses.paid_by is 'Who paid, for a split expense. Null: not split.';
comment on column public.expenses.split_between is 'Who shares the cost equally (may include the payer). Null: not split.';

-- Anyone newly named on a split must be on the trip, and no one can be named twice. People already
-- named stay valid after they leave, so the expense can still be corrected.
create function private.check_expense_split()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_already uuid[] := '{}';
begin
  if new.split_between is null or new.paid_by is null then
    return new; -- not split (a half-filled split is refused by expenses_split_complete)
  end if;

  if (select count(distinct u) from unnest(new.split_between) u) <> cardinality(new.split_between) then
    raise exception 'The same person is named twice.' using errcode = '23514';
  end if;

  if tg_op = 'UPDATE' and old.trip_id = new.trip_id and old.split_between is not null then
    v_already := old.split_between || old.paid_by;
  end if;

  if exists (
    select 1
    from unnest(new.split_between || new.paid_by) u
    where u <> all (v_already)
      and not exists (select 1 from public.trip_members m where m.trip_id = new.trip_id and m.user_id = u)
  ) then
    raise exception 'Everyone on a split must be on the trip.' using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.check_expense_split() from public, anon, authenticated;

create trigger expenses_check_split
  before insert or update on public.expenses
  for each row
  execute function private.check_expense_split();

-- ─── repayments ────────────────────────────────────────────────────────────────

create table public.repayments (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips (id) on delete cascade,
  from_user    uuid not null,
  to_user      uuid not null,
  amount_minor bigint not null check (amount_minor > 0),
  recorded_by  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint repayments_two_people check (from_user <> to_user)
);

comment on table public.repayments is 'Money one traveller paid another outside the app, recorded so balances clear.';
comment on column public.repayments.from_user is 'Who paid back.';
comment on column public.repayments.to_user is 'Who received it.';
comment on column public.repayments.amount_minor is 'Amount in the trip''s currency, in minor units.';

create index repayments_trip_id_idx on public.repayments (trip_id);

alter table public.repayments enable row level security;
revoke all on public.repayments from anon, authenticated;
grant select, delete on public.repayments to authenticated;
grant insert (trip_id, from_user, to_user, amount_minor) on public.repayments to authenticated;

-- True when the person is on the trip, or is still named on one of its split expenses (they may have
-- left while money was outstanding).
create function private.is_trip_participant(p_trip_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_user_id)
      or exists (
        select 1 from public.expenses
        where trip_id = p_trip_id and (paid_by = p_user_id or p_user_id = any (split_between))
      );
$$;

revoke all on function private.is_trip_participant(uuid, uuid) from public, anon;
grant execute on function private.is_trip_participant(uuid, uuid) to authenticated;

create policy "trip members can read repayments"
  on public.repayments for select
  using (private.is_trip_member(trip_id));

create policy "either person can record a repayment"
  on public.repayments for insert
  with check (
    private.is_trip_member(trip_id)
    and recorded_by = auth.uid()
    and auth.uid() in (from_user, to_user)
    and private.is_trip_participant(trip_id, from_user)
    and private.is_trip_participant(trip_id, to_user)
  );

create policy "either person can undo a repayment"
  on public.repayments for delete
  using (private.is_trip_member(trip_id) and auth.uid() in (from_user, to_user));
