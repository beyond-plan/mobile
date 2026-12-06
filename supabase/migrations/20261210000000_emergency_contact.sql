-- Emergency contact on the profile: a name and a phone number, for the person themselves.
-- profiles can already only be read and edited by their owner (init schema), so nobody else sees these;
-- fellow travellers get names and photos through list_trip_travellers, which does not include them.
alter table public.profiles
  add column emergency_contact_name text,
  add column emergency_contact_phone text;

alter table public.profiles
  add constraint profiles_emergency_contact_name_length
    check (emergency_contact_name is null or char_length(emergency_contact_name) between 1 and 100),
  add constraint profiles_emergency_contact_phone_length
    check (emergency_contact_phone is null or char_length(emergency_contact_phone) between 3 and 30);
