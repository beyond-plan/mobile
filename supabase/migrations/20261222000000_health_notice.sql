-- Health documents: the person agrees once to a short notice before adding their first one. User decisions, 2026-12-10:
--   * The date they agreed is kept on their profile, for as long as the account exists.
--   * It is set only through accept_health_notice(), and the first date is never overwritten or cleared.
-- The documents themselves are general documents with the Health type (20261221000000_personal_documents.sql).

alter table public.profiles add column health_notice_accepted_at timestamptz;

comment on column public.profiles.health_notice_accepted_at is 'When the person accepted the health documents notice. Only the first date is kept.';

-- profiles can be updated by their owner, so a trigger keeps the first date whatever the app sends.
create function private.keep_first_health_notice_date()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.health_notice_accepted_at is not null then
    new.health_notice_accepted_at := old.health_notice_accepted_at;
  end if;
  return new;
end;
$$;

revoke all on function private.keep_first_health_notice_date() from public, anon, authenticated;

create trigger profiles_keep_first_health_notice_date before update on public.profiles
  for each row execute function private.keep_first_health_notice_date();

create function public.accept_health_notice()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first.' using errcode = '28000';
  end if;
  update public.profiles set health_notice_accepted_at = coalesce(health_notice_accepted_at, now()) where id = auth.uid();
end;
$$;

comment on function public.accept_health_notice() is 'Records that the caller accepted the health documents notice (first date kept).';

revoke all on function public.accept_health_notice() from public, anon;
grant execute on function public.accept_health_notice() to authenticated;
