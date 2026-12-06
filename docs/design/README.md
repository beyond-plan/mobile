# Mobile UI handoff contents

`mobile/` is the Claude Code-ready Jenny mobile design handoff. Read `README.md` first. The four approved conversation screenshots (Home, Trip Overview, Itinerary, Budget) are preserved under `mobile/references/`. The Trip Overview hero uses a prototype-only crop from its approved reference; it is not a production photo asset. The inventory is in `references/README.md`. See `design-tokens.json`, `component-inventory.md`, `components/`, `screens/`, `interaction-navigation.md`, `icon-mapping.md`, `asset-naming.md`, and `accessibility-responsive.md`.

## Redesign, 2026-12-05 (user decisions)

"Elevated redesign": keep black, ivory, Manrope and Inter, but redesign layouts, headers, navigation and components. This **replaces the approved screenshots** for each screen as it is redesigned. Two meaning colours were added (green `#8FBF9F`, coral `#E58B7B`), photos are black and white, and one gradient is allowed: the fade behind text on photos. Home, Trip Overview, Budget and the tab bar are done first and await review; no other page changes until they are approved.

**2026-12-05, later the same day (user decision "approve, apply the same style to the other pages"):** Home, Trip Overview, Budget and the tab bar are approved, and every other page now follows the same style. This replaces the approved Itinerary reference too.

- The wordmark shows on Home and sign-in only. Pages you navigate into have just a back button; tab pages start with a large title.
- Page titles use the display step, with an optional small capitals line above.
- Buttons are 52 dp pills: ivory (main action), dark (secondary), coral outline (delete, remove, leave). The main action is pinned to the bottom on lists and forms.
- Fields are 52 dp with bold white labels; error messages and error borders are coral.
- Lists are grouped in one card with rules between rows; empty lists show an icon and a sentence; loading screens show placeholder blocks.
- Sign-in has a black-and-white photo across the top with the wordmark (still no tagline).

## Rename to Jenny, 2026-12-05 (user decisions)

The app is renamed from Prava to **Jenny**, in memory of the owner's dog. Logo: the **paw pin**, a map pin with a paw cut out of it (`assets/brand/jenny-paw-pin.svg`, drawn in the app by `Wordmark`), with the name in Manrope Bold. This lifts the earlier "no logo asset" rule. Placement: on Home the logo is at the left of the top bar with the profile photo or initials at the right (opens Profile); on sign-in the mark sits above the name in the middle of the photo. App icon: ivory pin on the background colour.

Everywhere changed: display name, app id `com.jenny.travel`, link scheme `jenny://`, privacy policy and documents. Not changed: the Supabase project names (`beyond-plan`, `prava-production`), git branch names and the GitHub repository. Older entries in these documents that say Jenny describe work done when the app was called Prava; anything built before this date has the id `com.prava.travel`.

## First launch, empty Home, inviting friends, 2026-12-06 (user decisions)

- **Intro pages:** four photo pages (plan, itinerary, budget and splitting, travel together) with Skip and Next, shown once before the first sign-in; "How Jenny works" in Profile plays them again. The wording is in `src/content/onboarding.ts`.
- **Empty Home:** with no trips, Home shows one photo card, "Plan your first trip", with "Join a trip with an invite link" under it.
- **Friends and expenses:** Add expense shows "Splitting with friends? Invite friends" on a trip with nobody to split with, and "Invite more friends" once splitting is on. Friends still need the app and an invite link; adding people by name only was considered and not chosen.
- **Still to come (need files and words from the owner):** a short animation on every launch, and a "About Jenny" tribute page in Profile.
