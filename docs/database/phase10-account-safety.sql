-- SNAKALP Phase 10: account moderation, delayed deletion and active-account enforcement
-- Apply AFTER Phase 9. Re-runnable. Review the backup before applying in production.
begin;

alter table public.profiles
  add column if not exists account_status text not null default 'active',
  add column if not exists account_warning_count integer not null default 0,
  add column if not exists suspension_reason text not null default '',
  add column if not exists suspended_until timestamptz,
  add column if not exists deletion_scheduled_for timestamptz;

alter table public.profiles drop constraint if exists profiles_account_status_check;
alter table public.profiles add constraint profiles_account_status_check
  check (account_status in ('active','suspended','pending_deletion'));
alter table public.profiles drop constraint if exists profiles_account_warning_count_check;
alter table public.profiles add constraint profiles_account_warning_count_check
  check (account_warning_count >= 0);

create table if not exists public.account_moderation_events (
  id uuid primary key default gen_random_uuid(),
  target_profile_id uuid references public.profiles(id) on delete set null,
  target_auth_user_id uuid not null,
  admin_profile_id uuid references public.profiles(id) on delete set null,
  event_type text not null check (event_type in ('warning','suspended','temporary_ban','restored','deletion_scheduled','deletion_cancelled')),
  reason text not null default '' check (char_length(reason) <= 1000),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists account_moderation_events_target_created_idx
  on public.account_moderation_events(target_auth_user_id, created_at desc);
alter table public.account_moderation_events enable row level security;
revoke all on public.account_moderation_events from public, anon, authenticated;

create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  target_profile_id uuid references public.profiles(id) on delete set null,
  target_auth_user_id uuid not null,
  requested_by uuid references public.profiles(id) on delete set null,
  reason text not null default '' check (char_length(reason) <= 1000),
  previous_account_status text,
  previous_suspended_until timestamptz,
  previous_suspension_reason text not null default '',
  status text not null default 'scheduled' check (status in ('scheduled','processing','cancelled','completed')),
  scheduled_for timestamptz not null,
  processed_at timestamptz,
  processing_started_at timestamptz,
  last_error text not null default '',
  created_at timestamptz not null default now()
);
alter table public.account_deletion_requests
  add column if not exists previous_account_status text,
  add column if not exists previous_suspended_until timestamptz,
  add column if not exists previous_suspension_reason text not null default '',
  add column if not exists processing_started_at timestamptz;
create index if not exists account_deletion_due_idx
  on public.account_deletion_requests(scheduled_for) where status = 'scheduled';
create index if not exists account_deletion_processing_idx
  on public.account_deletion_requests(processing_started_at) where status = 'processing';
create unique index if not exists account_deletion_one_active_request_idx
  on public.account_deletion_requests(target_auth_user_id) where status in ('scheduled','processing');
alter table public.account_deletion_requests enable row level security;
revoke all on public.account_deletion_requests from public, anon, authenticated;

-- A suspended account may still read its own profile to see the restriction notice,
-- but cannot update it or access other authenticated application tables.
create or replace function public.is_snakalp_account_active()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and (
        p.account_status = 'active'
        or (p.account_status = 'suspended' and p.suspended_until is not null and p.suspended_until <= now())
      )
  );
$$;
revoke all on function public.is_snakalp_account_active() from public, anon;
grant execute on function public.is_snakalp_account_active() to authenticated;

-- Restrictive policies are ANDed with existing policies, so the existing ownership
-- rules remain intact while suspended/pending-deletion accounts lose authenticated access.
do $$
declare t text;
begin
  foreach t in array array[
    'creator_public_profiles','portfolio_items','creator_links','saved_creators','username_history',
    'briefs','brief_shortlists','notifications','conversations','messages',
    'creator_verification_requests','content_reports','admin_audit_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists snakalp_active_account_required on public.%I', t);
    execute format(
      'create policy snakalp_active_account_required on public.%I as restrictive for all to authenticated using (public.is_snakalp_account_active()) with check (public.is_snakalp_account_active())',
      t
    );
  end loop;
end $$;

alter table public.profiles enable row level security;
-- Account-control fields must never be writable through the normal client role.
revoke update on public.profiles from anon, authenticated;
grant update (headline, bio) on public.profiles to authenticated;
drop policy if exists snakalp_active_account_profile_update on public.profiles;
create policy snakalp_active_account_profile_update on public.profiles
  as restrictive for update to authenticated
  using (public.is_snakalp_account_active())
  with check (public.is_snakalp_account_active());

-- Add an account-warning notification type without changing existing notification rows.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('invitation_received','invitation_accepted','invitation_declined','message_received','account_warning'));

create or replace function public.admin_apply_account_action(
  target_profile_id uuid, moderation_action text, action_reason text, duration_hours integer default null
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  admin_id uuid := auth.uid();
  target_role text;
  target_status text;
  until_at timestamptz;
  clean_reason text := left(btrim(coalesce(action_reason,'')),1000);
  event_name text;
begin
  if not public.is_snakalp_admin() then raise exception 'Admin access required.'; end if;
  if target_profile_id is null or target_profile_id = admin_id then raise exception 'You cannot moderate your own account.'; end if;
  if char_length(clean_reason) < 3 then raise exception 'Please enter a reason (at least 3 characters).'; end if;
  select role,account_status into target_role,target_status from public.profiles where id=target_profile_id for update;
  if target_role is null then raise exception 'Account not found.'; end if;
  if target_role = 'admin' then raise exception 'Admin accounts cannot be moderated from this panel.'; end if;
  if target_role not in ('brand','creator') then raise exception 'Only brand and creator accounts can be moderated.'; end if;
  if target_status = 'pending_deletion' then raise exception 'Cancel the pending deletion before applying another account action.'; end if;

  if moderation_action = 'warn' then
    update public.profiles set account_warning_count=account_warning_count+1 where id=target_profile_id;
    event_name := 'warning';
    insert into public.notifications(user_id,type,title,body,href)
      values(target_profile_id,'account_warning','Account warning',clean_reason,'/');
  elsif moderation_action = 'suspend' then
    update public.profiles set account_status='suspended', suspended_until=null,
      suspension_reason=clean_reason, deletion_scheduled_for=null where id=target_profile_id;
    event_name := 'suspended';
  elsif moderation_action = 'temporary_ban' then
    if duration_hours is null or duration_hours < 1 or duration_hours > 8760 then
      raise exception 'Temporary bans must be between 1 hour and 365 days.';
    end if;
    until_at := now() + make_interval(hours => duration_hours);
    update public.profiles set account_status='suspended', suspended_until=until_at,
      suspension_reason=clean_reason, deletion_scheduled_for=null where id=target_profile_id;
    event_name := 'temporary_ban';
  elsif moderation_action = 'restore' then
    update public.profiles set account_status='active', suspended_until=null,
      suspension_reason='', deletion_scheduled_for=null where id=target_profile_id;
    event_name := 'restored';
  else
    raise exception 'Unknown moderation action.';
  end if;

  insert into public.account_moderation_events(target_profile_id,target_auth_user_id,admin_profile_id,event_type,reason,expires_at)
    values(target_profile_id,target_profile_id,admin_id,event_name,clean_reason,until_at);
  insert into public.admin_audit_log(admin_profile_id,action,target_type,target_id,details)
    values(admin_id,'account_'||event_name,'account',target_profile_id,
      jsonb_build_object('reason',clean_reason,'expires_at',until_at));
end;
$$;
revoke all on function public.admin_apply_account_action(uuid,text,text,integer) from public, anon;
grant execute on function public.admin_apply_account_action(uuid,text,text,integer) to authenticated;

create or replace function public.admin_schedule_account_deletion(target_profile_id uuid, deletion_reason text default '')
returns table(request_id uuid, scheduled_for timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  admin_id uuid := auth.uid();
  target_role text;
  target_status text;
  previous_until timestamptz;
  previous_reason text;
  new_id uuid;
  due_at timestamptz := now() + interval '24 hours';
  clean_reason text := left(btrim(coalesce(deletion_reason,'')),1000);
begin
  if not public.is_snakalp_admin() then raise exception 'Admin access required.'; end if;
  if target_profile_id is null or target_profile_id=admin_id then raise exception 'You cannot delete your own admin account here.'; end if;
  select role,account_status,suspended_until,suspension_reason
    into target_role,target_status,previous_until,previous_reason
    from public.profiles where id=target_profile_id for update;
  if target_role is null then raise exception 'Account not found.'; end if;
  if target_role='admin' then raise exception 'Admin accounts cannot be deleted from this panel.'; end if;
  if target_role not in ('brand','creator') then raise exception 'Only brand and creator accounts can be deleted.'; end if;
  if target_status='pending_deletion' then raise exception 'This account already has a pending deletion status.'; end if;
  if exists(select 1 from public.account_deletion_requests d where d.target_auth_user_id=target_profile_id and d.status in ('scheduled','processing')) then
    raise exception 'A deletion is already pending for this account.';
  end if;
  insert into public.account_deletion_requests(
    target_profile_id,target_auth_user_id,requested_by,reason,previous_account_status,
    previous_suspended_until,previous_suspension_reason,scheduled_for
  ) values(target_profile_id,target_profile_id,admin_id,clean_reason,target_status,previous_until,coalesce(previous_reason,''),due_at)
  returning id into new_id;
  update public.profiles set account_status='pending_deletion', suspended_until=null,
    suspension_reason=coalesce(nullif(clean_reason,''),'Account deletion scheduled'), deletion_scheduled_for=due_at
    where id=target_profile_id;
  insert into public.account_moderation_events(target_profile_id,target_auth_user_id,admin_profile_id,event_type,reason,expires_at)
    values(target_profile_id,target_profile_id,admin_id,'deletion_scheduled',clean_reason,due_at);
  insert into public.admin_audit_log(admin_profile_id,action,target_type,target_id,details)
    values(admin_id,'account_deletion_scheduled','account',target_profile_id,
      jsonb_build_object('request_id',new_id,'scheduled_for',due_at,'reason',clean_reason));
  return query select new_id,due_at;
end;
$$;
revoke all on function public.admin_schedule_account_deletion(uuid,text) from public, anon;
grant execute on function public.admin_schedule_account_deletion(uuid,text) to authenticated;

create or replace function public.admin_cancel_account_deletion(deletion_request_id uuid, cancellation_reason text default '')
returns void language plpgsql security definer set search_path = ''
as $$
declare admin_id uuid := auth.uid(); target_id uuid; previous_status text; previous_until timestamptz; previous_reason text; clean_reason text := left(btrim(coalesce(cancellation_reason,'')),1000);
begin
  if not public.is_snakalp_admin() then raise exception 'Admin access required.'; end if;
  select target_auth_user_id,previous_account_status,previous_suspended_until,previous_suspension_reason
    into target_id,previous_status,previous_until,previous_reason
    from public.account_deletion_requests where id=deletion_request_id and status='scheduled' for update;
  if target_id is null then raise exception 'Pending deletion request not found or already processing.'; end if;
  update public.account_deletion_requests set status='cancelled' where id=deletion_request_id;
  update public.profiles set account_status=coalesce(previous_status,'active'),suspended_until=previous_until,
    suspension_reason=coalesce(previous_reason,''),deletion_scheduled_for=null
    where id=target_id and account_status='pending_deletion';
  insert into public.account_moderation_events(target_profile_id,target_auth_user_id,admin_profile_id,event_type,reason)
    values(target_id,target_id,admin_id,'deletion_cancelled',clean_reason);
  insert into public.admin_audit_log(admin_profile_id,action,target_type,target_id,details)
    values(admin_id,'account_deletion_cancelled','account',target_id,jsonb_build_object('request_id',deletion_request_id,'reason',clean_reason));
end;
$$;
revoke all on function public.admin_cancel_account_deletion(uuid,text) from public, anon;
grant execute on function public.admin_cancel_account_deletion(uuid,text) to authenticated;

-- Called only by the server-side cron route using the Supabase service-role key.
create or replace function public.claim_due_account_deletions()
returns table(request_id uuid, target_auth_user_id uuid)
language plpgsql security definer set search_path = ''
as $$
begin
  return query
  with due as (
    select d.id from public.account_deletion_requests d
    where (d.status='scheduled' and d.scheduled_for <= now())
       or (d.status='processing' and d.processing_started_at < now()-interval '30 minutes')
    order by d.scheduled_for asc
    limit 25
    for update skip locked
  ), claimed as (
    update public.account_deletion_requests d set status='processing',processing_started_at=now(),last_error=''
    from due where d.id=due.id
    returning d.id,d.target_auth_user_id
  )
  select claimed.id,claimed.target_auth_user_id from claimed;
end;
$$;
revoke all on function public.claim_due_account_deletions() from public, anon, authenticated;
grant execute on function public.claim_due_account_deletions() to service_role;
grant select, update on public.account_deletion_requests to service_role;

-- Replace the Phase 9 dashboard function with the extended moderation view.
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
      'active_conversations',(select count(*) from public.conversations),
      'suspended_accounts',(select count(*) from public.profiles where account_status='suspended' and (suspended_until is null or suspended_until > now())),
      'pending_deletions',(select count(*) from public.account_deletion_requests where status='scheduled')
    ),
    'verifications',coalesce((select jsonb_agg(to_jsonb(v) order by v.created_at desc) from (
      select r.id,r.creator_profile_id,r.note,r.status,r.created_at,p.display_name,p.role,
        cpp.username,cpp.headline,cpp.is_published
      from public.creator_verification_requests r join public.profiles p on p.id=r.creator_profile_id
      left join public.creator_public_profiles cpp on cpp.profile_id=r.creator_profile_id
      where r.status='pending' order by r.created_at desc limit 100
    ) v),'[]'::jsonb),
    'reports',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (
      select cr.id,cr.reporter_profile_id,cr.target_profile_id,cr.reason,cr.details,cr.status,cr.created_at,
        reporter.display_name as reporter_name,target.display_name as target_name
      from public.content_reports cr left join public.profiles reporter on reporter.id=cr.reporter_profile_id
      join public.profiles target on target.id=cr.target_profile_id
      where cr.status in ('open','reviewing') order by cr.created_at desc limit 100
    ) r),'[]'::jsonb),
    'accounts',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from (
      select p.id,p.display_name,p.company_name,p.role,p.created_at,cpp.username,cpp.is_published,
        cpp.verification_status,p.account_status,p.account_warning_count,p.suspended_until,
        p.suspension_reason,p.deletion_scheduled_for
      from public.profiles p left join public.creator_public_profiles cpp on cpp.profile_id=p.id
      where p.role in ('creator','brand') order by p.created_at desc limit 200
    ) a),'[]'::jsonb),
    'deletion_requests',coalesce((select jsonb_agg(to_jsonb(d) order by d.scheduled_for asc) from (
      select r.id,r.target_auth_user_id,r.reason,r.scheduled_for,r.created_at,p.display_name,p.company_name,p.role,cpp.username
      from public.account_deletion_requests r left join public.profiles p on p.id=r.target_profile_id
      left join public.creator_public_profiles cpp on cpp.profile_id=r.target_profile_id
      where r.status='scheduled' order by r.scheduled_for asc limit 100
    ) d),'[]'::jsonb),
    'audit',coalesce((select jsonb_agg(to_jsonb(l) order by l.created_at desc) from (
      select id,action,target_type,target_id,details,created_at from public.admin_audit_log order by created_at desc limit 100
    ) l),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_get_dashboard() from public, anon;
grant execute on function public.admin_get_dashboard() to authenticated;



-- SECURITY DEFINER RPCs bypass RLS. This actor guard also protects their writes,
-- including invitation replies, chat sends and the username RPC from Phase 7A.
create or replace function public.enforce_snakalp_active_actor()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and coalesce(auth.role(),'') <> 'service_role' and not public.is_snakalp_account_active() then
    raise exception 'This account is restricted and cannot make changes.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.enforce_snakalp_active_actor() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'creator_public_profiles','portfolio_items','creator_links','saved_creators','username_history',
    'briefs','brief_shortlists','notifications','conversations','messages',
    'creator_verification_requests','content_reports'
  ] loop
    execute format('drop trigger if exists snakalp_active_actor_guard on public.%I', t);
    execute format(
      'create trigger snakalp_active_actor_guard before insert or update or delete on public.%I for each row execute function public.enforce_snakalp_active_actor()',
      t
    );
  end loop;
end $$;

drop trigger if exists snakalp_active_actor_guard on public.profiles;
create trigger snakalp_active_actor_guard before update or delete on public.profiles
for each row execute function public.enforce_snakalp_active_actor();

-- Harden the profile-report RPC with account-state, target-type and spam checks.
create or replace function public.submit_content_report(target_profile_id uuid, report_reason text, report_details text default '')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); rid uuid; recent_count integer; target_id uuid := target_profile_id;
begin
  if uid is null then raise exception 'Sign in to submit a report.'; end if;
  if not public.is_snakalp_account_active() then raise exception 'Restricted accounts cannot submit reports.'; end if;
  if not exists(select 1 from public.profiles where id=uid and role in ('brand','creator')) then
    raise exception 'Only brand and creator accounts can submit reports.';
  end if;
  if target_profile_id is null or target_profile_id=uid then raise exception 'Choose a valid profile to report.'; end if;
  if not exists(select 1 from public.creator_public_profiles where profile_id=target_profile_id and is_published=true) then
    raise exception 'Creator profile not found.';
  end if;
  if char_length(btrim(coalesce(report_reason,''))) not between 3 and 120 then raise exception 'Enter a short report reason.'; end if;
  if char_length(coalesce(report_details,'')) > 2000 then raise exception 'Report details are too long.'; end if;
  select count(*) into recent_count from public.content_reports
    where reporter_profile_id=uid and target_profile_id=target_id
      and created_at > now()-interval '24 hours';
  if recent_count >= 3 then raise exception 'You have already reported this profile 3 times in the last 24 hours.'; end if;
  insert into public.content_reports(reporter_profile_id,target_profile_id,reason,details)
    values(uid,target_profile_id,btrim(report_reason),btrim(coalesce(report_details,''))) returning id into rid;
  return rid;
end;
$$;
revoke all on function public.submit_content_report(uuid,text,text) from public, anon;
grant execute on function public.submit_content_report(uuid,text,text) to authenticated;

-- This SECURITY DEFINER read RPC must not reveal masked brand names to a restricted account.
create or replace function public.get_visible_brief_brand_names(brief_ids uuid[])
returns table (brief_id uuid, brand_name text)
language sql stable security definer set search_path = ''
as $$
  select b.id,b.brand_name
  from public.briefs b
  where public.is_snakalp_account_active()
    and b.id = any(coalesce(brief_ids,array[]::uuid[]))
    and exists (
      select 1 from public.profiles p
      where p.id=(select auth.uid())
        and (
          (p.role='brand' and b.brand_profile_id=p.id)
          or (p.role='creator' and exists (
            select 1 from public.brief_shortlists s
            where s.brief_id=b.id and s.creator_profile_id=p.id and s.status='accepted'
          ))
        )
    );
$$;
revoke all on function public.get_visible_brief_brand_names(uuid[]) from public, anon;
grant execute on function public.get_visible_brief_brand_names(uuid[]) to authenticated;

commit;
