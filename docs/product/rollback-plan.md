# Rollback plan

How to undo a bad release. Written 2026-12-04; Android launches first (user decision, same day). Nothing here has been rehearsed yet.

## Gaps to close before real users

| Gap | Effect today | Fix |
|---|---|---|
| **No production backups.** The free plan includes none | Deleted or corrupted data is gone | Upgrade to Pro before launch (daily backups, last 7 days) |
| **Manual export doesn't work on this machine.** `supabase db dump` needs Docker or Podman; neither is installed (tried against production 2026-12-04) | No fallback copy can be taken | Install Docker Desktop, then run the export below and test restoring it |
| **Uploaded documents aren't in database backups**, on any plan | A deleted file can't be restored | Accept and say so to users, or copy the `trip-documents` bucket elsewhere on a schedule |
| **No way to force an update** or switch a feature off from the server | A broken version keeps running until users update | Accept for Phase 1; keep releases small and staged |
| **No crash reporting** (provider deferred) | You learn of a bad release from reviews or reports | Watch Play Console's Android vitals after each release; choose a provider |

## First five minutes

1. **Stop the spread:** halt the Play rollout (below), and don't apply anything else to production.
2. **Decide what broke:** the app, the database, sign-in settings or the website. Each is rolled back separately.
3. **Is data being lost or exposed?** If someone can see data that isn't theirs, fix that first (a migration tightening the rule), even before the app fix.
4. Write down times, versions and what was changed.

## The Android app

An installed version can't be taken back. You stop others getting it, then ship a fixed one.

- **Release updates in stages** (Play Console → the release → staged rollout, e.g. 10% → 50% → 100% over a few days). The **first** release can't be staged, so use the closed test to shake it out.
- **Halt:** Play Console → release → Manage rollout → Halt rollout. People who already updated keep that version.
- **Fix forward:** `git revert <bad commit>` (or fix it), let CI pass, then
  ```
  npx eas-cli build --profile production --platform android
  npx eas-cli submit --profile production --platform android
  ```
  The build number increases automatically, which Play requires.
- **Make releases findable:** tag each one when you submit it, e.g. `git tag android-1.0.0-3 && git push origin android-1.0.0-3`.

## The database

- **Never edit or delete an applied migration.** Undo with a new migration, through the usual steps: dry run, apply to dev, `supabase/tests/access-rules-check.sql`, review, then production.
- **Keep old app versions working.** People update slowly, so a migration must not remove or rename anything the previous app version uses. Add first; remove only in a later release once old versions are gone.
- **Before any migration that drops or rewrites data:** take a backup (or confirm today's exists) and say in the review what would be lost.

### Restoring data

| Situation | What to do |
|---|---|
| Pro plan, serious damage | Dashboard → Database → Backups → restore. It restores the **whole project** to that point: everything since is lost, and it's unavailable while restoring |
| Free plan with an export | Restore the needed rows by hand from the export into a scratch project first, then copy across |
| Free plan, no export | Not recoverable |

Export (once Docker is installed; the files contain user data, so keep them private and out of git):

```
npx supabase db dump --remote=equpshtbwqugbyakopri -f prod-schema.sql
npx supabase db dump --remote=equpshtbwqugbyakopri --data-only --use-copy -f prod-data.sql
```

Do this before each production migration until the Pro plan is in place. Whether it includes everything needed to restore accounts has not been tested here: rehearse a restore into a scratch project before relying on it.

**Never delete the production project** as a way of resetting it: that removes its backups too.

## Sign-in and project settings

Settings declared in `supabase/config.toml` are in git. To undo a change: restore the earlier version of the file, check with `npx supabase config diff --remote=equpshtbwqugbyakopri`, then `config push` after reviewing. Settings changed by hand in the dashboard (providers, email) aren't in git: note the old value before changing one.

## If a secret leaks

The publishable key in the app is public by design. If a **secret** or service-role key, a database password or an access token leaks: revoke or rotate it in the Supabase dashboard immediately, then check logs for use. Removing it from git history is not enough; the repository is public.

## The website

Revert the commit, push, then run **Actions → Publish website** again. It publishes only when run by hand.

## Rehearse before launch

- [ ] Take a production export and restore it into a scratch project.
- [ ] Ship a closed-test update, halt its rollout, then ship a fix.
- [ ] Write one "undo" migration on dev from start to finish.
