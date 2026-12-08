-- Staff access for the Command Centre (admin/): who is staff, what each role may do, and a record of changes.
--
-- Rules (2026-12-08):
--   * Everything lives in the `admin` schema, which the API does not expose and no app role may use.
--   * The portal reaches it only through public.admin_* functions. Each one needs an active staff member,
--     a session that passed a second factor (aal2) and a role holding the permission. Anything else is refused.
--   * Staff get no policies on trip tables: being staff gives no access to anyone's trips.
--   * Only an Owner manages staff. Nobody changes their own role, and Owners are added or removed only
--     here in the database, so the portal can never leave itself without one.
--   * Every change is written to the audit log with a reason. The log cannot be edited or deleted.

create schema admin;
revoke all on schema admin from public, anon, authenticated;

create table admin.role_permissions (
  role       text not null,
  permission text not null,
  primary key (role, permission),
  constraint role_permissions_role check (role in ('owner', 'admin', 'support', 'finance', 'viewer'))
);

-- Fixed on purpose; changed by a migration, not from the portal.
insert into admin.role_permissions (role, permission)
select r.role, p.permission
from (values
  ('health',   array['owner', 'admin', 'finance', 'viewer']),
  ('reports',  array['owner', 'admin', 'support']),
  ('reply',    array['owner', 'admin', 'support']),
  ('accounts', array['owner', 'admin', 'support']),
  ('reveal',   array['owner', 'admin', 'support']),
  ('manage',   array['owner', 'admin']),
  ('export',   array['owner']),
  ('costs',    array['owner', 'admin', 'finance']),
  ('controls', array['owner', 'admin']),
  ('staff',    array['owner']),
  ('audit',    array['owner', 'admin'])
) as p(permission, roles)
cross join lateral unnest(p.roles) as r(role);

create table admin.staff (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       text not null,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_role check (role in ('owner', 'admin', 'support', 'finance', 'viewer'))
);

create table admin.audit_log (
  id           bigint generated always as identity primary key,
  at           timestamptz not null default now(),
  actor_id     uuid not null, -- no foreign key: the record outlives the account
  action       text not null,
  target_id    uuid,
  reason       text not null,
  before_value text,
  after_value  text,
  constraint audit_log_reason_length check (char_length(btrim(reason)) between 3 and 300)
);

alter table admin.role_permissions enable row level security;
alter table admin.staff enable row level security;
alter table admin.audit_log enable row level security;
revoke all on all tables in schema admin from public, anon, authenticated;

create function admin.keep_audit_log()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'The audit log cannot be changed.' using errcode = '42501';
end;
$$;

create trigger audit_log_append_only before update or delete on admin.audit_log
  for each row execute function admin.keep_audit_log();
create trigger audit_log_no_truncate before truncate on admin.audit_log
  for each statement execute function admin.keep_audit_log();

-- The one check. Deny by default.
create function admin.has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' and exists (
    select 1
    from admin.staff s
    join admin.role_permissions rp on rp.role = s.role
    where s.user_id = auth.uid() and s.active and rp.permission = p_permission
  );
$$;

create function admin.require_permission(p_permission text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not admin.has_permission(p_permission) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
end;
$$;

create function admin.mask_email(p_email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(p_email, 1) || '•••@' || split_part(p_email, '@', 2);
$$;

revoke all on all functions in schema admin from public, anon, authenticated;

-- ─── what the portal may call ──────────────────────────────────────────────────

-- Null for anyone who is not active staff. Permissions are listed only after the second factor.
create function public.admin_whoami()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', coalesce(p.display_name, 'Staff'),
    'role', s.role,
    'permissions', case
      when coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
        then coalesce((select jsonb_agg(rp.permission order by rp.permission) from admin.role_permissions rp where rp.role = s.role), '[]'::jsonb)
      else '[]'::jsonb
    end)
  from admin.staff s
  left join public.profiles p on p.id = s.user_id
  where s.user_id = auth.uid() and s.active;
$$;

create function public.admin_list_staff()
returns table (user_id uuid, name text, masked_email text, role text, active boolean, second_factor boolean, added_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform admin.require_permission('staff');
  return query
    select s.user_id,
           coalesce(p.display_name, 'Staff'),
           admin.mask_email(u.email::text),
           s.role,
           s.active,
           exists (select 1 from auth.mfa_factors f where f.user_id = s.user_id and f.status = 'verified'),
           s.created_at
    from admin.staff s
    join auth.users u on u.id = s.user_id
    left join public.profiles p on p.id = s.user_id
    order by s.created_at;
end;
$$;

create function public.admin_role_permissions()
returns table (role text, permission text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform admin.require_permission('staff');
  return query select rp.role, rp.permission from admin.role_permissions rp;
end;
$$;

-- Adds someone who already has a Tomo account. No email is sent.
create function public.admin_add_staff(p_email text, p_role text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  perform admin.require_permission('staff');
  if p_role is null or p_role not in ('admin', 'support', 'finance', 'viewer') then
    raise exception 'Choose Admin, Support, Finance or Viewer.' using errcode = '22023';
  end if;
  select u.id into v_user
    from auth.users u
    where lower(u.email) = lower(btrim(p_email)) and u.email_confirmed_at is not null;
  if v_user is null then
    raise exception 'No confirmed Tomo account has that email.' using errcode = 'P0002';
  end if;
  if exists (select 1 from admin.staff s where s.user_id = v_user) then
    raise exception 'That person is already on the team.' using errcode = '23505';
  end if;
  insert into admin.staff (user_id, role) values (v_user, p_role);
  insert into admin.audit_log (actor_id, action, target_id, reason, before_value, after_value)
  values (auth.uid(), 'Added team member', v_user, p_reason, 'None', p_role);
end;
$$;

-- Changes a role, or switches someone's access off and on.
create function public.admin_set_staff(p_user uuid, p_role text, p_active boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old admin.staff;
begin
  perform admin.require_permission('staff');
  if p_user = auth.uid() then
    raise exception 'You cannot change your own access.' using errcode = '42501';
  end if;
  if p_role is null or p_role not in ('admin', 'support', 'finance', 'viewer') or p_active is null then
    raise exception 'Choose Admin, Support, Finance or Viewer.' using errcode = '22023';
  end if;
  select * into v_old from admin.staff s where s.user_id = p_user for update;
  if not found then
    raise exception 'That person is not on the team.' using errcode = 'P0002';
  end if;
  if v_old.role = 'owner' then
    raise exception 'Owners are changed only in the database.' using errcode = '42501';
  end if;
  update admin.staff s set role = p_role, active = p_active, updated_at = now() where s.user_id = p_user;
  insert into admin.audit_log (actor_id, action, target_id, reason, before_value, after_value)
  values (auth.uid(), 'Changed team access', p_user, p_reason,
          v_old.role || case when v_old.active then '' else ' (off)' end,
          p_role || case when p_active then '' else ' (off)' end);
end;
$$;

create function public.admin_audit_log(p_limit integer default 100)
returns table (id bigint, at timestamptz, actor text, action text, target text, reason text, before_value text, after_value text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform admin.require_permission('audit');
  return query
    select l.id,
           l.at,
           coalesce(a.display_name, 'Former staff'),
           l.action,
           t.display_name,
           l.reason,
           l.before_value,
           l.after_value
    from admin.audit_log l
    left join public.profiles a on a.id = l.actor_id
    left join public.profiles t on t.id = l.target_id
    order by l.at desc, l.id desc
    limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;

revoke all on function
  public.admin_whoami(),
  public.admin_list_staff(),
  public.admin_role_permissions(),
  public.admin_add_staff(text, text, text),
  public.admin_set_staff(uuid, text, boolean, text),
  public.admin_audit_log(integer)
from public, anon;
grant execute on function
  public.admin_whoami(),
  public.admin_list_staff(),
  public.admin_role_permissions(),
  public.admin_add_staff(text, text, text),
  public.admin_set_staff(uuid, text, boolean, text),
  public.admin_audit_log(integer)
to authenticated;
