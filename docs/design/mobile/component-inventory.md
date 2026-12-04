# Component inventory

Reusable components should follow the visual patterns in supplied reference screenshots and shared token file. Dimensions not explicitly approved remain reference-calibrated, not assumed.

| Component | Used on | Contract |
|---|---|---|
| Prava screen header | Home, Budget, Trip Overview | Brand wordmark is text treatment visible in reference, notification action where shown; never invent a logo file |
| Screen title block | Home, Itinerary, Budget | Heading plus optional descriptive subtitle |
| Phase 1 bottom navigation | All Phase 1 main screens | Four tabs: Home, Trips, Budget, Profile; active ivory pill; Explore deferred |
| Primary ivory summary card | Home, Itinerary, Budget | Ivory surface, dark text/icons, grouped financial or insight information |
| Dark trip card | Home, Budget | Destination, dates/status, optional progress/budget, disclosure affordance |
| Shortcut tile | Home | Icon, title, short helper label; four-tile group |
| Budget progress ring | Home, Itinerary, Budget | Percentage/spent label with accessible textual equivalent |
| Filter segmented control | Budget, Trip Overview (section switcher) | All Trips / Active / Upcoming / Completed as reference shows; on Budget, choosing one lists only matching trips (date-driven status; totals still cover all trips; "No <status> trips." when empty). On Trip Overview: Itinerary, Budget and Documents open those screens, Travellers is "Coming soon". User decisions 2026-12-04 |
| Itinerary day selector | Itinerary | Horizontal day/date choices; selected day uses ivory surface |
| Itinerary timeline item | Itinerary | Time, activity title, optional subtitle, icon well, disclosure; connected timeline |
| Contextual suggestion banner | Itinerary, Budget | Plan B or Budget Insight content; only using approved palette |
| Icon well | Multiple | Dark/tonal inset surface with Lucide outline icon; no decorative image generation |
| Divider | Multiple | Use approved border/divider tone; precise thickness from reference calibration |
| Button | Sign-in (new, no approved reference) | Ivory or dark+bordered surface, 48 dp touch target, 18 dp radius, opacity-only pressed/disabled/loading feedback; added for F7 auth, approved via chat 2026-11-21 |
| Text field | Sign-in (new, no approved reference) | Dark card surface, 1 dp border (white when `error` is set — no semantic error color exists in the token set), Inter label/body; added for F7 auth, approved via chat 2026-11-21 |
| Checklist screen | Trip checklist (new, no approved reference) | Create Trip style: title block, "x of y done" + ProgressBar, TextField + dark "Add to checklist" Button, one dark Card per item with a checkbox-role toggle (Circle / CircleCheck in ivory) and a "Remove" text action that needs a second tap ("Tap to remove"); done items use secondary text |
| Documents screen | Trip documents (new, no approved reference) | Create Trip style: title block, dark "Upload a document" Button with a "PDF or photo, up to 10 MB." caption; after picking, a dark Card with file name/size, a Name TextField, an ivory Upload Button and a Cancel text action; one dark Card per document (title, "PDF · 1.2 MB · Jun 1"), tap to open, uploader-only "Delete" text action needing a second tap |
| Invite screen | Invite travellers (new, no approved reference) | Create Trip style: title block, ivory "Create invite link" Button; then a dark Card with the selectable link and "Anyone with this link can join until <date>.", an ivory "Share invite link" Button (system share sheet) and a "Reset link" text action needing a second tap |
| Join screen | Join a trip (new, no approved reference) | Create Trip style: title block; an "Invite link" TextField only when pasting; ivory "Join trip" Button, or a "Sign in to join" Button with an explanatory line when signed out |
| Edit trip screen | Edit a trip, owner only (new, no approved reference) | The Create Trip form with title "Edit trip", pill "Save changes", and a dark "Delete trip" Button under the form. With expenses the currency chip is locked (no chevron) and the caption says why. Opened by Trip Overview's "…" (user decision 2026-12-04) |
| Delete trip screen | Confirm deleting a trip (new, no approved reference) | Create Trip style: title block, bulleted list of what is removed (and how many others lose access), ivory "Delete trip" and dark "Cancel" Buttons (user decision 2026-12-04) |
| "Coming soon" (unavailable) state | Notifications (Home, Trips, Budget, Profile), "…" (Itinerary; Trip Overview for non-owners), Plan B arrow, Home's Expenses shortcut, Travellers card and section-switcher entry | For features not built yet: dim with `provisional.unavailableOpacity` (0.6, same as Button disabled), mark it disabled for screen readers ("<name>, coming soon"), drop any chevron that implies navigation, keep real data visible, no new colors. Caption "Coming soon" where there is room (cards; on a shortcut tile it replaces the helper line); icon buttons and switcher entries are dimmed without a caption. Approved via chat 2026-12-03 and 2026-12-04 |
| Activity form | Add/edit itinerary activity (new, no approved reference) | Create Trip style (user decision 2026-12-03): header back arrow, title block, bold white labels, TextField, Create Trip's expand-in-place option list for the type picker, pill submit button; delete asks for a second tap inline (no dialog pattern exists yet) |
| Trip budget screen | Trip budget (new, no approved reference) | Create Trip style: title block, dark summary card (spent figure, ProgressBar, "of budget · % used"), owner-only "Edit budget" text action that opens an in-place TextField + Save/Cancel, "Expenses" SectionHeader with one dark Card per expense, "Add expense" dark Button |
| Expense form | Add/edit expense (new, no approved reference) | Same pattern as the activity form: amount (labelled with the trip currency), description, date, pill submit button, inline two-tap delete |
| "Add activity" button | Itinerary (real trips) | Existing dark `Button` below the timeline; only shown when the trip can be edited |
| Delete account screen | Delete account (new, no approved reference) | Create Trip style: title block, a plain bulleted list of what happens, a "Type DELETE to confirm" TextField, and a dark "Delete my account" Button disabled until DELETE is typed |
| Text action (text used as a button) | Sign-in, Forgot password, Trips, Create Trip, Trip budget, forms, Checklist, Documents, Invite, Profile | Unchanged look (Inter label text, usually secondary). Since 2026-12-04 `AppText` with `onPress` sits in the shared pressable at the 48 dp minimum touch height, vertically centred, and keeps that height while disabled (`onPress={undefined}`), so links are easy to hit and layouts don't jump. Adds some vertical space around these links on screens without an approved reference; no approved screen has one |
| Announced message | Every error/success message shown after an action, and TextField errors | `AnnouncedText`: looks exactly like `AppText`; screen readers speak it when it appears (polite live region on Android and web, explicit announcement on iOS). TextField also repeats its error as the input's hint. Added 2026-12-04 (accessibility audit) |
| Developer pages | `/design-system`, `/nativewind-spike` | Development builds only (`src/lib/devOnly.tsx`); in production builds their URLs redirect to Home. User decision 2026-12-04 |
| Sign-out button | Profile (placeholder) | Existing dark `Button`, label "Sign out"; the only Profile content until Profile has an approved design. Approved via chat 2026-12-03 |

Phase 1 destinations, data and click behavior beyond explicit reference labels require product confirmation. See individual specs and `interaction-navigation.md`.
