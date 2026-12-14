/**
 * What account deletion does. Shown in the app (Delete account screen) and on the public
 * deletion-request page (scripts/build-site.mjs), so both always say the same thing. Must match
 * supabase/migrations/20261203000500_account_deletion.sql and the privacy policy.
 */
export const ACCOUNT_DELETION_EFFECTS: readonly string[] = [
  'Your account, name and email address are deleted, and you are signed out.',
  'Places you added to your Trail Stamps are deleted.',
  'Trips you created that nobody else has joined are deleted, with their itinerary, expenses, checklist and documents.',
  'Trips you created that others have joined are handed to the member who joined first, so they keep them.',
  'Expenses and documents you added to shared trips stay with those trips, without your name.',
  'This can’t be undone.',
];
