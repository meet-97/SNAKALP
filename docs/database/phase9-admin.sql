-- SNAKALP Phase 9: admin foundation, verification, reports and audit trail
-- Apply after the Phase 8 migration. Safe to re-run.
begin;

alter table public.creator_public_profiles
  add column if not exists verification_status text not null default 'not_requested'
    check (verification_status in ('not_requested','pending','approved','rejected')),
  add column if not exists verified_at timestamptz;

create table if not exists public.creator_verification_requests (
  id uuid primary key default gen_random_uuid(),
  creator_profile_id uuid not null unique references public.profiles(id) on delete cascade,
  note text not null default '' check (char_length(note) <= 1000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text not null default '' check (char_length(review_note) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists creator_verification_status_created_idx
  on public.creator_verification_requests(status, created_at desc);
alter table public.creator_verification_requests enable row level security;
revoke all on public.creator_verification_requests from public, anon, authenticated;

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_profile_id uuid references public.profiles(id) on delete set null,
  target_profile_id uuid references public.profiles(id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 3 and 120),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text not null default '' check (char_length(review_note) <= 1000),
  created_at timestamptz not null default now(),
  constraint content_reports_target_required check (target_profile_id is not null)
);
create index if not exists content_reports_status_created_idx
  on public.content_reports(status, created_at desc);
alter table public.content_reports enable row level security;
revoke all on public.content_reports from public, anon, authenticated;

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_profile_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_log_created_idx on public.admin_audit_log(created_at desc);
alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from public, anon, authenticated;

create or replace function public.is_snakalp_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin');
$$;
revoke all on function public.is_snakalp_admin() from public, anon;
grant execute on function public.is_snakalp_admin() to authenticated;

create or replace function public.request_creator_verification(request_note text default '')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); rid uuid;
begin
  if uid is null or not exists(select 1 from public.profiles where id=uid and role='creator') then
    raise exception 'Only creator accounts can request verification.';
  end if;
  insert into public.creator_verification_requests(creator_profile_id,note,status,reviewed_by,reviewed_at,review_note)
  values(uid,left(coalesce(request_note,''),1000),'pending',null,null,'')
  on conflict(creator_profile_id) do update
    set note=excluded.note,status='pending',reviewed_by=null,reviewed_at=null,review_note=''
  returning id into rid;
  update public.creator_public_profiles set verification_status='pending', verified_at=null where profile_id=uid;
  return rid;
end;
$$;
revoke all on function public.request_creator_verification(text) from public, anon;
grant execute on function public.request_creator_verification(text) to authenticated;

create or replace function public.submit_content_report(target_profile_id uuid, report_reason text, report_details text default '')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); rid uuid;
begin
  if uid is null then raise exception 'Sign in to submit a report.'; end if;
  if target_profile_id is null or target_profile_id=uid then raise exception 'Choose a valid profile to report.'; end if;
  if not exists(select 1 from public.profiles where id=target_profile_id) then raise exception 'Profile not found.'; end if;
  if char_length(btrim(coalesce(report_reason,''))) not between 3 and 120 then raise exception 'Enter a short report reason.'; end if;
  insert into public.content_reports(reporter_profile_id,target_profile_id,reason,details)
  values(uid,target_profile_id,btrim(report_reason),left(coalesce(report_details,''),2000))
  returning id into rid;
  return rid;
end;
$$;
revoke all on function public.submit_content_report(uuid,text,text) from public, anon;
grant execute on function public.submit_content_report(uuid,text,text) to authenticated;

create or replace function public.admin_get_dashboard()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare result jsonb;
begin
  if not public.is_snakalp_admin() then raise exception 'Admin access required.'; end if;
  select jsonb_build_object(
    'stats', jsonb_build_object(
      'creators',(select count(*) from public.profiles where role='creator'),
      'brands',(select count(*) from public.profiles where role='brand'),
      'published_creators',(select count(*) from public.creator_public_profiles where is_published=true),
      'briefs',(select count(*) from public.briefs),
      'invitations',(select count(*) from public.brief_shortlists),
      'active_conversations',(select count(*) from public.conversations)
    ),
    'verifications',coalesce((select jsonb_agg(to_jsonb(v) order by v.created_at desc) from (
      select r.id,r.creator_profile_id,r.note,r.status,r.created_at,
        p.display_name,p.role,p.created_at as account_created_at,
        cpp.username,cpp.headline,cpp.is_published
      from public.creator_verification_requests r
      join public.profiles p on p.id=r.creator_profile_id
      left join public.creator_public_profiles cpp on cpp.profile_id=r.creator_profile_id
      where r.status='pending' order by r.created_at desc limit 100
    ) v),'[]'::jsonb),
    'reports',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (
      select cr.id,cr.reporter_profile_id,cr.target_profile_id,cr.reason,cr.details,cr.status,cr.created_at,
        reporter.display_name as reporter_name,target.display_name as target_name
      from public.content_reports cr
      left join public.profiles reporter on reporter.id=cr.reporter_profile_id
      join public.profiles target on target.id=cr.target_profile_id
      where cr.status in ('open','reviewing') order by cr.created_at desc limit 100
    ) r),'[]'::jsonb),
    'accounts',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from (
      select p.id,p.display_name,p.company_name,p.role,p.created_at,cpp.username,cpp.is_published,cpp.verification_status
      from public.profiles p left join public.creator_public_profiles cpp on cpp.profile_id=p.id
      where p.role in ('creator','brand') order by p.created_at desc limit 100
    ) a),'[]'::jsonb),
    'audit',coalesce((select jsonb_agg(to_jsonb(l) order by l.created_at desc) from (
      select id,action,target_type,target_id,details,created_at from public.admin_audit_log
      order by created_at desc limit 30
    ) l),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_get_dashboard() from public, anon;
grant execute on function public.admin_get_dashboard() to authenticated;

create or replace function public.admin_review_verification(request_id uuid, decision text, decision_note text default '')
returns void language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); target uuid;
begin
  if not public.is_snakalp_admin() then raise exception 'Admin access required.'; end if;
  if decision not in ('approved','rejected') then raise exception 'Invalid verification decision.'; end if;
  select creator_profile_id into target from public.creator_verification_requests where id=request_id for update;
  if target is null then raise exception 'Verification request not found.'; end if;
  update public.creator_verification_requests set status=decision,reviewed_by=uid,reviewed_at=now(),
    review_note=left(coalesce(decision_note,''),1000) where id=request_id;
  update public.creator_public_profiles set verification_status=decision,
    verified_at=case when decision='approved' then now() else null end where profile_id=target;
  insert into public.admin_audit_log(admin_profile_id,action,target_type,target_id,details)
  values(uid,'verification_'||decision,'creator',target,jsonb_build_object('note',left(coalesce(decision_note,''),1000)));
end;
$$;
revoke all on function public.admin_review_verification(uuid,text,text) from public, anon;
grant execute on function public.admin_review_verification(uuid,text,text) to authenticated;

create or replace function public.admin_review_report(report_id uuid, decision text, decision_note text default '')
returns void language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if not public.is_snakalp_admin() then raise exception 'Admin access required.'; end if;
  if decision not in ('resolved','dismissed','reviewing') then raise exception 'Invalid moderation decision.'; end if;
  update public.content_reports set status=decision,reviewed_by=uid,reviewed_at=now(),
    review_note=left(coalesce(decision_note,''),1000) where id=report_id;
  if not found then raise exception 'Report not found.'; end if;
  insert into public.admin_audit_log(admin_profile_id,action,target_type,target_id,details)
  values(uid,'report_'||decision,'report',report_id,jsonb_build_object('note',left(coalesce(decision_note,''),1000)));
end;
$$;
revoke all on function public.admin_review_report(uuid,text,text) from public, anon;
grant execute on function public.admin_review_report(uuid,text,text) to authenticated;

commit;
