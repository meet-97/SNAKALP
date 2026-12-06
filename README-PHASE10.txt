SNAKALP — Phase 10: Admin Account Safety

WHAT THIS PACKAGE ADDS
- Admin is removed from creator Studio and brand brief-posting surfaces. The Navbar, command palette, Home page, Studio route, Briefs route and Brief Wizard all enforce the role separation.
- Admin account safety actions: warning, indefinite suspension, temporary ban (1 hour to 365 days), and restore.
- Account status is enforced in the Next.js proxy, server-side auth guards, restrictive database RLS policies and database triggers protecting SECURITY DEFINER write paths.
- Creator public profiles now have a Report profile action that feeds the admin moderation queue.
- Admin dashboard now has search/filter, clearer queues, account status, deletion queue and audit history.
- Permanent deletion requires the admin's current password and typing DELETE. The target account is restricted immediately, but Auth deletion is scheduled no earlier than 24 hours later.
- A Vercel Cron endpoint processes due deletion requests with a server-only Supabase service-role key. The schedule is daily, so deletion may happen later than 24 hours (never earlier).
- Chat composer focus styling was tightened to remove the extra rectangular outline around the textarea.

IMPORTANT SECURITY / DEPLOYMENT REQUIREMENTS
1. Back up Supabase before running the migration.
2. Run docs/database/phase10-account-safety.sql AFTER the Phase 9 admin migration.
3. Add these server-only environment variables:
   SUPABASE_SERVICE_ROLE_KEY = the Supabase service_role key (never NEXT_PUBLIC_)
   CRON_SECRET = a long random secret used by Vercel Cron
4. Add both variables to the Vercel project (Preview and Production) and local .env.local if testing the cron route locally. Never commit .env.local.
5. The root vercel.json schedules /api/cron/process-account-deletions daily at 00:00 UTC. Redeploy after adding the environment variables.
6. Vercel Cron sends Authorization: Bearer <CRON_SECRET>. The endpoint rejects requests without the matching secret.

APPLY THE CODE
- Merge the package's src/ and docs/ folders into the existing project, and place vercel.json in the project root.
- Do not replace the whole project with this focused package.
- Install dependencies using the existing package-lock.json: npm ci
- Run: npx tsc --noEmit
- Run: npm run build
- Run: npm run dev

TEST WITH TEST ACCOUNTS FIRST
A. Sign in as admin:
   - Admin should see Admin, but not Studio or Briefs/New brief in the Navbar or command palette.
   - Visiting /studio, /briefs or /briefs/new directly should redirect away.
B. Sign in as a creator/brand test account:
   - Submit a report from a creator's public profile.
   - Confirm the report appears in Admin > Reports and can be reviewed/resolved/dismissed.
C. Account moderation:
   - Issue a warning; the account should remain usable and receive an account-warning notification.
   - Suspend a test account; it should be redirected to /account-restricted and database-backed authenticated access should be denied.
   - Apply a temporary ban; verify it remains restricted until its expiry. An expired temporary ban regains access automatically; the status label may still say suspended until an admin restores it.
   - Restore a suspended test account.
D. Delayed deletion:
   - Use a disposable test account only.
   - Schedule deletion, enter the admin password, and type DELETE.
   - Confirm the target account immediately reaches /account-restricted and appears in the deletion queue.
   - Cancel it before the grace period ends and confirm the account becomes active again.
   - Only after a disposable account has passed the 24-hour grace period should the cron endpoint be tested for actual deletion.

NOTES / LIMITS
- Permanent deletion removes the Supabase Auth user; related records may be deleted by existing foreign-key cascades. This cannot be undone after processing.
- The scheduled cron runs once per day, so the 24 hours is a minimum grace period, not an exact deletion timestamp.
- The service-role key is used only by the server-side cron route. Never expose it to client components or commit it.
- This adds profile reporting, but not message-level or individual portfolio-item reporting yet.
- No real-time/push notifications, chat attachments, typing indicators or read receipts are added in this phase.
- Historical analytics/time-series, export and pagination remain future improvements.
- SQL has not been executed against the live Supabase project in this development environment. The owner must apply it and share the complete SQL error output if Supabase reports one.
- A syntax transpilation check was performed. Full TypeScript/build and browser/database tests must be completed locally after applying the package.


PHASE 10 FOLLOW-UP — ADMIN ANNOUNCEMENTS & VERIFICATION PRIORITY

After the main Phase 10 migration, run docs/database/phase10-admin-messaging-verification.sql.

Admin Console now includes a Messages section. Admin can send an in-app announcement to all active users, creators only, or brands only. Creator-specific filters can restrict the audience to officially verified creators and/or creators with published profiles. Admin accounts, suspended accounts and pending-deletion accounts are excluded. The message appears in the existing notification bell; it does not open a private conversation. The server calculates the true recipient count at send time. The dashboard estimate is based on the latest 200 account rows loaded for the account directory.

Officially approved creators receive a separate “SNAKALP verified” badge. The default rating sort gives them a small +0.15 rating-equivalent ranking nudge; it does not override other explicit sort modes such as price or completed projects.
