-- Trip checklist: let trip members add items, tick them off and remove them.
-- (Phase 1 basic checklist, approved 2026-11-28.) The table itself is unchanged; until now it only
-- had a read policy. Any member may change any item, since a trip's checklist is shared.

comment on table public.checklist_items is 'A trip''s to-do list. Shared by all trip members.';
comment on column public.checklist_items.is_completed is 'True once ticked off.';
comment on column public.checklist_items.position is 'Display order, lowest first.';

alter table public.checklist_items
  add constraint checklist_items_label_not_blank check (btrim(label) <> '');

-- No part of the app reads trip data signed out; don't rely on the policies alone for that.
revoke all on public.checklist_items from anon;

create policy "trip members can add checklist items"
  on public.checklist_items for insert
  with check (private.is_trip_member(trip_id));

create policy "trip members can update checklist items"
  on public.checklist_items for update
  using (private.is_trip_member(trip_id))
  with check (private.is_trip_member(trip_id));

create policy "trip members can delete checklist items"
  on public.checklist_items for delete
  using (private.is_trip_member(trip_id));
