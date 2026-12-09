# Tomo Command Centre · clickable prototype

This prototype uses the selected **Operational Briefing** direction. Its product rule is simple: every surface should help an operator make a decision, complete a task, reduce risk, or understand service health. Empty space is intentional; empty placeholder widgets are not.

## Run locally

1. Install Node.js 22 or later.
2. From the `admin/` folder of this repository, run `npm ci`.
3. Run `npm run dev` and open the local address Vite prints.

## Staff sign-in (live mode)

Copy `.env.example` to `.env.local` and fill in the project's URL and **public** key. The portal then asks staff to sign in with their Tomo email and password, followed by a code from an authenticator app. **Home**, **Support**, **Controls**, **Team & access** and **Audit log** show real data (migrations `20261217000000` and `20261218000000`); Users, Analytics and Finance are still sample data and say so. Home lists open reports, crashes seen in the last two days, failing requests that reached three or more people, and anything paused, bannered or version-blocked (`src/live/attention.ts`, tested by `npm test`). Replies open your own email program; the portal sends nothing. Switches do not turn themselves back on; only the banner can have an end time. Without `.env.local` the portal is the sample demo described below.

Access is enforced by the database (`supabase/migrations/20261217000000_admin_staff_access.sql`), not by these screens. The session ends when the tab closes.

**First owner.** The portal cannot create one. Sign up in the Tomo app, then run this once in the Supabase SQL editor with your own address, and set up the authenticator straight away:

```sql
insert into admin.staff (user_id, role)
select id, 'owner' from auth.users where email = 'beyond.plan.official@gmail.com';
```

A Google-only account has no password: set one with "Forgot password" in the app. If the authenticator is lost, delete the factor under Authentication in the Supabase dashboard.

## Prototype interactions

- Navigate between Home, Support, Users, Analytics, Finance, Controls, Team & access, and Audit log.
- **Ctrl+K** opens pages and actions the current role is allowed to use.
- **Preview as** changes navigation, Home items and buttons. It follows the permission matrix, including your edits to it.
- Sensitive actions show who is affected, require a reason and add a before/after audit event.
- Switch changes can undo themselves after 30 minutes (while the page stays open).
- **State** (top right of each page) cycles through ready, loading, empty and error.

## Code layout

- `src/sample.ts` all sample data and the permission model
- `src/ui.tsx` shared components, confirm dialog, command palette
- `src/App.tsx` shell, navigation and shared state
- `src/pages/` the screens

This is a separate web app. The mobile app’s type check, lint, tests and bundler ignore this folder.

## Not built on purpose

Globe or user map, revenue and AI cost screens (neither exists yet), a notification centre, account risk scores, trip-content views, impersonation, marketing automation, A/B testing.

## Product value test and solo-operator time savers

Every screen exists to support a decision or task: detect an issue before it interrupts groups, resolve a repeated report once, understand where groups stop collaborating, intervene before a free allowance is exhausted, keep critical guidance current, give staff only the access they need, or explain a sensitive change later. If a widget cannot answer “what should I do next?” it should not ship.

Three time-saving ideas represented in the direction:

1. **Fault clusters with shared replies:** collapse duplicate error reports using app version, device class and error code; reply once to everyone affected or privately to one reporter.
2. **Limit runway with a next action:** forecast when each free allowance may be reached and show which resource is closest, so the operator reviews one meaningful constraint rather than checking several provider dashboards.
3. **Review-due content queue:** surface emergency and travel guidance by its last-checked date, keeping review work tied to user trust instead of sending a broad reminder.

## Safety and implementation boundary

This is a front-end prototype. Its sample actions and role preview are not authentication, authorization, or data enforcement. Production must use server-verified roles and database policies (including RLS), with aggregate-only data contracts. Never query or expose trip content, expenses, documents, photos, or medical details to admin roles. Email reveal, export, deletion, suspension, and other consequential actions need audited server-side handlers. Sample data is fictional and kept in browser memory only.

The prototype intentionally has no trip-content view, user impersonation, marketing automation, or A/B testing. Finance has no revenue or AI sections until those exist.
