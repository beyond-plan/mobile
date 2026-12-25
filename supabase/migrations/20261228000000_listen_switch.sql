-- Tomo Listen on/off switch. Decision 2026-12-26: the feature starts OFF and is switched on from the admin Controls
-- page once the OpenAI key is set and the privacy policy and store listing mention it. The listen-token Edge Function
-- reads this switch before it hands out a short-lived translation secret, so turning it off stops new sessions.

alter table public.app_settings add column listen_enabled boolean not null default false;

comment on column public.app_settings.listen_enabled is 'Off stops Tomo Listen from getting a translation secret. Starts off; switched on from the Controls page.';

-- The Controls page can change the new switch too. Everything else about this function is unchanged.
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
    where k not in ('invites_enabled', 'uploads_enabled', 'polls_enabled', 'visa_hints_enabled', 'listen_enabled', 'banner_message', 'banner_ends_at', 'min_version')
  ) then
    raise exception 'Nothing recognised to change.' using errcode = '22023';
  end if;
  select * into v_old from public.app_settings s for update;
  update public.app_settings s set
    invites_enabled    = case when p_changes ? 'invites_enabled' then (p_changes ->> 'invites_enabled')::boolean else s.invites_enabled end,
    uploads_enabled    = case when p_changes ? 'uploads_enabled' then (p_changes ->> 'uploads_enabled')::boolean else s.uploads_enabled end,
    polls_enabled      = case when p_changes ? 'polls_enabled' then (p_changes ->> 'polls_enabled')::boolean else s.polls_enabled end,
    visa_hints_enabled = case when p_changes ? 'visa_hints_enabled' then (p_changes ->> 'visa_hints_enabled')::boolean else s.visa_hints_enabled end,
    listen_enabled     = case when p_changes ? 'listen_enabled' then (p_changes ->> 'listen_enabled')::boolean else s.listen_enabled end,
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
