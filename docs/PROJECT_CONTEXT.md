# SNAKALP - Project Context (master handoff file)

Version: v6 | Last updated: 2026-12-06
Keep this file in the repo as `docs/PROJECT_CONTEXT.md`. It is the single source of truth for any new AI chat.
NEVER write passwords, API keys or the contents of `.env.local` in this file.

## 0. How to start a NEW chat (read this first)

What carries over and what does not:
- A new chat in the same Claude Project does NOT remember the old conversation. It only sees: (a) the Project's saved memory notes (short facts), (b) files you attach, (c) what you paste.
- So to continue "as if nothing changed", do ALL of these:
  1. Attach this whole file (or add it to the Project's files so every chat can see it).
  2. Attach a fresh code zip from the owner's computer (committed files only; `.env.local` is left out automatically):
     `git archive --format=zip --output=..\snakalp-code.zip HEAD`
  3. Paste the START PROMPT from Section 14.
  4. At the end of every chat say: "update the context file". Replace `docs/PROJECT_CONTEXT.md`, commit and push.
- If code was delivered as zips in the old chat but not yet applied, ask the owner to apply them first, or re-create them.

## 1. About the owner and how to work with them

- Beginner with Git, Next.js and databases. Wants to LEARN while building, not just copy code. Explain the "why" of each command and file.
- Simple words. Do not guess or invent. If unsure, ask ALL questions in ONE batch with a recommended default for each.
- Give complete files with exact paths. Small steps: What -> Why -> Code -> Try it.
- Windows 11, PowerShell, VS Code. Quote paths with brackets in PowerShell: `"src/app/creator/[id]/page.tsx"`.
- Works on the branch `feature/auth` (not merged to `main` yet). `main` is what Vercel serves live. Use `git pull --no-rebase --no-edit origin <branch>` before pushing.
- Wants a premium, memorable UI that proves what can be built with AI. Dislikes generic, simple, blank-space designs. Wants real actions on every page, not just pretty screens.
- A previous admin password was typed in a chat. Treat it as exposed; never use it. The new admin password is chosen by the owner and kept only in Supabase.
- The assistant cannot see the browser. Ask for screenshots and exact error text.

## 2. The product and decisions (locked unless the owner changes them)

SNAKALP is an AI-native marketplace connecting AI content creators with brands and agencies. Origin: Kampus.VC "AI Content Creator Marketplace" hackathon (over). Now built as a real working model; not earning money yet.

Differentiators: Proof-of-Workflow (model, seed, sampler, CFG, LoRAs, licence per work), AI-stack matching with a match score, commercial-use clarity and licence-conflict warnings, verification signals, AI brief builder.

Marketplace model (owner decision):
- Brands post briefs and shortlist creators. Creators do NOT browse or apply to briefs.
- Shortlisting sends the creator an invitation notification. After the creator accepts, both talk in an in-platform chat with MASKED identities (no real names, no contact details), so the platform's brokerage fee from both sides is not bypassed.
- Real names stay private. Each creator picks a unique username; only the username is public.
- Creators see the brand's category and brief details first; the brand name is revealed after accepting.
- Fee model not decided yet: store as an adjustable setting. Payments and escrow are planned later.
- Guests can browse (guest mode); sign-up is required to shortlist persistently, post briefs, edit a profile.
- Roles: brand (agencies are brands), creator, admin (owner only, set by hand in the database).

## 3. Current state

Live: Vercel Hobby (link like `snakalp-tau.vercel.app`, owner may rename). Repo `github.com/anshgupta917235-oss/SNAKALP`. Supabase project created (free plan; pauses after 7 days of inactivity).

Built and working (delivered as zips; owner confirmed earlier steps work):
- Supabase connected (`src/lib/supabase/client.ts`, `server.ts`, `src/proxy.ts`).
- Database Step 2 (run): `profiles` table (id, role, display_name, avatar_url, company_name, created_at), RLS, trigger `handle_new_user`, function `set_my_role`.
- Auth: email sign-up/in, Google sign-in, sign out, role choice page `/welcome`, guest mode cookie `snakalp_guest`, gate in the proxy (signed-out and non-guest visitors go to `/login`; `/api/*` needs sign-in), `getCurrentUser()` / `requireUser()` / `requireRole()` in `src/lib/auth.ts`.
- Login page `/login`: Brand/Creator switch, animated 3D "Node Studio" scenes, Sign in / Sign up tabs, Google button, Continue as guest.
- New light design system and shell: navbar (role-aware links, Ctrl K command palette, notification bell with SAMPLE data, user menu, sign out).
- Home `/` (role-aware dashboard; guest hero), Discover `/discover` (sticky filter bar with popovers, quick filters, grid/list, sort, Compare up to 3, Quick view drawer, Save to shortlist), Proof Feed masonry, brief wizard `/briefs/new` (4 steps, AI idea box, live matches panel). Phase 6d rebuilds `/briefs`, `/creator/[id]`, and `WorkflowModal` in the new design.
- Creator Studio `/studio` (Step 7a code delivered): username with live availability check, headline, bio, links to work on other platforms as premium cards, live preview of the public card. REQUIRES the Step 7a SQL to be run in Supabase first (the page shows a notice if not).

Remaining mock or incomplete areas: home dashboard sample metrics and profile views; notification refresh is manual/on-open (no realtime or push); creator portfolio media is currently added by HTTPS URL (Supabase Storage upload is not yet wired); Compare selection remains browser-session state. Creator discovery, portfolio records, briefs, saved creators, notifications, creator verification review and profile-report moderation are connected to Supabase.

## 3A. Phase 8 refinements (2026-12-06)

- Creator accounts can browse public creators, but the Save creator and Compare controls are brand-only. The creator profile page's "Build your shortlist" panel is also brand-only. The saved-creators server actions already enforce brand role; the workspace now loads the signed-in role and hides/guards these client controls.
- Creator invitations show the complete project brief: description, deliverable, style tags, aspect ratio, required tools, required skills, budget, deadline and commercial-use requirements.
- Brand identity remains masked for pending and declined invitations. After acceptance, the creator can see the brand name.
- Database privacy hardening revokes table-level SELECT on `public.briefs` from `PUBLIC`, `anon` and `authenticated`, then grants authenticated users SELECT only on non-private brief columns. The `brand_name` column is exposed through `get_visible_brief_brand_names(uuid[])` only to the owning brand or a creator whose invitation is accepted.
- The brief server actions must not use `select('*')` or request `brand_name` directly. They fetch the permitted brief columns and use the guarded RPC for the brand's own brief labels.
- Invitations now use staggered entrance/exit animations, animated status/progress treatments and more prominent accept/pass actions. Chat bubbles animate into view, the thread scrolls to the newest message, the composer sends on Enter (Shift+Enter inserts a newline), and a sending indicator appears. These are UI animations; realtime transport/push notifications are not included.
- Apply the updated `docs/database/phase8-invitations-messaging.sql` after the Phase 8 migration. It is safe to re-run and includes the additional `briefs` column-grant and brand-name RPC hardening.



## 3B. Phase 9 admin foundation (2026-12-06)

- Admin login decision: dedicated email/password through Supabase Auth. The owner creates the Auth user and manually sets `profiles.role = 'admin'`; public signup must never offer admin as a role. Never store or request the admin password in code/chat/context.
- Added `/admin`, guarded with `requireRole(['admin'])` inside a Suspense boundary.
- Added `docs/database/phase9-admin.sql`: verification request storage, content profile reports, admin audit log, creator verification request RPC, report submission RPC, admin dashboard read RPC, verification review RPC and report review RPC. All admin RPCs check the authenticated profile's `admin` role; sensitive tables have RLS enabled and direct client grants revoked.
- Added admin dashboard overview metrics, pending creator verification review, open report moderation, read-only account/username directory, and audit log.
- Creator Studio now includes a verification request action. It submits evidence notes through the database RPC.
- Phase 9 was the initial admin foundation. Phase 10 extends it with account moderation, delayed deletion, profile reporting and role separation; see Section 3C. Message-level/portfolio-item moderation, pagination/export and historical analytics remain incomplete.

## 3C. Phase 10 admin account safety (2026-12-06)

- Admin accounts are a separate workspace. Admin is removed from the Studio and brief-posting Navbar links, command palette actions and Home dashboard. `/studio` and `/briefs` are server-gated to creator and brand roles respectively; Studio server actions also resolve only creator accounts. Brief creation server actions already enforce brand-only access.
- `docs/database/phase10-account-safety.sql` adds profile account state, warning counts, moderation event history and delayed deletion requests. It adds restrictive RLS policies and an actor guard trigger to stop suspended/pending-deletion users from reading/writing authenticated marketplace tables or bypassing restrictions through existing SECURITY DEFINER write RPCs. The guarded brand-name RPC also checks account status.
- Admin actions: warning, indefinite suspension, temporary ban (1 hour–365 days), restore. Warning creates an in-app notification; suspension/ban blocks normal app routes and authenticated database access. Temporary bans expire automatically for access checks; an admin may use Restore to clear the displayed status. Admin accounts cannot be suspended/deleted through this UI, and admins cannot moderate their own account.
- Public creator pages now include Report profile; reports feed the Admin > Reports queue. Message-level and individual portfolio-item reporting are not yet included.
- Permanent deletion requires re-entering the current admin password through Supabase Auth and typing `DELETE`. The password is never stored. The target account is immediately put into `pending_deletion` and blocked. The database schedules Auth-user deletion no earlier than 24 hours later. Admins can cancel a scheduled request before processing. Admin accounts cannot be deleted through this UI.
- Actual Auth deletion is performed only by `src/app/api/cron/process-account-deletions/route.ts` using `SUPABASE_SERVICE_ROLE_KEY`, which is server-only. `vercel.json` schedules it daily at 00:00 UTC; therefore 24 hours is a minimum grace period and deletion may occur later. `CRON_SECRET` protects the endpoint. Configure both secrets in local/Vercel environments; never put either in frontend code or Git.
- The Chat composer textarea now explicitly removes its extra focus outline while preserving the rounded focus treatment on the parent composer.
- Apply `docs/database/phase10-account-safety.sql` after Phase 9. Back up the database first. This migration has not been executed against the live Supabase project in this environment.
- Verification here: TypeScript transpilation passed for all changed TS/TSX files. A full `tsc --noEmit` could not be verified because this source snapshot has no `node_modules`; diagnostics were dominated by missing Next/React/Supabase packages. No production build, live SQL execution, browser test or cron execution was performed. The owner must run local checks and test with disposable accounts before committing/deploying.
- Remaining limitations: no message/portfolio-specific reports, no realtime/push notifications, attachments, typing/read receipts, historical analytics/time-series, export or pagination.

## 4. Tech stack

Next.js 16.4.0 (App Router, Turbopack), React 19.3.0, TypeScript 5, Tailwind CSS 4, ESLint 9. Packages added: `@supabase/supabase-js`, `@supabase/ssr`, `lucide-react`, `motion` (import from `motion/react`), `sonner`, `cmdk`. Fonts (Fraunces, Inter, JetBrains Mono) load from Google Fonts via `<link>` in `layout.tsx`.
`next.config.ts` has Cache Components and Partial Prefetching enabled, and a Turbopack rule using `@tailwindcss/turbopack`. A `postcss.config.mjs` and `@tailwindcss/postcss` were also added; the owner's local site is styled and working.

## 5. Gotchas (learned the hard way)

1. Tailwind: `src/app/globals.css` MUST start with `@import "tailwindcss";`. Without it the site is unstyled.
2. Cache Components: anything reading request data (cookies, `usePathname`, `useParams`, `useSearchParams`, server pages calling `getCurrentUser`) must be inside `<Suspense>`. `layout.tsx` wraps `NavbarWithUser` and `CommandPalette` in Suspense; pages wrap their async loaders in Suspense. `useSearchParams` also makes a page render empty on the server: use `useSyncExternalStore` or read the URL another way (the login page does this).
3. Next 16 renamed `middleware.ts` to `proxy.ts` (export function `proxy`). Use `getClaims()` on the server, never `getSession()`.
4. Redirects sent from the proxy must copy the refreshed Supabase cookies.
5. Phase 6d removes the temporary theme bridge from `globals.css`. Remaining legacy-looking helper components should use the current design tokens or explicit semantic utility colors; do not reintroduce a global palette remap.
6. Old pages `/briefs` and `/creator/[id]` get their container from `briefs/layout.tsx` and `creator/[id]/layout.tsx`.
7. `npm run dev` may ask about upgrading: choose skip. Do not run `npm audit fix --force`.
8. Windows: `git add` paths with brackets need quotes. After replacing files from a zip, extract to Desktop and copy the `src` folder over the project.
9. The assistant's sandbox can be reset mid-chat; always package deliverables into `/mnt/user-data/outputs` as soon as they work.
10. Supabase free plan: pauses after 7 days idle; no backups. Plan upgrade or a keep-alive before real users.

## 6. Folder map (as built)

```text
src/
  proxy.ts
  app/
    layout.tsx, globals.css, page.tsx (Home)
    discover/page.tsx
    login/page.tsx            welcome/page.tsx
    briefs/layout.tsx, page.tsx (old)   briefs/new/page.tsx
    creator/[id]/layout.tsx, page.tsx (old)
    studio/layout.tsx, page.tsx, actions.ts
    auth/actions.ts, auth/callback/route.ts
    api/brief-builder/route.ts
  components/
    Navbar.tsx, NavbarWithUser.tsx, CommandPalette.tsx
    CreatorCard.tsx, QuickViewDrawer.tsx, CompareDrawer.tsx, FilterBar.tsx
    HeroProcess.tsx, ToolTicker.tsx, BriefWizard.tsx
    WorkflowModal.tsx (old), VerificationBadges.tsx, EmptyState.tsx, BriefTracker.tsx
    home/HomeView.tsx
    auth/ (LoginExperience, AuthCard, ModeSwitch, SceneStage, CreatorScene, BrandScene, SubmitButton, theme.ts)
    studio/ (StudioEditor.tsx, LinkCard.tsx)
  context/ AppContext.tsx (briefs, in memory)   WorkspaceContext.tsx (shortlist + compare)
  data/ mockCreators.ts, mockBriefs.ts, options.ts
  lib/ auth.ts, studio.ts, links.ts, filters.ts, format.ts, briefBuilderFallback.ts, supabase/{client,server}.ts
  types/index.ts   (master data contract v2)
```

## 7. Data contract and engineering rules

- `src/types/index.ts` is the contract (Rulebook v2): `AITool`, `MediaType`, `Skill`, `Specialization`, `StyleTag`, `AspectRatio`, `UsageChannel`, `Territory`, `LicenseType`, `BriefStatus` (open, shortlisted, in_progress, revision, delivered), `WorkflowMetadata`, `PortfolioItem`, `VerificationSignals`, `Creator` (has `handle`; real `name` must never be shown publicly), `ProjectBrief`, `BriefDraft`, `CreatorFilters`, `MatchResult`.
- Never invent alternative field names (use `toolsUsed`, not `ai_tools`). Option lists come from `src/data/options.ts`; money via `formatMoney()`.
- Match score = 0.5 tools + 0.3 skills + 0.1 content type + 0.1 verification (0-100); `licenseConflict` is a warning.
- Use plain `<img>`, not `next/image`. Mark client files with `'use client'`.
- No secrets in code. Public Supabase vars start with `NEXT_PUBLIC_`; never a secret key.

## 8. Database (Supabase)

Run in the Supabase SQL Editor. Step 2 and Step 7a have been executed. Phase 7B marketplace migration has also been reported executed; owner confirmed the five table index sets in Supabase.
Step 7a adds: `profiles.username` (unique ignoring case, format `^[a-z][a-z0-9._]{2,19}$`), `headline`, `bio`, `username_changed_at`; table `username_history`; functions `username_available()` and `set_my_username()` (rules: format, reserved words, no contact/platform words, must not match real name or email name, one change per 30 days, unique); table `creator_links` (work platforms only: youtube, vimeo, behance, artstation, dribbble, civitai, github, huggingface; https only; domain must match kind; max 6 via trigger; owner-only RLS).
Rules: RLS on every table; users edit only their own rows; `role` can never be edited directly; admin is set by SQL: `update public.profiles set role = 'admin' where id = '<user id>';`.
Real name = `profiles.display_name` (private; copied from sign-up). Public identity = `username`.

## 9. Auth flow summary

Sign-up passes `role`, `full_name`, `company_name` as metadata; a trigger creates the profile (only brand or creator accepted). Google users without a role pick one on `/welcome` (`set_my_role`, once). Callback route `/auth/callback` applies a `pending_role` cookie. Supabase settings needed: Google provider (Client ID/Secret), redirect URLs (`http://localhost:3000/**`, later the live URL), email confirmation OFF while developing (turn ON before launch).

## 10. Design language

Cream paper `#f4efe6`, card `#fbf8f2`, ink `#14110f`, vermilion `#e8431a`, lime `#d4ff3a`, ultramarine `#2b3cff`. Fraunces display (tight, italic accents), Inter body, JetBrains Mono labels. Signature motifs: workflow nodes and dashed wires, hover-to-reveal proof, rotating "verified" seal, ticker band. Role accents: creators vermilion/orange, brands indigo/ultramarine. Utilities: `bg-paper`, `bg-card`, `text-ink`, `text-muted`, `text-vermilion`, `bg-lime`, `font-display`, `font-mono`; animations `anim-float`, `anim-dash`, `anim-rise`, `anim-marquee`, `anim-spin-slow`. Respect reduced motion.

## 11. Git and daily commands (PowerShell, inside the project folder)

```text
git status
git add <paths>
git commit -m "feat: message"
git pull --no-rebase --no-edit origin feature/auth
git push origin feature/auth
npm run dev        (keep it running; use a second terminal for git)
npx tsc --noEmit   (must print nothing)
npm run build      (before merging or deploying)
```
Merge to live later: open a Pull Request from `feature/auth` into `main` on GitHub, check the Vercel preview first.

## 12. Environment variables (names only)

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only; required by Phase 10 deletion cron; never expose with `NEXT_PUBLIC_`), `CRON_SECRET` (server-only; protects the scheduled deletion endpoint), optional `ANTHROPIC_API_KEY` (server only), optional `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`). Set them in `.env.local` and in Vercel (Production AND Preview). Never commit `.env.local` or any secret values.

## 13. Roadmap and open items

Phases 6c/6d, 7B, 8 and the Phase 9 admin foundation are applied in the current working branch. Phase 10 account safety is the next database migration to apply.

Phase 6d implementation notes:
- `/creator/[id]` uses the cream/ink/vermilion/lime design system, retains portfolio grouping and shortlist action, and displays the public `handle` rather than the private `Creator.name`.
- `WorkflowModal` keeps Escape-to-close, body scroll locking, focus on close, copy-seed feedback, workflow metadata, and licence details; it is restyled as a Proof-of-Workflow drawer.
- `/briefs` keeps the in-memory brief list, status progression, matching, shortlist/assign actions, and `BriefModal` entry point while restyling the pipeline and match cards.
- The temporary Tailwind theme bridge has been removed from `globals.css`; old slate/violet palette utility usage in the source was migrated to design tokens or explicit semantic colors.
- Verification so far: TypeScript/TSX syntax transpilation completed for all 59 source files with no syntax errors. A full dependency-backed `tsc` and Next build were not run because `npm ci` could not complete in this environment. Owner must run the normal local checks after applying the zip.
Phase 7B: public creator discovery, creator portfolio CRUD, public creator profiles, brief persistence and saved creators. Direct media uploads and portfolio edit-in-place remain follow-up work; current portfolio items use HTTPS media URLs.
Phase 8: invitations (pending, accepted, declined), notifications (real), masked chat (conversations, messages; block emails/phones in messages; admin audit access disclosed in terms), brief wizard hooked to the database, shortlist board (drag and drop).
Phase 9: admin foundation. Phase 10 adds the account-safety controls described below.
Phase 11: payments, fee setting and escrow; launch readiness: email confirmation ON, live URLs in Google and Supabase, Privacy Policy and Terms pages, error pages, backups/plan upgrade, delete test users, custom domain.

Open decisions for the owner: (1) link policy: only work platforms are allowed in creator links (social and messaging apps are excluded to protect the fee); confirm or change in `src/lib/links.ts` and the SQL constraint. (2) Which apps' look the owner wants to match (asked, not answered). (3) Fee percentage and when it is charged. (4) Live URL name. (5) Pull the notification bell and dashboard "Sample data" tiles into real data in Phase 8.
Owner to-do for Phase 10: back up Supabase; run `phase10-account-safety.sql` after Phase 9; configure `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` in local/Vercel environments; apply the Phase 10 code package; run `npm ci`, `npx tsc --noEmit` and `npm run build`; test admin/brand/creator flows and delayed deletion using disposable accounts; only then commit and push `feature/auth` and review the Vercel preview before merging to `main`.

## 14. START PROMPT (paste in a new chat; change only the goal line)

```text
I am continuing the SNAKALP project. First read the attached PROJECT_CONTEXT.md completely and look at the attached code zip.
Today's goal: <one goal, for example: rebuild the creator profile page and Proof-of-Workflow modal in the new design>.
Rules: simple words, teach me the why (What -> Why -> Code -> Try it), small steps, do not guess or invent, complete files with exact paths, Windows PowerShell commands, and ask me ALL questions in one batch with recommended defaults before you start.
Never put secrets in files. I cannot show you the browser, so I will send screenshots and exact error text.
At the end, update PROJECT_CONTEXT.md.
```

## Phase 7B frontend integration update (2026-12-03)

- The Phase 7B marketplace migration was reported executed by the owner; indexes for `creator_public_profiles`, `portfolio_items`, `briefs`, `brief_shortlists`, and `saved_creators` were confirmed in Supabase.
- Follow-up SQL is packaged at `docs/database/phase7b-frontend-followup.sql`. It consolidates the previously supplied security correction (no client INSERT into `creator_public_profiles`, creator-role-only updates, public `creator_links` SELECT grant) and adds `briefs.brand_name`, required by the frontend brief persistence layer. Apply it after the original Phase 7B migration; it is designed to be re-runnable.
- `src/app/briefs/actions.ts` provides server-side Supabase actions to list the signed-in brand's briefs, create briefs, shortlist creator UUIDs, assign only after invitation acceptance, and update brief status. It uses `getClaims()` and relies on RLS; no service-role key is used.
- `src/context/AppContext.tsx` now loads briefs from Supabase rather than `mockBriefs`; brief creation and status/shortlist/assignment operations are asynchronous and persisted.
- `BriefWizard` and `BriefModal` now await successful database creation before navigating/closing.
- At the 2026-12-05 follow-up, creator discovery/profile/portfolio and saved creators are integrated with Supabase by the new package. Creator invitation acceptance UI is still not implemented; assignment remains blocked until the invitation status is `accepted`.
- Verification: source was inspected and edits were reviewed. A local production build was not run because dependency installation (`npm ci`) timed out in the isolated environment. Run `npx tsc --noEmit` and `npm run build` after applying the package locally.


## Phase 7B creator discovery and portfolio update (2026-12-05)

- New server action `src/app/creators/actions.ts` reads only `creator_public_profiles`, published `portfolio_items`, and public `creator_links`. It never selects `profiles.display_name` or auth email. Public creator IDs are Supabase UUIDs, not mock IDs.
- `CreatorProvider` loads published creators for Discover, creator profiles, brief matching, the home feed, and the command palette. Main application creator surfaces no longer import `mockCreators`.
- `creator_public_profiles.is_published` controls Discover visibility. Studio now edits experience, tools, skills, specializations, content types, hourly rate and turnaround, and has publish/unpublish controls; username and headline are required before publishing.
- Studio portfolio manager supports adding and deleting up to 30 portfolio items with HTTPS media URLs, tools, workflow metadata, revision readiness, and licence fields. Direct storage uploads and editing existing portfolio items are not implemented yet.
- Public creator profiles now render database portfolio items and approved creator work links.
- The generic saved-creators bookmark now persists in `saved_creators` for brand accounts. It is distinct from brief-specific invitations in `brief_shortlists`; guest/creator accounts cannot save creators to a brand list. Compare remains session-only.
- `docs/database/phase7b-creator-discovery.sql` is an idempotent permission/policy follow-up. It also ensures `briefs.brand_name` exists for the Phase 7B brief actions. Run it after the original marketplace migration.
- Source syntax check: TypeScript transpilation completed with zero syntax diagnostics. A dependency-backed `npx tsc --noEmit` and Next production build were not completed here because `npm ci` timed out. The owner must run both locally before deploying.
- Invitation acceptance UI and real notifications remain Phase 8. Assignment server action continues to reject assignment until the creator's shortlist status is `accepted`.


## Phase 8 invitations and messaging implementation (2026-12-06)

- Added migration `docs/database/phase8-invitations-messaging.sql`: notifications, conversations, messages, RLS, indexes, invitation decision RPC, message-send RPC, contact-pattern filter and notification triggers.
- Creator invitation inbox at `/invitations` supports pending -> accepted/declined through `respond_to_invitation()`. Acceptance creates a unique conversation. Brand brief cards now load accepted creator IDs and unlock assignment only for accepted creators.
- `/messages` lists conversations and `/messages/[id]` provides a masked role-label chat. The UI does not select or render real names, emails or phone numbers.
- Notification dropdown now reads database notifications and supports marking one/all read. Navbar links include creator Invitations and signed-in Messages.
- Message RPC blocks common email, phone-like, URL and @handle patterns. This is best-effort filtering, not guaranteed DLP. Database trigger prevents brands from changing creator invitation response status. Pending invitation UI/server action masks the brand name; direct brief-row queries can still expose it under existing Phase 7B SELECT policy, so column-level brand privacy remains a production hardening item.
- Limitations at the Phase 8 milestone: notification refresh is manual/on-open (no realtime or push); no attachments, typing/read receipts or chat-level report/block. Profile reporting and the admin audit UI are added in Phase 10.
- Apply the Phase 8 SQL after Phase 7B migrations, then run `npx tsc --noEmit`, `npm run build`, and brand/creator two-account end-to-end tests before merge.


## 3D. Phase 10 admin messaging and official verification follow-up (2026-12-06)

- Added `docs/database/phase10-admin-messaging-verification.sql`. Apply it after the Phase 9 and Phase 10 account-safety migrations. It extends the notification type constraint with `admin_message`, creates a private `admin_announcements` log table, and adds `admin_send_announcement(...)`, a SECURITY DEFINER RPC that checks the admin role, inserts in-app notifications for matching active creator/brand accounts, records the recipient count and writes an audit-log event. Direct client access to the announcement log is revoked.
- Admin Console has a Messages section for filtered in-app announcements: all active users, creators only, or brands only; creator audiences can additionally be filtered to officially verified and/or published profiles. Admins and restricted accounts are excluded. The message is delivered to the notification bell; it does not create a private chat conversation. The displayed audience estimate uses the latest 200 account rows; the database computes the true count at send time.
- `Creator` now carries optional `officiallyVerified`, populated from `creator_public_profiles.verification_status = 'approved'`. The badge component shows a separate “SNAKALP verified” badge on creator cards, quick view and public creator profiles. The default rating sort adds a modest +0.15 rating-equivalent nudge for officially verified creators; explicit price/project sort modes remain unchanged.
- This follow-up has not yet been applied to the owner's local repository or live Supabase database. Syntax checks and local build must be run after applying it.
