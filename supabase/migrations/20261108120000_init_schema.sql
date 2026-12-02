-- F7 PROPOSED SCHEMA — NOT YET APPLIED TO ANY PROJECT. NOT FINAL.
--
-- This migration has not been run against Supabase. A development project now exists, but it is not yet linked and the schema decisions below remain unresolved. It is a first-draft
-- proposal built only from what the already-implemented screens display (see each table's comment
-- for the screen/field it backs) plus standard Supabase Auth + RLS conventions. Where a screen shows
-- a value with no evidence for how it is computed or who may change it, that is called out as an
-- OPEN DECISION rather than guessed. Do not treat this file as approved; review before applying.
--
-- After the schema decisions and RLS policies are reviewed and approved, apply with the Supabase CLI to the designated development project: `supabase db push --remote` (or `supabase migration up`
-- locally). Regenerate src/types/database.ts from the live project afterwards — see that file's header.

-- ─── profiles ────────────────────────────────────────────────────────────────
-- One row per authenticated user. Backs Home's `greetingName` and the (not yet designed) Profile tab.
-- OPEN DECISION: production locale selection (src/lib/money.ts says "decided with F7"). Proposed here
-- as a per-user override with a null = "use device locale" default; confirm before relying on it.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  locale text, -- e.g. 'en-IN'; null = fall back to device locale
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles are readable by their owner"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles are editable by their owner"
  on public.profiles for update
  using (auth.uid() = id);

-- ─── trips ───────────────────────────────────────────────────────────────────
-- Backs Home's trip rows/next trip, Budget's trip list/totals, and Trip Overview's hero + essentials.
--
-- `status` is a STORED value, not derived from dates: the Home fixture has an "Upcoming" trip and a
-- "Planning" trip with equally complete date ranges, so status cannot be a pure function of start/end
-- date. OPEN DECISION: who/what sets status, and whether "active" should auto-roll from "upcoming"
-- when today falls within the date range. Proposed default: set explicitly, no automatic transitions,
-- until confirmed.
--
-- `budget_allocated_minor` / `budget_actual_minor` / `budget_committed_minor` are stored directly on
-- the trip rather than derived from an expense-ledger table: no expense-entry screen exists yet (the
-- Home "Expenses" shortcut is presentational only), so a line-item schema would be invented, not
-- evidenced. `available` is NOT stored — it is always allocated − actual − committed, matching the
-- reconciliation already asserted in src/__tests__/screens-test.tsx for the Budget fixture.
--
-- `date_range_label` / `duration_label` (e.g. "Jun 10 – Jun 20", "10 Days") are NOT stored columns:
-- they are formatted from start_date/end_date in the data-access mapping layer (src/data/mappers),
-- the same way src/lib/money.ts already formats money from minor units + locale, to avoid a text
-- column drifting out of sync with the dates.
--
-- `plan_b_body` holds only the body text; every screen hardcodes the title "Plan B" in the UI layer
-- (see ItineraryScreen.tsx / TripOverviewScreen.tsx), so no separate title column is stored.
--
-- `hero_image_url` is for a real, licensed destination photo once one exists. It is NOT populated by
-- the prototype-only crop at assets/images/switzerland-trip-overview-reference-crop.png, which stays
-- a local, bundled asset per docs/design/mobile/asset-naming.md and is never written here.
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  destination text not null,
  start_date date not null,
  end_date date not null,
  status text not null check (status in ('planning', 'upcoming', 'active', 'completed')),
  currency text not null, -- ISO 4217, e.g. 'INR' (src/lib/money.ts currencyExponent expects this)
  budget_allocated_minor bigint not null default 0,
  budget_actual_minor bigint not null default 0,
  budget_committed_minor bigint not null default 0,
  hero_image_url text,
  plan_b_body text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_date_range_valid check (end_date >= start_date)
);

create index trips_owner_id_idx on public.trips (owner_id);

alter table public.trips enable row level security;

-- ─── trip_members ────────────────────────────────────────────────────────────
-- Backs Trip Overview's Travellers essential ("4 Members"). The owner is expected to also have a
-- trip_members row (role 'owner') so RLS below can be expressed as a single membership check.
-- OPEN DECISION: are non-owner roles (e.g. "can edit" vs "view only") needed? Not evidenced by any
-- screen yet (no permissions UI exists), so only a free-text `role` is modeled, unconstrained.
create table public.trip_members (
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);

alter table public.trip_members enable row level security;

-- Membership-gated access to a trip and everything under it.
create policy "trip members can read their trips"
  on public.trips for select
  using (exists (
    select 1 from public.trip_members m where m.trip_id = trips.id and m.user_id = auth.uid()
  ));

create policy "trip owner can modify their trips"
  on public.trips for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "trip members can read their membership rows"
  on public.trip_members for select
  using (exists (
    select 1 from public.trip_members m where m.trip_id = trip_members.trip_id and m.user_id = auth.uid()
  ));

-- ─── itinerary_days / itinerary_activities ───────────────────────────────────
-- Backs the Itinerary screen. `weekday` is NOT stored: it is derivable from `date`, formatted in the
-- mapping layer (same reasoning as trips.date_range_label above).
--
-- `day_budget_minor` / `day_spent_minor` are stored instead of a precomputed `spentPercent`, so the
-- mapping layer derives the percentage with the existing src/lib/money.ts `percentFloor` helper —
-- the same pattern already used for every other percentage in the app. `remainingMinor` is
-- day_budget_minor − day_spent_minor, not a stored column.
create table public.itinerary_days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  date date not null,
  day_budget_minor bigint,
  day_spent_minor bigint,
  unique (trip_id, date)
);

-- `kind` is intentionally the exact closed set already wired to icons in ItineraryScreen.tsx's
-- ACTIVITY_ICONS map (breakfast/food/train/hotel/mountain). It WILL need new values (e.g. flight,
-- sightseeing) as new activity types are designed — each new value needs a matching icon-mapping.md
-- entry and ACTIVITY_ICONS case, same as any other icon addition in this repo.
create table public.itinerary_activities (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references public.itinerary_days (id) on delete cascade,
  "time" time not null,
  title text not null,
  subtitle text,
  kind text not null check (kind in ('breakfast', 'food', 'train', 'hotel', 'mountain')),
  position integer not null default 0
);

alter table public.itinerary_days enable row level security;
alter table public.itinerary_activities enable row level security;

create policy "trip members can read itinerary days"
  on public.itinerary_days for select
  using (exists (
    select 1 from public.trip_members m where m.trip_id = itinerary_days.trip_id and m.user_id = auth.uid()
  ));

create policy "trip members can read itinerary activities"
  on public.itinerary_activities for select
  using (exists (
    select 1
    from public.itinerary_days d
    join public.trip_members m on m.trip_id = d.trip_id
    where d.id = itinerary_activities.day_id and m.user_id = auth.uid()
  ));

-- ─── documents ───────────────────────────────────────────────────────────────
-- Backs Trip Overview's Documents essential ("6 Items"). Modeled as individual rows (not a stored
-- count) because "Items" implies discrete records. OPEN DECISION: no file upload/storage is modeled
-- here — only metadata. Attaching an actual file needs a Supabase Storage bucket decision, out of
-- scope until a Documents screen is designed.
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now()
);

alter table public.documents enable row level security;

create policy "trip members can read documents"
  on public.documents for select
  using (exists (
    select 1 from public.trip_members m where m.trip_id = documents.trip_id and m.user_id = auth.uid()
  ));

-- ─── checklist_items ─────────────────────────────────────────────────────────
-- Backs Trip Overview's Trip Checklist ("6 of 8 completed", 75%). `completed`/`total` are NOT stored:
-- the mapping layer counts rows (total) and rows where is_completed (completed), then derives the
-- percentage with the same `percentFloor` helper as everywhere else — avoiding a count that can drift
-- from the rows it is supposed to summarize.
create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  label text not null,
  is_completed boolean not null default false,
  position integer not null default 0
);

alter table public.checklist_items enable row level security;

create policy "trip members can read checklist items"
  on public.checklist_items for select
  using (exists (
    select 1 from public.trip_members m where m.trip_id = checklist_items.trip_id and m.user_id = auth.uid()
  ));

-- ─── Not modeled here (flagged, not silently omitted) ────────────────────────
-- * Weather (Trip Overview's "12°C, Interlaken, CH"): a live external data source, not product data.
--   Needs a separate integration decision (client-side API call vs. a server-side fetch/cache), not a
--   Supabase table.
-- * Budget's global "Budget Insight" banner: a single, screen-wide (not per-trip) {title, body}. No
--   computation rule is evidenced anywhere, so it is not modeled as a table here — OPEN DECISION
--   whether this becomes authored content, a rule engine, or something else.
-- * Write/mutation paths (checking off a checklist item, filtering Budget by status, adding a
--   flight/stay/activity, inviting a traveller): every one of these controls is currently
--   presentational by explicit design decision (see each screen's own doc comment). This migration
--   only needs to support reads for F7; mutation RLS (insert/update/delete policies beyond the trip
--   owner's "all" policy above) is deferred until those controls are wired, which is explicitly out of
--   this milestone's scope per the user's F7 instructions.
