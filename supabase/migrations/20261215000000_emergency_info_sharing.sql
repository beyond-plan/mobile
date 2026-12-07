-- Emergency info shared with the people on a trip, by choice.
-- Until now a person's emergency contact was readable only by themselves (20261210000000). This adds
-- blood group and medical notes, and two switches the person controls, both OFF by default:
--   share_emergency_contact: people on the same trips can see the contact's name and number
--   share_medical_info:      people on the same trips can see blood group and medical notes
-- Health details are sensitive: nothing is shared unless the person turns it on, they can turn it off at
-- any time (it takes effect at once, because it is read live), and it is shown only to people on a trip
-- they are on. profiles stay readable only by their owner; sharing goes through get_trip_emergency_info.

alter table public.profiles
  add column blood_group text,
  add column medical_notes text,
  add column share_emergency_contact boolean not null default false,
  add column share_medical_info boolean not null default false;

alter table public.profiles
  add constraint profiles_blood_group_valid check (blood_group is null or blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  add constraint profiles_medical_notes_length check (medical_notes is null or char_length(medical_notes) between 1 and 500);

comment on column public.profiles.blood_group is 'Optional. Shared with people on the same trips only if share_medical_info is on.';
comment on column public.profiles.medical_notes is 'Optional free text (allergies, conditions, medication). Shared only if share_medical_info is on.';

-- Other people on the trip who chose to share, with only the parts they chose. The caller's own details
-- are not included (they have them). People who left the trip are not included.
create function public.get_trip_emergency_info(p_trip_id uuid)
returns table (user_id uuid, contact_name text, contact_phone text, blood_group text, medical_notes text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id,
         case when p.share_emergency_contact then p.emergency_contact_name end,
         case when p.share_emergency_contact then p.emergency_contact_phone end,
         case when p.share_medical_info then p.blood_group end,
         case when p.share_medical_info then p.medical_notes end
  from public.trip_members m
  join public.profiles p on p.id = m.user_id
  where m.trip_id = p_trip_id
    and private.is_trip_member(p_trip_id)
    and m.user_id <> auth.uid()
    and (p.share_emergency_contact or p.share_medical_info);
$$;

comment on function public.get_trip_emergency_info(uuid) is 'Emergency contact and medical details that other people on a trip chose to share. Only for people on that trip.';

revoke all on function public.get_trip_emergency_info(uuid) from public, anon;
grant execute on function public.get_trip_emergency_info(uuid) to authenticated;
