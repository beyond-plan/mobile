-- Expenses: what was spent on a trip.
--
-- A trip's "spent" total is the sum of its expenses, calculated when read (nothing stored, no trigger).
-- Amounts are in the trip's own currency. Trip members can see and add expenses; only the person who
-- added an expense can change or delete it. (User decisions, 2026-12-03.)
--
-- Also drops the two stored "spent" columns this replaces. Both were 0 everywhere, so nothing is lost.

create table public.expenses (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips (id) on delete cascade,
  amount_minor bigint not null check (amount_minor > 0),
  description text not null check (btrim(description) <> ''),
  spent_on    date not null,
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

comment on table public.expenses is 'Money spent on a trip. A trip''s spent total is the sum of its expenses.';
comment on column public.expenses.amount_minor is 'Amount in the trip''s currency, in minor units (e.g. paise: 15000 = ₹150).';
comment on column public.expenses.spent_on is 'Day the money was spent. May be before the trip (e.g. a booking paid in advance).';
comment on column public.expenses.created_by is 'Who added it; only they can edit or delete it. Becomes null if their account is deleted, so trip totals stay intact.';

create index expenses_trip_id_idx on public.expenses (trip_id);

alter table public.expenses enable row level security;
revoke all on public.expenses from anon;

create policy "trip members can read expenses"
  on public.expenses for select
  using (private.is_trip_member(trip_id));

create policy "trip members can add expenses"
  on public.expenses for insert
  with check (private.is_trip_member(trip_id) and created_by = auth.uid());

create policy "authors can edit their expenses"
  on public.expenses for update
  using (created_by = auth.uid() and private.is_trip_member(trip_id))
  with check (created_by = auth.uid() and private.is_trip_member(trip_id));

create policy "authors can delete their expenses"
  on public.expenses for delete
  using (created_by = auth.uid() and private.is_trip_member(trip_id));

-- Replaced by summing expenses.
alter table public.trips drop column budget_actual_minor;
alter table public.itinerary_days drop column day_spent_minor;
