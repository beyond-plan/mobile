-- Visa and passport hints. User decisions, 2026-12-11:
--   * A person can save their passport country and passport expiry date. Both are optional and private to them,
--     like the other profile fields: they are never returned by the traveller list, the emergency functions or the
--     admin portal.
--   * The entry rules themselves live in the app (src/content/visaRules.ts). The admin portal gets one switch to turn
--     the hints off for everyone at once.

alter table public.profiles
  add column passport_country text check (passport_country is null or length(btrim(passport_country)) between 2 and 60),
  add column passport_expires_on date;

comment on column public.profiles.passport_country is 'Optional. Private to the person. Used only to show entry hints on their own trips.';
comment on column public.profiles.passport_expires_on is 'Optional. Private to the person. Used only to warn when a passport may expire too soon for a trip.';

alter table public.app_settings add column visa_hints_enabled boolean not null default true;

comment on column public.app_settings.visa_hints_enabled is 'Off hides every entry hint in the app, for example if a rule changes suddenly.';

-- The Controls page can now change the new switch too. Everything else about this function is unchanged.
create or replace function public.admin_update_settings(p_changes jsonb, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.app_settings;
  v_new public.app_settings;
begin
  perform admin.require_permission('controls');
  if p_changes is null or jsonb_typeof(p_changes) <> 'object' or p_changes = '{}'::jsonb or exists (
    select 1 from jsonb_object_keys(p_changes) k
    where k not in ('invites_enabled', 'uploads_enabled', 'polls_enabled', 'visa_hints_enabled', 'banner_message', 'banner_ends_at', 'min_version')
  ) then
    raise exception 'Nothing recognised to change.' using errcode = '22023';
  end if;
  select * into v_old from public.app_settings s for update;
  update public.app_settings s set
    invites_enabled    = case when p_changes ? 'invites_enabled' then (p_changes ->> 'invites_enabled')::boolean else s.invites_enabled end,
    uploads_enabled    = case when p_changes ? 'uploads_enabled' then (p_changes ->> 'uploads_enabled')::boolean else s.uploads_enabled end,
    polls_enabled      = case when p_changes ? 'polls_enabled' then (p_changes ->> 'polls_enabled')::boolean else s.polls_enabled end,
    visa_hints_enabled = case when p_changes ? 'visa_hints_enabled' then (p_changes ->> 'visa_hints_enabled')::boolean else s.visa_hints_enabled end,
    banner_message     = case when p_changes ? 'banner_message' then nullif(btrim(p_changes ->> 'banner_message'), '') else s.banner_message end,
    banner_ends_at     = case when p_changes ? 'banner_ends_at' then (p_changes ->> 'banner_ends_at')::timestamptz else s.banner_ends_at end,
    min_version        = case when p_changes ? 'min_version' then nullif(btrim(p_changes ->> 'min_version'), '') else s.min_version end,
    updated_at         = now()
  where s.id
  returning * into v_new;
  insert into admin.audit_log (actor_id, action, reason, before_value, after_value)
  select auth.uid(), 'Changed app settings', p_reason,
         jsonb_object_agg(k, to_jsonb(v_old) -> k)::text,
         jsonb_object_agg(k, to_jsonb(v_new) -> k)::text
  from jsonb_object_keys(p_changes) k;
end;
$$;
