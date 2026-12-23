# Mobile UI handoff contents

`mobile/` is the Claude Code-ready Tomo mobile design handoff. Read `README.md` first. The four approved conversation screenshots (Home, Trip Overview, Itinerary, Budget) are preserved under `mobile/references/`. The Trip Overview hero uses a prototype-only crop from its approved reference; it is not a production photo asset. The inventory is in `references/README.md`. See `design-tokens.json`, `component-inventory.md`, `components/`, `screens/`, `interaction-navigation.md`, `icon-mapping.md`, `asset-naming.md`, and `accessibility-responsive.md`.

## Redesign, 2026-12-05 (user decisions)

"Elevated redesign": keep black, ivory, Manrope and Inter, but redesign layouts, headers, navigation and components. This **replaces the approved screenshots** for each screen as it is redesigned. Two meaning colours were added (green `#8FBF9F`, coral `#E58B7B`), photos are black and white, and one gradient is allowed: the fade behind text on photos. Home, Trip Overview, Budget and the tab bar are done first and await review; no other page changes until they are approved.

**2026-12-05, later the same day (user decision "approve, apply the same style to the other pages"):** Home, Trip Overview, Budget and the tab bar are approved, and every other page now follows the same style. This replaces the approved Itinerary reference too.

- The wordmark shows on Home and sign-in only. Pages you navigate into have just a back button; tab pages start with a large title.
- Page titles use the display step, with an optional small capitals line above.
- Buttons are 52 dp pills: ivory (main action), dark (secondary), coral outline (delete, remove, leave). The main action is pinned to the bottom on lists and forms.
- Fields are 52 dp with bold white labels; error messages and error borders are coral.
- Lists are grouped in one card with rules between rows; empty lists show an icon and a sentence; loading screens show placeholder blocks.
- Sign-in has a colour photo across the top with the wordmark (still no tagline).

## Names and logo (user decisions)

- **2026-12-05:** the app was renamed from Prava to Jenny, in memory of the owner's dog, with a paw-pin logo.
- **2026-12-06:** renamed again, to **Tomo** ("Tomo: The Travel Partner" is the store title), with a new logo. First a map pin with a **T** cut out of it; later the same day the user supplied final artwork: an apple-leaf **T** with a dot, beside the name (`assets/brand/Tomo-horizontal-ivory.png`; the trimmed copy the app draws is `assets/images/tomo-logo.png`, used by `Wordmark`). The app icon and splash use the user-supplied artwork in `assets/images/` (2026-12-06). The no-logo rule is lifted for this mark only.
- Placement: on Home the logo is at the left of the top bar with the profile photo or initials at the right (opens Profile); on sign-in the mark sits above the name in the middle of the photo. App icon: ivory pin on the background colour.
- Everywhere changed: display name, app id `com.tomo.travel`, link scheme `tomo://`, privacy policy and documents. Not changed: the Supabase project names (`beyond-plan`, `prava-production`), git branch names and the GitHub repository. Anything built before 2026-12-06 has the id `com.prava.travel` or `com.jenny.travel`.
- The planned tribute to Jenny stays: a page "In memory of Jenny" in Profile, waiting for the owner's words and photos.

## First launch, empty Home, inviting friends, 2026-12-06 (user decisions)

- **Intro pages:** four photo pages (plan, itinerary, budget and splitting, travel together) with Skip and Next, shown once before the first sign-in; "How Tomo works" in Profile plays them again. The wording is in `src/content/onboarding.ts`.
- **Empty Home:** with no trips, Home shows one photo card, "Plan your first trip", with "Join a trip with an invite link" under it.
- **Friends and expenses:** Add expense shows "Splitting with friends? Invite friends" on a trip with nobody to split with, and "Invite more friends" once splitting is on. Friends still need the app and an invite link; adding people by name only was considered and not chosen.
- **Still to come (need files and words from the owner):** a short animation on every launch, and an "In memory of Jenny" page in Profile.

## New logo and launch animation, 2026-12-16 (user decisions)

- **The Route Buddy mascot replaces the apple-leaf T everywhere:** a walking pin character with a compass on its chest, shown with the Tomo name. App icon, Android icon layers (foreground, background, monochrome), in-app logo (Home, sign-in, About), still splash picture and the Play Store icon all use it. Source kit: `assets/brand/Tomo-Route-Buddy-Brand-Kit`; the apple-leaf T artwork is no longer used. Icon and splash changes appear only in a new build.
- **Launch animation on every launch** (about 2.3 seconds, tap to skip): the mascot pops in, takes a few steps, the name slides up beneath it, then it fades into the app. It is drawn in code from the mascot and wordmark pictures (no animation file). With "reduce motion" on, it is a plain one-second fade. This fulfils the "short animation on every launch" item that was waiting on files and words.
- The "In memory of Jenny" page is still waiting on the owner's words and photos.
- Quality note: the kit's "Tomo" wordmark is 1105 px wide and shows stair-stepped edges when enlarged; fine at app sizes, replace with a higher-resolution or vector wordmark before using it large (feature graphic, posters).

## Tomo Listen and a fifth tab, 2026-12-24 (user decisions)

- **A new bottom tab, Listen** (icon `Languages`), between Trips and Budget: Home, Trips, Listen, Budget, Profile. This **overrides** the earlier rule that the global bar is exactly four tabs. Explore is still deferred.
- **Tomo Listen** translates a nearby conversation into the person's language as chat bubbles: translated text only, nothing recorded or saved, microphone indicator always visible, no listening in the background. Scope, provider facts and phases: `docs/product/tomo-listen-scope.md`. No approved design exists for it: it uses existing components and is flagged for review.
