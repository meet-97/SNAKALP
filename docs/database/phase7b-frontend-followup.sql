-- SNAKALP Phase 7B follow-up
-- Apply AFTER phase7b-marketplace.sql. Safe to re-run.
-- Includes the previously supplied security correction plus the brand_name field.

begin;

-- 1. Public creator profiles are synchronized by the SECURITY DEFINER trigger.
-- Clients must not insert these rows directly.
drop policy if exists "Creators can insert their own public profile"
  on public.creator_public_profiles;
revoke insert on table public.creator_public_profiles from anon, authenticated;
revoke insert (
  profile_id, experience_level, tools_used, skills, specializations,
  content_types, hourly_rate, turnaround_days, is_published
) on public.creator_public_profiles from anon, authenticated;

-- Only actual creator accounts can edit creator-specific public fields.
drop policy if exists "Creators can update their own public profile"
  on public.creator_public_profiles;
create policy "Creators can update their own public profile"
  on public.creator_public_profiles for update to authenticated
  using (
    profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'creator'
    )
  )
  with check (
    profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'creator'
    )
  );

-- Public creator links need both a SELECT grant and their existing RLS policy.
grant select on table public.creator_links to anon, authenticated;

-- 2. Persist the brand name currently collected by the brief form.
alter table public.briefs add column if not exists brand_name text;
update public.briefs b
set brand_name = coalesce(nullif(btrim(p.company_name), ''), 'Brand')
from public.profiles p
where p.id = b.brand_profile_id
  and (b.brand_name is null or btrim(b.brand_name) = '');
update public.briefs set brand_name = 'Brand'
where brand_name is null or btrim(brand_name) = '';
alter table public.briefs
  alter column brand_name set default 'Brand',
  alter column brand_name set not null;

commit;
