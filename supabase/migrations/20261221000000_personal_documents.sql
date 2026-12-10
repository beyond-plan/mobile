-- General documents: files that belong to a person, not to a trip (passport, ID, insurance, health records).
-- User decisions, 2026-12-10:
--   * Only the account owner can ever see them. No sharing, no trip-mate access, no staff access.
--   * Adding one to a trip makes a copy in that trip's documents (done by the app through the normal trip upload).
--   * Categories: identity, insurance, health, other. At most 30 per person.
--   * Deleting one doesn't touch copies already on trips.

-- ─── The files ───────────────────────────────────────────────────────────────────

-- Private: reachable only through short-lived signed links. A file's first folder is its owner's user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'personal-documents',
  'personal-documents',
  false,
  10485760, -- 10 MB per file, as for trip documents
  array['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp']
);

create policy "people can read own personal documents"
  on storage.objects for select to authenticated
  using (bucket_id = 'personal-documents' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "people can upload own personal documents"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'personal-documents' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "people can delete own personal documents"
  on storage.objects for delete to authenticated
  using (bucket_id = 'personal-documents' and (storage.foldername(name))[1] = auth.uid()::text);

-- ─── The records ─────────────────────────────────────────────────────────────────

create table public.personal_documents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category     text not null check (category in ('identity', 'insurance', 'health', 'other')),
  title        text not null check (length(btrim(title)) between 1 and 120),
  storage_path text not null unique,
  mime_type    text not null,
  size_bytes   bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  created_at   timestamptz not null default now(),
  -- The file must sit in its owner's folder.
  constraint personal_documents_path_in_own_folder check (storage_path like user_id::text || '/%')
);

comment on table public.personal_documents is 'A person''s own documents, private to them. Files live in the personal-documents bucket.';

create index personal_documents_user_idx on public.personal_documents (user_id, created_at desc);

alter table public.personal_documents enable row level security;

-- Read, add and delete your own; never change one.
revoke all on public.personal_documents from anon, authenticated;
grant select, insert, delete on public.personal_documents to authenticated;

create policy "people read own personal documents"
  on public.personal_documents for select to authenticated
  using (user_id = auth.uid());

create policy "people add own personal documents"
  on public.personal_documents for insert to authenticated
  with check (user_id = auth.uid());

create policy "people delete own personal documents"
  on public.personal_documents for delete to authenticated
  using (user_id = auth.uid());

-- At most 30 each.
create function private.limit_personal_documents()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.personal_documents where user_id = new.user_id) >= 30 then
    raise exception 'You can keep up to 30 general documents.' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.limit_personal_documents() from public, anon, authenticated;

create trigger personal_documents_limit before insert on public.personal_documents
  for each row execute function private.limit_personal_documents();

-- The "uploads" switch in the admin portal pauses these too.
create trigger uploads_switch before insert on public.personal_documents
  for each row execute function private.require_switch_on('uploads');
