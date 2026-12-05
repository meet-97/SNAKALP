-- SNAKALP Phase 7B — public creator discovery and portfolio permissions
-- Safe to re-run. Apply after phase7b-marketplace.sql and the brief follow-up.
-- No rows are deleted and no private profiles fields are exposed.

begin;

-- Brief persistence uses this display-safe field (not private profiles.company_name).
alter table public.briefs add column if not exists brand_name text;
update public.briefs b
set brand_name = coalesce(nullif(btrim(p.company_name), ''), 'Brand')
from public.profiles p
where p.id = b.brand_profile_id and (b.brand_name is null or btrim(b.brand_name) = '');
update public.briefs set brand_name = 'Brand' where brand_name is null or btrim(brand_name) = '';
alter table public.briefs alter column brand_name set default 'Brand', alter column brand_name set not null;

alter table public.creator_public_profiles enable row level security;
alter table public.portfolio_items enable row level security;
alter table public.creator_links enable row level security;
alter table public.saved_creators enable row level security;

-- Published creator cards expose only the dedicated public profile table.
drop policy if exists "Published creator profiles are public" on public.creator_public_profiles;
create policy "Published creator profiles are public"
  on public.creator_public_profiles for select to anon, authenticated
  using (is_published = true);

drop policy if exists "Creators can insert their own public profile" on public.creator_public_profiles;

drop policy if exists "Creators can read their own public profile" on public.creator_public_profiles;
create policy "Creators can read their own public profile"
  on public.creator_public_profiles for select to authenticated
  using (profile_id = (select auth.uid()));

drop policy if exists "Creators can update their own public profile" on public.creator_public_profiles;
create policy "Creators can update their own public profile"
  on public.creator_public_profiles for update to authenticated
  using (
    profile_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'creator')
  )
  with check (
    profile_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'creator')
  );

-- Portfolio work is public only when both the work and creator are published.
drop policy if exists "Published portfolio items are public" on public.portfolio_items;
create policy "Published portfolio items are public"
  on public.portfolio_items for select to anon, authenticated
  using (
    is_published = true
    and exists (
      select 1 from public.creator_public_profiles cpp
      where cpp.profile_id = creator_profile_id and cpp.is_published = true
    )
  );

drop policy if exists "Creators can manage their portfolio" on public.portfolio_items;
create policy "Creators can manage their portfolio"
  on public.portfolio_items for all to authenticated
  using (
    creator_profile_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'creator')
  )
  with check (
    creator_profile_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'creator')
  );

-- Creator work links are public only while the creator profile is published.
drop policy if exists "Published creator links are public" on public.creator_links;
create policy "Published creator links are public"
  on public.creator_links for select to anon, authenticated
  using (exists (
    select 1 from public.creator_public_profiles cpp
    where cpp.profile_id = creator_links.profile_id and cpp.is_published = true
  ));

-- Keep public profile writes restricted to creator-editable fields. Identity fields
-- (username, headline, bio, avatar) are synchronized from private profiles by trigger.
revoke all on public.creator_public_profiles from anon, authenticated;
grant select on public.creator_public_profiles to anon, authenticated;
grant update (
  experience_level, tools_used, skills, specializations, content_types,
  hourly_rate, turnaround_days, is_published, updated_at
) on public.creator_public_profiles to authenticated;

revoke all on public.portfolio_items from anon;
grant select on public.portfolio_items to anon, authenticated;
grant insert, update, delete on public.portfolio_items to authenticated;
grant select on public.creator_links to anon, authenticated;

-- Brand bookmarks are private; the table never exposes one brand's saved list to another.
drop policy if exists "Brands can manage their saved creators" on public.saved_creators;
create policy "Brands can manage their saved creators"
  on public.saved_creators for all to authenticated
  using (
    brand_profile_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'brand')
  )
  with check (
    brand_profile_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'brand')
  );
revoke all on public.saved_creators from anon;
grant select, insert, delete on public.saved_creators to authenticated;

commit;
