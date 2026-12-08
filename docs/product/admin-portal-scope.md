# Tomo Command Centre: scope and architecture

**Status:** proposed 2026-12-07, revised 2026-12-08 (team roles, account controls, access rules), **not approved**. Nothing is built. Design preview (sample data): https://claude.ai/artifact/4oaUs7fYZ6h67fmEtZPe1V

**Prototype:** the chosen design ("Operational Briefing") is in [`admin/`](../../admin/README.md), with sample data only. It replaces the preview linked above and differs from the section names below (Home, Support, Users, Analytics, Finance, Controls, Team & access, Audit log).

## 1. The problem

One person has to run Tomo: notice faults, answer people, meet data requests, keep costs near zero and keep safety content current. Today none of that is visible. The app records no errors, has no way to report a problem, no usage figures and no remote switches.

**Design rule:** the portal tells the operator what needs doing. It is not a wall of charts. Anything that does not lead to a decision or an action is left out.

## 2. Sections

| Section | Question it answers | Contents |
|---|---|---|
| **People** | What can I do about this account? | Lookup by number or exact email; status; sign out everywhere, pause uploads and invites, suspend, export, delete. No trip content. |
| **Access** | Who can do what? | Team, invitations, second-factor status, editable role permissions. |
| **History** | Who did what, and why? | Append-only record of changes and email reveals. |
| **Today** | What needs me? | A short queue made by rules (error spike, request due, unanswered report, stale content, plan limit close). Each item has the reason and an action. Empty means "All clear". |
| **Pulse** | Are people travelling together on Tomo? | One headline number (shared trips in use per week), the trip funnel, return rate, feature use. |
| **Support** | Who needs help? | In-app reports with context attached, grouped by the same error; reply to one or all affected; account lookup; privacy requests with due dates. |
| **Money** | What does this cost, and when does that change? | Cost list, free-plan usage with a projected "full in N months". Later: AI spend and cap, revenue. |
| **Controls** | What can I change without a release? | Feature switches, banner, minimum app version, editable content with "last checked" dates, audit history. |

Everywhere: Ctrl+K to jump or act, keyboard navigation, usable on a phone.

### What makes it different

The parts exist in other tools; the value is having them joined for a one-person operation, on private travel data.

1. **A to-do list instead of a dashboard.** Health is stated in words; charts live one level down.
2. **One fault, one answer.** Reports and errors are grouped, so one reply and one switch handle everyone affected.
3. **Runway on free plans.** Shows when a bill will start, before it does.
4. **Safety content has an expiry.** Emergency numbers and entry links ask to be re-checked, ordered by upcoming trips.
5. **Privacy-blind by design.** The portal cannot read documents, medical or emergency details, expenses, trip names, itineraries, photos or invite links.

### Deliberately left out

Logging in as a user; browsing anyone's trips; marketing campaigns; A/B testing; a report builder; live chat; custom roles beyond the five below, and per-person permission exceptions (hard to reason about); revenue screens before there is revenue; a custom crash system for native crashes (Play Console provides these free).

## 3. Architecture

```
Tomo app ──► Supabase (same project, existing access rules)
                │  new: reports, error_events, daily_activity, app_config, content tables
                ▼
        admin_* database functions  (staff + second factor checked; writes audited)
                ▲
Command Centre (static web app, separate from the mobile bundle)
```

- **Front end:** `admin/` in this repository. Vite, React, TypeScript, Tailwind using `src/theme/tokens.json`; TanStack Query; no component-library dependency beyond accessible primitives. Not Expo web: this is a desktop tool and must not ship inside the app.
- **Hosting:** a free static host (Cloudflare Pages suggested; confirm current terms allow commercial use).
- **Data access:** the browser holds only the public key. Every read and write goes through a database function that checks a `staff` table and a second-factor session. No service-role key in the browser. Functions return counts or the minimum fields.
- **Audit:** every write and every email reveal is recorded; the log cannot be edited from the portal.
- **Server jobs:** scheduled database job for daily totals and the Today queue. An Edge Function only where a secret is needed (sending email replies).
- **Tests:** unit and screen tests in `admin/`; the access-rules check gains cases proving non-staff and staff-without-second-factor get nothing.

### Changes the mobile app needs

These must be in the **first public release**: an installed app cannot be switched or measured if it never asks.

1. "Report a problem" (message plus app version, phone, screen, last error).
2. Error logging for failed requests and crashes in app code, with no personal content.
3. One activity record per person per day (date, version, platform).
4. Read remote config at start: switches, banner, minimum version. If it cannot be read, the app behaves normally.

Items 2 and 3 are usage data. The privacy policy currently says the app collects none, so the **policy and the Play Data safety form must change first**.

## 3a. Roles, permissions and access rules

| Permission | Owner | Admin | Support | Finance | Viewer |
|---|:-:|:-:|:-:|:-:|:-:|
| Product figures | yes | yes | | yes | yes |
| Read reports, reply | yes | yes | yes | | |
| Look up accounts, reveal email | yes | yes | yes | | |
| Sign out, pause, suspend or delete accounts | yes | yes | | | |
| Export account data | yes | | | | |
| Costs | yes | yes | | yes | |
| Switches and content | yes | yes | | | |
| Audit log | yes | yes | | | |
| Team and roles | yes | | | | |

Revised 2026-12-08 when staff sign-in was built: where this document and the prototype differed, the stricter answer was taken. Roles are fixed in the database; there is no permission editor. Owners are added or removed only in the database.

**How it is enforced (in the database, not the screens):**

- New `admin` schema, not exposed to the app's API: `staff` (user, role, status), `role_permissions`, `audit_log`.
- One check, `admin.has_permission(key)`: active staff, a second-factor session (`aal2`) and the role holds the key. Deny by default.
- Row level security on every new table. Staff get **no** policies on trip tables, so they cannot read them even with a direct query.
- Row level security filters rows, not columns, so account data is returned only by narrow functions that choose the fields and mask email.
- Functions that act on accounts re-check the permission, require a reason and write the audit row in the same transaction.
- The audit table has no update or delete grant for any portal role. The database owner can still alter it.
- At least one active Owner must always exist. Staff cannot change their own role.

**Account controls need care:** suspension and sign-out go through an Edge Function using Supabase's admin API, and a token already issued stays valid until it expires, so suspension must also be checked in the app tables' access rules. Terms of service need a suspension clause. "Pause uploads and invites" needs new rules on those tables.

**Tests:** for each role, every function is called and must succeed or fail exactly as the table says; also non-staff, no second factor, disabled staff, and a direct read of trip tables.

## 4. Build order

Each step is approved separately. Migrations go to dev only after approval.

| Step | Delivers | Done when |
|---|---|---|
| **C0 App hooks** | The four mobile changes, tables, privacy wording | A test report, error and switch work end to end on a phone |
| **C1 Foundation** | Staff sign-in with second factor, roles and permissions, Access and History screens, app shell and components | Every role passes the permission tests; non-staff get nothing |
| **C2 Support, People + Today** | Inbox, grouping, replies, account controls, privacy requests, the queue | A report from the phone can be answered from the portal |
| **C3 Controls** | Switches, banner, minimum version | Flipping a switch changes an installed app |
| **C4 Pulse + Money** | Daily totals, funnel, cost list, limit projections | Figures match a hand count on dev |
| **C5 Content** | Emergency numbers, links, help and destinations editable, with offline fallback in the app | An edit reaches the app without a release |

Later, only when needed: AI usage and caps, revenue, a second staff role, a weekly email summary.

## 5. Running cost and open risks

- Portal itself: expected to be free at launch size.
- **Backups:** Supabase's free plan has, as far as known, no automatic backups and pauses idle projects. For real users, either pay for the Pro plan (about US$25 a month) or run a scheduled export. Check current terms before launch.
- Plan limits shown in the preview are from memory and must be verified; usage figures may need Supabase's management API.
- Email replies need a sending address and a mail provider; a domain is a small yearly cost. Until then, the portal opens a drafted email.
- One staff account is a single point of failure: keep second-factor recovery codes.

## 6. Decisions needed

1. Approve the design direction (or say what to change).
2. Is measuring usage acceptable (daily activity and errors, own database, no third party)?
3. Is "shared trips in use per week" the right headline number?
4. Are the five roles and their permissions right?
