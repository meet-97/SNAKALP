# SNAKALP Phase 9 — Admin Foundation

This package adds the first secure admin workspace on top of the supplied Phase 8 source snapshot.

## Included
- `/admin` server page protected by `requireRole(['admin'])`.
- Server actions that repeat the admin role check and call admin-only database RPCs.
- Overview counts for creators, brands, published creators, briefs, invitations and conversations.
- Creator verification queue with approve/reject and review notes.
- Profile report moderation queue with reviewing/resolved/dismissed outcomes.
- Read-only account and username directory.
- Admin audit log for verification and report decisions.
- Creator Studio verification request form.
- SQL migration: `docs/database/phase9-admin.sql`.

## Apply in this order

1. Back up the Supabase project/database before schema changes.
2. In Supabase SQL Editor, run `docs/database/phase9-admin.sql` once. It is designed to be re-runnable.
3. Copy the package's `src` folder over your project `src` folder, and copy `docs/PROJECT_CONTEXT.md` over the existing file.
4. Restart the local app:
   ```powershell
   npm run dev
   ```
5. Test a creator account: open `/studio`, submit a verification request.
6. Sign in using the dedicated admin email/password and open `/admin`. The verification request should appear.
7. Approve/reject it, then check the audit log.

## Creating the dedicated admin account

Do not share the password with ChatGPT or put it in project files.

1. Open SNAKALP `/login`.
2. Sign up with the dedicated admin email address and a new password chosen privately by you. Temporarily choose **Creator** as the signup role. This uses the existing supported signup flow and creates the matching `profiles` row.
3. Confirm the account if email confirmation is enabled, then sign out.
4. In Supabase SQL Editor, find the account UUID in `public.profiles` using the dedicated email only if you have an email column in your own schema; otherwise copy the UUID from Supabase Authentication → Users.
5. Run this SQL, replacing only the UUID:
   ```sql
   update public.profiles
   set role = 'admin'
   where id = 'YOUR-AUTH-USER-UUID';
   ```
6. Confirm exactly one row was updated. Sign in again with the dedicated admin email/password and open `/admin`.

The public signup form still offers only brand/creator. The temporary creator role is overwritten by your manual database promotion. Never add an admin option to public signup. Never choose or share the password in chat.

## Security model

- The `/admin` page and its server actions use server-side `requireRole(['admin'])`.
- Admin data and writes are exposed through SECURITY DEFINER RPCs that independently check `profiles.role = 'admin'`.
- Verification, report and audit tables have RLS enabled and direct anon/authenticated table grants revoked.
- No service-role key is used in browser code.

## Known limitations — not yet complete
- Report queue currently has a database submission RPC but no report button in the public UI.
- Account suspension/restore is intentionally not included. It must also enforce suspension across auth/session access, not just hide an account in the UI.
- Moderation currently handles profile reports, not message or portfolio-media takedowns.
- Account directory is read-only; username review is not an editable flag workflow.
- Analytics are current aggregate counts, not historical charts.
- No full dependency-backed build/typecheck has been run in this environment. Run the commands below locally:
  ```powershell
  npx tsc --noEmit
  npm run build
  ```

If any SQL statement fails, stop and send the complete error text before trying to patch the database manually.
