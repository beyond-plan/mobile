-- What the app needs before an admin portal can help with anything: settings it reads at start,
-- "Report a problem", and a minimal error log.
--
-- Rules (2026-12-08):
--   * app_settings is one row. Anyone, signed in or not, can read it; nobody can change it through the API
--     (changed by us in the database until the admin portal exists).
--   * Pausing invites also stops people joining with existing links. Pausing uploads or polls stops new
--     ones; what already exists stays. These are enforced here, not only hidden in the app.
--   * A signed-in person can send a problem report (at most 10 a day) and cannot read any.
--   * The app records error codes and screen names, never trip content (at most 50 a day per person,
--     extra ones are dropped), and records are deleted after 90 days.
--   * Reports and error records are deleted with the person's account.

-- ─── settings ──────────────────────────────────────────────────────────────────

create table public.app_settings (
  id              boolean primary key default true,
  invites_enabled boolean not null default true,
  uploads_enabled boolean not null default true,
  polls_enabled   boolean not null default true,
  banner_message  text,
  banner_ends_at  timestamptz,
  min_version     text,
  updated_at      timestamptz not null default now(),
  constraint app_settings_single_row check (id),
  constraint app_settings_banner_length check (char_length(btrim(banner_message)) between 1 and 160),
  constraint app_settings_min_version_format check (min_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$')
);

comment on table public.app_settings is 'One row of switches the app reads at start. Null banner_message = no banner; null min_version = no forced update.';

insert into public.app_settings default values;

alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to anon, authenticated;
create policy "everyone can read app settings" on public.app_settings for select using (true);

-- Enforces a paused switch. The argument names which one.
create function private.require_switch_on()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_on boolean;
begin
  select case tg_argv[0]
           when 'invites' then s.invites_enabled
           when 'uploads' then s.uploads_enabled
           when 'polls' then s.polls_enabled
         end
    into v_on
    from public.app_settings s;
  if v_on is false then
    raise exception 'This is paused for the moment.' using errcode = 'TM001';
  end if;
  return new;
end;
$$;

create trigger invites_switch before insert on public.trip_invites
  for each row execute function private.require_switch_on('invites');
create trigger uploads_switch before insert on public.documents
  for each row execute function private.require_switch_on('uploads');
create trigger polls_switch before insert on public.trip_polls
  for each row execute function private.require_switch_on('polls');

-- Joining by link: the owner adding themselves to a new trip, and someone already on the trip, are unaffected.
create function private.require_invites_on_to_join()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.app_settings s where not s.invites_enabled)
     and not exists (select 1 from public.trips t where t.id = new.trip_id and t.owner_id = new.user_id)
     and not exists (select 1 from public.trip_members m where m.trip_id = new.trip_id and m.user_id = new.user_id)
  then
    raise exception 'This is paused for the moment.' using errcode = 'TM001';
  end if;
  return new;
end;
$$;

create trigger invites_switch_join before insert on public.trip_members
  for each row execute function private.require_invites_on_to_join();

-- ─── problem reports ───────────────────────────────────────────────────────────

create table public.problem_reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  message     text not null,
  screen      text,
  app_version text,
  platform    text,
  last_error  text,
  status      text not null default 'open',
  created_at  timestamptz not null default now(),
  constraint problem_reports_message_length check (char_length(btrim(message)) between 1 and 2000),
  constraint problem_reports_screen_length check (char_length(screen) <= 120),
  constraint problem_reports_version_length check (char_length(app_version) <= 20),
  constraint problem_reports_platform_length check (char_length(platform) <= 40),
  constraint problem_reports_error_length check (char_length(last_error) <= 300),
  constraint problem_reports_status check (status in ('open', 'resolved'))
);

create index problem_reports_user_created_idx on public.problem_reports (user_id, created_at);

comment on table public.problem_reports is 'Messages sent with "Report a problem". Write-only for the app.';

alter table public.problem_reports enable row level security;
revoke all on public.problem_reports from anon, authenticated;
grant insert (message, screen, app_version, platform, last_error) on public.problem_reports to authenticated;
create policy "people can send their own reports" on public.problem_reports for insert
  with check (user_id = auth.uid());

create function private.limit_problem_reports()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.problem_reports r where r.user_id = new.user_id and r.created_at > now() - interval '1 day') >= 10 then
    raise exception 'You have sent a lot of reports today. Please try again tomorrow.' using errcode = 'TM002';
  end if;
  return new;
end;
$$;

create trigger problem_reports_limit before insert on public.problem_reports
  for each row execute function private.limit_problem_reports();

-- ─── error records ─────────────────────────────────────────────────────────────

create table public.app_errors (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text not null,
  name        text not null,
  code        text,
  detail      text,
  screen      text,
  app_version text,
  platform    text,
  created_at  timestamptz not null default now(),
  constraint app_errors_kind check (kind in ('crash', 'request')),
  constraint app_errors_name_length check (char_length(name) between 1 and 80),
  constraint app_errors_code_length check (char_length(code) <= 40),
  constraint app_errors_detail_length check (char_length(detail) <= 200),
  constraint app_errors_screen_length check (char_length(screen) <= 120),
  constraint app_errors_version_length check (char_length(app_version) <= 20),
  constraint app_errors_platform_length check (char_length(platform) <= 40)
);

create index app_errors_user_created_idx on public.app_errors (user_id, created_at);
create index app_errors_created_idx on public.app_errors (created_at);

comment on table public.app_errors is 'Error codes and screen names from the app, no trip content. Write-only for the app; deleted after 90 days.';

alter table public.app_errors enable row level security;
revoke all on public.app_errors from anon, authenticated;
grant insert (kind, name, code, detail, screen, app_version, platform) on public.app_errors to authenticated;
create policy "people can record their own errors" on public.app_errors for insert
  with check (user_id = auth.uid());

-- Over the daily limit the row is silently dropped: a fault loop must not fill the database.
create function private.limit_app_errors()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.app_errors e where e.user_id = new.user_id and e.created_at > now() - interval '1 day') >= 50 then
    return null;
  end if;
  return new;
end;
$$;

create trigger app_errors_limit before insert on public.app_errors
  for each row execute function private.limit_app_errors();

-- ─── 90-day clean-up ───────────────────────────────────────────────────────────

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'delete-old-app-errors',
  '17 3 * * *',
  $$delete from public.app_errors where created_at < now() - interval '90 days'$$
);
