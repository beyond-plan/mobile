-- Places I've been: countries and cities a person travelled before using the app, shown on their Trail Stamps page.
-- User decisions, 2026-12-14 (scope: docs/product/trip-stops-and-trail-stamps-scope.md, phase 3):
--   * Private. Only the person can read, add, change or remove their own. No sharing, no trip-mate or staff access.
--   * A country (by name, from the app's country list), an optional city, an optional year.
--   * At most 300 per person. Removed with the account.

create table public.visited_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  country text not null check (btrim(country) <> '' and char_length(country) between 2 and 80),
  city text check (city is null or (btrim(city) <> '' and char_length(city) <= 80)),
  year smallint check (year is null or year between 1900 and 2100),
  created_at timestamptz not null default now()
);

comment on table public.visited_places is 'Places a person has been before using the app, private to them. Shown on their Trail Stamps page.';

create index visited_places_user_idx on public.visited_places (user_id, created_at desc);

alter table public.visited_places enable row level security;

-- Read, add, change and remove your own. The owner column can never be changed.
revoke all on public.visited_places from public, anon, authenticated;
grant select, insert, delete on public.visited_places to authenticated;
grant update (country, city, year) on public.visited_places to authenticated;

create policy "people read own visited places"
  on public.visited_places for select to authenticated
  using (user_id = auth.uid());

create policy "people add own visited places"
  on public.visited_places for insert to authenticated
  with check (user_id = auth.uid());

create policy "people change own visited places"
  on public.visited_places for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "people remove own visited places"
  on public.visited_places for delete to authenticated
  using (user_id = auth.uid());

-- At most 300 each.
create function private.limit_visited_places()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.visited_places where user_id = new.user_id) >= 300 then
    raise exception 'You can keep up to 300 places.' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.limit_visited_places() from public, anon, authenticated;

create trigger visited_places_limit before insert on public.visited_places
  for each row execute function private.limit_visited_places();
