# My documents: General and Trip documents (scope)

Status: proposed 2026-12-10, waiting for approval. Nothing built, no database change applied.

## The problem

Today a document belongs to one trip. Someone planning three trips uploads their passport three times. "My documents"
only shows checklist progress and file counts per trip, so there is no place for the files a person always carries.

## What we build

"My documents" gets two sections:

1. **General documents**: files that aren't tied to a trip (passport, ID, insurance, vaccination record, later
   prescriptions). Add, view, delete. Only the owner of the account can ever see them.
2. **Trip documents**: what the screen shows today (your checklist and files per trip), with a way to open a trip's
   documents to upload, view and share, as now.

**Add to a trip:** on a general document, "Add to a trip" makes a **copy** inside that trip's documents, private to you
until you choose "Share with trip" (the existing switch). The general original is untouched.

Out of scope here: the health card and prescriptions (next step, built on this), visa hints, auto-ticking the
checklist, saving general documents on the phone for offline use (worth doing soon after, since they matter most with
no signal), sharing a general document directly without a trip.

## Data model (needs approval before it is applied to dev)

- New private storage bucket `personal-documents`. A file's first folder is its owner's user id. Only that user can
  read, add or delete; no policy gives anyone else access. Same limits as trip documents: 10 MB, PDF / JPEG / PNG /
  HEIC / WebP.
- New table `personal_documents`: `id`, `user_id`, `category` (`identity` | `insurance` | `health` | `other`),
  `title`, `storage_path`, `mime_type`, `size_bytes`, `created_at`. Row security: owner reads, inserts and deletes
  only; no updates. A cap of 30 per person, enforced by the database.
- Copy to a trip: the app downloads the file and uploads it through the existing trip upload path (storage cannot copy
  between buckets), so every existing trip-document rule applies unchanged. Needs a connection; not queued offline.
- Account deletion removes the table rows and the files, and the access check proves nobody else can reach them.
- Existing trip documents, policies and installed app versions are untouched.

Access-check cases: another user, a trip-mate and anon can't list, read or delete; owner can; invalid category and the
31st document are refused; deleting the account removes them.

## Privacy

General documents are the most sensitive files in the app (passport, ID). They are never visible to trip-mates, staff
or the admin portal, and never shared automatically. Privacy policy gets one paragraph (what is stored, who sees it,
deleted with the account). The delete-account screen's wording is checked. This relies on the legal review already
pending for documents and medical data.

## Screens and design

No approved design. Reuse existing components: `CardList` and `ListRow` for each document, the existing `Button`s,
and the existing picker and upload pattern from the trip Documents screen. Flagged per CLAUDE.md: please review it.

## Decisions, with my recommendation

1. **Copy or link when adding to a trip?** Copy. It's simpler, and the trip never depends on a file you may later
   change or delete. The cost is a stale copy if you renew your passport.
2. **Categories:** Identity, Insurance, Health, Other. "Health" is where prescriptions go next.
3. **Cap:** 30 general documents per person.
4. **Delete:** deleting a general document doesn't touch copies already in trips.
5. **Offline saving:** next step, not in this one.

## Tests and docs

Data-layer tests, screen tests, accessibility entries, access-check SQL, privacy policy and help text, STATUS.md.
