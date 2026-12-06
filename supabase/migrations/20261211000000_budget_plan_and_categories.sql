-- Budget planner: expenses can have a category, and a trip can plan how much to spend per category.
--
-- Everyone on the trip can see the plan; only the trip's owner can change it (same rule as the trip's total budget).

alter table public.expenses
  add column category text,
  add constraint expenses_category_known
    check (category is null or category in ('stay', 'food', 'transport', 'activities', 'shopping', 'other'));

comment on column public.expenses.category is 'Optional: stay, food, transport, activities, shopping or other. Null means not categorised.';

create table public.trip_budget_plan (
  trip_id      uuid not null references public.trips (id) on delete cascade,
  category     text not null,
  amount_minor bigint not null,
  updated_at   timestamptz not null default now(),
  primary key (trip_id, category),
  constraint trip_budget_plan_category_known
    check (category in ('stay', 'food', 'transport', 'activities', 'shopping', 'other')),
  constraint trip_budget_plan_amount_positive check (amount_minor > 0)
);

comment on table public.trip_budget_plan is 'How much a trip plans to spend per category, in the trip''s currency (minor units). A missing row means nothing planned.';

alter table public.trip_budget_plan enable row level security;
revoke all on public.trip_budget_plan from anon;

create policy "trip members can read the budget plan"
  on public.trip_budget_plan for select
  using (private.is_trip_member(trip_id));

create policy "trip owner can add to the budget plan"
  on public.trip_budget_plan for insert
  with check (exists (select 1 from public.trips t where t.id = trip_budget_plan.trip_id and t.owner_id = auth.uid()));

create policy "trip owner can change the budget plan"
  on public.trip_budget_plan for update
  using (exists (select 1 from public.trips t where t.id = trip_budget_plan.trip_id and t.owner_id = auth.uid()))
  with check (exists (select 1 from public.trips t where t.id = trip_budget_plan.trip_id and t.owner_id = auth.uid()));

create policy "trip owner can remove from the budget plan"
  on public.trip_budget_plan for delete
  using (exists (select 1 from public.trips t where t.id = trip_budget_plan.trip_id and t.owner_id = auth.uid()));
