# Phase 2 scope: offline, AI, group value, advance budgeting

**Status:** agreed in chat 2026-12-07 ("the order looks good", "start building from now"). Not an approved product charter. New screens still follow the design gate in `CLAUDE.md`: no approved reference exists, so they reuse existing components and are flagged for review.

## Order of work

1. **Offline A + C**: read-only saved copies of trips, itinerary, "Ready to go", people, budget; "Save on phone" for documents. **Built 2026-12-07** (see below).
2. **Budget planner** and expenses tied to the itinerary.
3. **Starter plan** (AI draft itinerary) and **"This fell through"** (alternatives).
4. **UPI settle-up**, multi-currency trips, polls.
5. **Offline B** (built): add expenses and tick items offline, sent later.

## 1. Offline (built: A and C)

- Every screen that loads trip data keeps the last copy it loaded (`src/lib/offlineCache.ts`, per signed-in person, in the app's storage). With **no connection** the screen shows that copy and a one-line notice ("No connection. Showing what was saved today at 9:05 AM. Changes need a connection."). Errors that are not connection problems (not allowed, server errors) still show the normal error, never an old copy.
- Not saved: invite links (they are secrets), and anything that needs the network by nature (photos, uploads).
- Documents: **Save on phone** / **Remove from phone** per file (Android and iOS only, not the web). Files go in the app's private storage and open through the phone's "Open with" sheet, with or without signal. They are not encrypted beyond what the phone's own storage does. Everything saved is deleted on sign-out and on account deletion.
- **Offline B (built):** with no connection, ticking a checklist item, ticking a "ready to go" item and adding an expense are kept on the phone (`src/lib/outbox.ts`, per person) and sent in order when the phone is back online: when the app opens or returns to the front, and every 20 seconds while anything waits. They show at once, expenses marked "Waiting to send", and every screen says how many changes are waiting. Safe to send late or twice: ticks say "set to X", an expense has its own id. A change the server refuses (item removed, no longer on the trip) is dropped and the person is told. Signing out first tries to send them and stays signed in if it can't. Editing or deleting, adding itinerary items, documents and everything else still need a connection. The Add expense form opens offline from a copy saved the last time it was opened with a connection.
- Known limits: a saved copy of a file stays on the phone if its owner later makes it private or someone removes it from the trip, until the person removes it or signs out; profile photo links in saved copies expire, so initials show offline.

## 2. AI: scope, cost and free plan

- **Server-side only.** A Supabase Edge Function holds the AI key; the app never does. One small, cheap model.
- **City packs first.** The 204 suggested cities get a one-time reviewed "things to do" pack, cached. The AI only personalises and arranges from the pack, which keeps cost tiny and answers more reliable than free-form generation.
- **Free plan:** about 3 starter plans per person per month, enforced on the server (a usage table), plus a hard global daily cap so cost cannot run away. "This fell through" alternatives first come from the pack with no AI call, then the AI only when asked.
- **Never sent to the AI:** names, emails, documents, expense details, emergency contact. Only destination, dates, number of travellers, pace, interests and a rough budget level.
- **Labelled** as suggestions, with a link to check places and hours on a map.

### Legal and policy checklist before any AI feature ships (not legal advice; confirm with a lawyer)

| Item | What it means for Tomo | Status |
|---|---|---|
| Privacy policy | Name the AI provider as a processor, say what is sent and why, and that it is not used to profile people | To do with the feature |
| Google Play Data safety form | Declare data shared with a third-party service; Play's AI-generated content rules also ask for a way to report offensive output | To do before release |
| GDPR (EU/UK users) | Lawful basis (contract or consent), a data processing agreement with the provider, international transfer safeguards | To check with provider terms |
| India DPDP Act 2023 | Clear notice and consent for processing personal data; keep to the minimum needed; children's data needs parent consent, so keep the 18+ / age rule consistent | To check |
| Provider terms | Use the commercial API (not consumer chat). Confirm the provider's current terms on retention and on not training on API data, and keep a copy | To verify when the account is created |
| Accuracy | AI can invent places or hours; label suggestions, never present them as booked or verified | Built into the design |
| Cost control | Server-side quota and daily cap | Built into the design |

## 3. Why groups pick Tomo over Splitwise

Plan, money, documents and people in one place. Differentiators to build: UPI settle-up, multi-currency with the rate locked per expense, group budget vs actual with a daily "safe to spend", expenses linked to itinerary days, polls that become itinerary items, and the "Ready to go" progress that already exists.

## 4. Advance budgeting

Budget templates by category with a destination estimate (labelled "estimate"), optional cost per activity feeding a forecast, planned vs spent vs forecast, a daily allowance, a pace warning, and an optional "save per month until departure" countdown.
