SNAKALP — Phase 7B: Creator discovery, portfolio and saved creators

IN THIS PACKAGE
- Reads public creator profiles, published portfolio items and public creator work links from Supabase.
- Uses profile UUIDs throughout the app; no mock IDs are sent to UUID database columns.
- Connects Discover, public creator pages, brief matching, home recommendations and command palette to published creators.
- Adds Studio marketplace details (experience, tools, skills, specializations, content types, rate, turnaround) and publish/unpublish controls.
- Adds portfolio item create/delete with workflow and licence metadata. Media is linked by HTTPS URL; storage uploads are not included yet.
- Adds creator marketplace details (experience, tools, skills, specializations, content types, rate and turnaround) to Studio so filters and matching use real profile data.
- Persists generic brand saved-creators bookmarks in `saved_creators`. Brief-specific invitations remain in `brief_shortlists`.
- Includes the previous Phase 7B brief-persistence integration files so the package is consistent if that earlier code package has not yet been copied into the project.

DATABASE
1. In Supabase SQL Editor, run `docs/database/phase7b-creator-discovery.sql`.
2. It is designed to be re-run and does not drop data. It ensures public read rules, creator-only writes, saved creator permissions, and the `briefs.brand_name` field.
3. It assumes the original `phase7b-marketplace.sql` migration has already been applied.

CODE
Extract the ZIP. Copy its `src` folder and `docs` folder over the matching folders inside `C:\Projects\SNAKALP`, choosing Merge/Replace. Do not delete your existing folders. The included files are a focused set of changed/new files, not a full repository snapshot.

CHECKS (PowerShell in C:\Projects\SNAKALP)
  npx tsc --noEmit
  npm run build

EXPECTED TESTS
A. Creator account
- Open `/studio`.
- Save a username and headline if missing.
- Save marketplace details: experience, AI tools, skills, specializations, content types, rate and turnaround.
- Add a portfolio item with an HTTPS image URL and workflow fields.
- Publish the profile.
- Open `/discover` in a signed-out/private browser session; the creator should appear.
- Open the creator profile; portfolio, workflow and allowed work links should display.
- Unpublish; the profile should disappear from public Discover.

B. Brand account
- Open `/discover` and confirm published creators load from Supabase.
- Save a creator with the bookmark. Refresh and confirm the saved state remains.
- Create a brief and confirm live published creators appear in matching results.
- Send an invitation from the brief page; it should create a pending shortlist record. Assignment must remain blocked until the creator accepts (Phase 8 UI is not part of this package).

C. Guest
- Can browse published creator profiles and portfolio.
- Cannot save creators to a brand saved list; the UI reports that a brand account is required.

TESTING HONESTY
The package source passed TypeScript/TSX syntax transpilation with zero syntax diagnostics. Full `npx tsc --noEmit` and `npm run build` were not run because dependency installation timed out in this environment. Run both locally and do not deploy unless both pass.
