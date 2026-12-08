-- Support and Controls for the Command Centre. Same rules as 20261217000000: each function checks the staff
-- member, second factor and permission itself, and every change or email reveal is written to the audit log.
--
-- Rules (2026-12-09):
--   * 'reports' reads problem reports (reporter's email masked) and a 14-day summary of app errors.
--   * 'reveal' shows one reporter's email, with a reason, so they can be answered.
--   * 'reply' marks a report resolved or open again.
--   * 'controls' changes app_settings. Only the fields sent are changed.

create function public.admin_list_reports()
returns table (id uuid, created_at timestamptz, status text, message text, screen text, app_version text, platform text, last_error text, masked_email text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform admin.require_permission('reports');
  return query
    select r.id, r.created_at, r.status, r.message, r.screen, r.app_version, r.platform, r.last_error,
           admin.mask_email(u.email::text)
    from public.problem_reports r
    join auth.users u on u.id = r.user_id
    order by (r.status = 'open') desc, r.created_at desc
    limit 200;
end;
$$;

create function public.admin_error_summary()
returns table (kind text, name text, code text, screen text, detail text, occurrences bigint, people bigint, versions text, last_seen timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform admin.require_permission('reports');
  return query
    select e.kind, e.name, e.code, e.screen,
           (array_agg(e.detail order by e.created_at desc))[1],
           count(*),
           count(distinct e.user_id),
           string_agg(distinct e.app_version, ', '),
           max(e.created_at)
    from public.app_errors e
    where e.created_at > now() - interval '14 days'
    group by e.kind, e.name, e.code, e.screen
    order by count(distinct e.user_id) desc, max(e.created_at) desc
    limit 50;
end;
$$;

create function public.admin_reporter_email(p_report uuid, p_reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_email text;
begin
  perform admin.require_permission('reveal');
  select r.user_id, u.email into v_user, v_email
    from public.problem_reports r
    join auth.users u on u.id = r.user_id
    where r.id = p_report;
  if v_user is null then
    raise exception 'That report no longer exists.' using errcode = 'P0002';
  end if;
  insert into admin.audit_log (actor_id, action, target_id, reason, before_value, after_value)
  values (auth.uid(), 'Revealed reporter email', v_user, p_reason, 'Masked', 'Revealed');
  return v_email;
end;
$$;

create function public.admin_set_report_status(p_report uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.problem_reports;
begin
  perform admin.require_permission('reply');
  if p_status is null or p_status not in ('open', 'resolved') then
    raise exception 'A report is open or resolved.' using errcode = '22023';
  end if;
  select * into v_old from public.problem_reports r where r.id = p_report for update;
  if not found then
    raise exception 'That report no longer exists.' using errcode = 'P0002';
  end if;
  if v_old.status = p_status then
    return;
  end if;
  update public.problem_reports r set status = p_status where r.id = p_report;
  insert into admin.audit_log (actor_id, action, target_id, reason, before_value, after_value)
  values (auth.uid(), 'Changed report status', v_old.user_id, 'Marked in Support', v_old.status, p_status);
end;
$$;

create function public.admin_update_settings(p_changes jsonb, p_reason text)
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
    where k not in ('invites_enabled', 'uploads_enabled', 'polls_enabled', 'banner_message', 'banner_ends_at', 'min_version')
  ) then
    raise exception 'Nothing recognised to change.' using errcode = '22023';
  end if;
  select * into v_old from public.app_settings s for update;
  update public.app_settings s set
    invites_enabled = case when p_changes ? 'invites_enabled' then (p_changes ->> 'invites_enabled')::boolean else s.invites_enabled end,
    uploads_enabled = case when p_changes ? 'uploads_enabled' then (p_changes ->> 'uploads_enabled')::boolean else s.uploads_enabled end,
    polls_enabled   = case when p_changes ? 'polls_enabled' then (p_changes ->> 'polls_enabled')::boolean else s.polls_enabled end,
    banner_message  = case when p_changes ? 'banner_message' then nullif(btrim(p_changes ->> 'banner_message'), '') else s.banner_message end,
    banner_ends_at  = case when p_changes ? 'banner_ends_at' then (p_changes ->> 'banner_ends_at')::timestamptz else s.banner_ends_at end,
    min_version     = case when p_changes ? 'min_version' then nullif(btrim(p_changes ->> 'min_version'), '') else s.min_version end,
    updated_at      = now()
  where s.id
  returning * into v_new;
  insert into admin.audit_log (actor_id, action, reason, before_value, after_value)
  select auth.uid(), 'Changed app settings', p_reason,
         jsonb_object_agg(k, to_jsonb(v_old) -> k)::text,
         jsonb_object_agg(k, to_jsonb(v_new) -> k)::text
  from jsonb_object_keys(p_changes) k;
end;
$$;

revoke all on function
  public.admin_list_reports(),
  public.admin_error_summary(),
  public.admin_reporter_email(uuid, text),
  public.admin_set_report_status(uuid, text),
  public.admin_update_settings(jsonb, text)
from public, anon;
grant execute on function
  public.admin_list_reports(),
  public.admin_error_summary(),
  public.admin_reporter_email(uuid, text),
  public.admin_set_report_status(uuid, text),
  public.admin_update_settings(jsonb, text)
to authenticated;
