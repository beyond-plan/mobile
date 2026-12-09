-- What someone with an invite link sees before signing in (web invite, 2026-12-09).
--
-- Rules:
--   * Anyone holding a working link gets four things: destination, dates, the inviter's first name and
--     how many people are going. Nothing else about the trip or the people.
--   * An unknown, expired or reset link returns nothing.
--   * While invites are paused it refuses with the same code as joining does (TM001).

create function public.get_invite_preview(p_token uuid)
returns table (destination text, start_date date, end_date date, inviter_first_name text, going integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if exists (select 1 from public.app_settings s where not s.invites_enabled) then
    raise exception 'This is paused for the moment.' using errcode = 'TM001';
  end if;
  return query
    select t.destination,
           t.start_date,
           t.end_date,
           -- 'Traveler' is the stand-in for people with no name.
           nullif(nullif(split_part(btrim(p.display_name), ' ', 1), ''), 'Traveler'),
           (select count(*)::integer from public.trip_members m where m.trip_id = t.id)
    from public.trip_invites i
    join public.trips t on t.id = i.trip_id
    -- Whoever made the link, if still on the trip; otherwise the owner.
    left join public.profiles p on p.id = coalesce(
      (select m.user_id from public.trip_members m where m.trip_id = t.id and m.user_id = i.created_by),
      t.owner_id)
    where i.token = p_token and i.expires_at > now();
end;
$$;

comment on function public.get_invite_preview(uuid) is 'Destination, dates, inviter first name and head count for a working invite link. Callable signed out.';

revoke all on function public.get_invite_preview(uuid) from public;
grant execute on function public.get_invite_preview(uuid) to anon, authenticated;
