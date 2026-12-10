# Health card: prescriptions on the Emergency card (scope)

Status: proposed 2026-12-10, waiting for approval. Nothing built, no database change applied.

## The problem

If someone falls ill abroad, the doctor needs three things: who to call (we have it), allergies and blood group (we have
it), and what the person already takes. That last one is a prescription or a doctor's letter, which people today keep
in a photo gallery or an email they can't open without signal.

## What we build

Built on General documents (`my-documents-scope.md`): **no new file storage**. A "Health" document is simply a general
document with the Health type.

1. **Health documents on the Emergency card.** The card already shows the contact, and blood group and notes behind a
   tap. The same tap now also lists your Health documents; tapping one opens it for the doctor.
2. **Works with no signal.** Each health document can be kept on the phone (the existing "Save on phone"). When you
   add a Health document you're offered to save it on the phone straight away, and the card shows which ones are saved
   ("Saved on phone" or "Needs signal"). This matters more than anything else here: emergencies happen where there is
   no connection.
3. **Quick add.** Emergency info gets a "Health documents" section with an "Add" button (same picker, Health type
   preselected), so people don't have to find it inside My documents.
4. **One-time consent.** Before the first Health document, a short notice: what it is, that it's stored privately for you
   only, that Tomo doesn't read or check it, that you can delete it any time. The date you agreed is kept.

Out of scope: reading or structuring prescriptions, medication reminders, any medical advice, sharing health files with
trip-mates, family or dependants' records.

## Data model (needs approval before it is applied to dev)

Very small: one column `profiles.health_consent_at timestamptz`, set through a function when you accept the notice
(there is no direct write to it). The record stays for as long as the account does, even if you delete your health
documents. Everything else already exists: the private bucket, the table, the 30 limit,
account deletion, and offline saving.

Access-check cases: nobody else can read or set the consent; setting it twice keeps the first date; health documents
stay unreadable to trip-mates (already covered by the general documents checks, repeated for the Health type).

## Privacy and risk

- Health records are the most sensitive thing the app holds. They stay in the owner-only store: no trip-mate access, no
  staff access, never in problem reports or error logs (which hold no document data).
- Showing them to a doctor happens on your own unlocked phone, like the rest of the Emergency card.
- The privacy policy's health wording is extended. **This feature, like the existing medical notes, depends on the legal
  review of health-data consent that is already pending; it should not go to real users before that review.** It is fine
  for dev and for your own testing.
- Tomo gives no assurance that a document is genuine or current. The card says so in one line.

## Screens and design

No approved design. Reuse: the card's existing "show medical details" tap, `ListRow`-style rows, `Button`, the consent
notice as a plain text block with one button. Flagged per CLAUDE.md for your review.

## Decisions, with my recommendation

1. **Share health files with trip-mates?** No, not in this version. The Emergency card is shown from your own phone; a
   trip-mate reading your prescription is a much bigger privacy step and can be added later behind its own switch
   (default off) if people ask. Trip-mates can already see the blood group and notes if you choose.
2. **Which documents show on the card?** Every Health-type document (you control it by choosing the type). No extra
   "show on card" switch.
3. **Offline:** offer to save on the phone at upload, and show the saved state on the card.
4. **Consent:** recorded (date kept on your profile), shown once before the first Health document.
5. **Naming:** "Health documents" (not "health card"), so it doesn't sound like an insurance or government card.

## Tests and docs

Data and screen tests (card lists health documents, saved vs needs-signal state, consent flow), accessibility entries,
access-check SQL, privacy policy and help text, STATUS.md.
