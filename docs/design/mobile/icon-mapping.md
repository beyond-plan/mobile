# Lucide icon mapping

Use Lucide outline icons; verify these exact component exports exist in the package version already installed before use. Do not install a package in this handoff. Keep stroke color explicit from approved tokens and keep a consistent stroke width matched to the reference.

| UI role | Lucide component name |
|---|---|
| Home tab | `House` |
| Trips tab | `BriefcaseBusiness` |
| Budget tab | `Layers2` |
| Profile tab | `UserRound` |
| Notifications | `Bell` |
| Back | `ArrowLeft` |
| More actions | `Ellipsis` |
| Disclosure / next | `ChevronRight` or `ArrowRight` |
| Calendar / dates | `CalendarDays` |
| Compact trip calendar | `Calendar` |
| Plan a Trip | `Plane` |
| Itinerary shortcut | `CalendarDays` |
| Expenses shortcut | `Wallet` (2026-12-05 Home revision; opens the Budget tab) |
| Travellers (Trip Overview) | `UsersRound` |
| Documents / passport-like document | `BookText` (Lucide has no exact passport glyph; this is a closer booklet-shaped approximation than a contact card) |
| Photo albums (Trip Overview, Photos screen) | `Images` (added 2026-12-06 for the album-link feature; no design exists, flag for confirmation) |
| Emergency card (Trip Overview) | `Phone` (added 2026-12-07 for the emergency card; no design exists, flag for confirmation) |
| Polls (Trip Overview, Polls screen) | `ListChecks` (added 2026-12-07 for the polls feature; no design exists, flag for confirmation) |
| Official source link (Documents, ready to go) | `ExternalLink` (added 2026-12-06; no design exists, flag for confirmation) |
| Trip checklist | `ClipboardCheck` |
| Wallet / budget | `Wallet` |
| Coins / remaining | `Coins` |
| Budget insight chart | `ChartNoAxesColumnIncreasing` |
| Plan B / sparkle | `Sparkles` |
| Breakfast | `Coffee` |
| Food | `Utensils` |
| Train | `TrainFront` |
| Hotel / rest | `BedDouble` |
| Mountain | `Mountain` |
| City/destination | no fixed Lucide mapping; use approved photo asset if supplied |
| Add Activity (Trip Overview quick action) | `MapPin` (added for Trip Overview; not in the original handoff conversation — flag for confirmation) |
| Invite Traveller (Trip Overview quick action) | `UserRoundPlus` (added for Trip Overview; not in the original handoff conversation — flag for confirmation) |
| Weather summary (Trip Overview) | `CloudSun` (added for Trip Overview; no weather icon was specified in the original handoff — flag for confirmation) |
| Destination field (Create Trip) | `MapPin` (reused from Trip Overview's Add Activity mapping above) |
| Date fields (all forms) | `Calendar` (reused, see "Compact trip calendar" above) |
| Time field (Activity form) | `Clock` (added for the time picker, user decision 2026-12-05) |
| Calendar previous month | `ChevronLeft` (added for the date picker, user decision 2026-12-04); next month reuses `ChevronRight` |
| Currency selector chevron (Create Trip) | `ChevronDown` (added for the approved Create Trip mockup, 2026-11-28; not in the original handoff conversation — flag for confirmation) |
| Flight activity (Itinerary) | `Plane` (activity kind `flight`, user decision 2026-12-03; reuses the Plan a Trip / Add Flight icon) |
| General activity (Itinerary) | `MapPin` (activity kind `activity`, user decision 2026-12-03; reuses the Add Activity icon) |
| Stay activity (Itinerary) | `BedDouble` (activity kind `hotel`, labelled "Stay" in the activity form) |
| Activity type picker chevron (Activity form) | `ChevronDown` (reused from Create Trip) |
| Checklist item, to do | `Circle` (added for the checklist, user decision 2026-12-03) |
| Checklist item, done | `CircleCheck` (added for the checklist, user decision 2026-12-03) |
| Listen tab | `Languages` (added for Tomo Listen, user decision 2026-12-24) |
| Microphone-on indicator (Listen) | `Mic` (added for Tomo Listen, 2026-12-24) |
| Pause listening (Listen) | `Pause` (added for Tomo Listen, 2026-12-24) |

Some screenshot glyphs may resemble other symbols or use custom strokes. Treat names above as implementation candidates, not pixel-perfect validation. Do not recreate screenshot destination photography or the Tomo wordmark as icon assets. No individual SVG files are supplied; use the installed Lucide registry.
