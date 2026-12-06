-- SNAKALP Phase 10 follow-up: filtered admin announcements and official verification display.
-- Apply AFTER phase9-admin.sql and phase10-account-safety.sql.
-- Safe to re-run. No existing notifications are deleted.
begin;

-- Admin announcements are delivered through the existing in-app notification bell.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'invitation_received','invitation_accepted','invitation_declined',
    'message_received','account_warning','admin_message'
  ));

create table if not exists public.admin_announcements (
  id uuid primary key default gen_random_uuid(),
  admin_profile_id uuid references public.profiles(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  body text not null check (char_length(btrim(body)) between 3 and 500),
  audience_role text not null check (audience_role in ('all','creator','brand')),
  verified_only boolean not null default false,
  published_only boolean not null default false,
  recipient_count integer not null default 0 check (recipient_count >= 0),
  created_at timestamptz not null default now()
);
create index if not exists admin_announcements_created_idx
  on public.admin_announcements(created_at desc);
alter table public.admin_announcements enable row level security;
revoke all on public.admin_announcements from public, anon, authenticated;

create or replace function public.admin_send_announcement(
  target_role text,
  verified_only boolean,
  published_only boolean,
  message_title text,
  message_body text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  admin_id uuid := auth.uid();
  announcement_id uuid;
  recipients integer := 0;
  clean_title text := btrim(coalesce(message_title,''));
  clean_body text := btrim(coalesce(message_body,''));
begin
  if not public.is_snakalp_admin() then raise exception 'Admin access required.'; end if;
  if target_role not in ('all','creator','brand') then raise exception 'Choose a valid audience.'; end if;
  if char_length(clean_title) not between 3 and 120 then raise exception 'Title must contain 3 to 120 characters.'; end if;
  if char_length(clean_body) not between 3 and 500 then raise exception 'Message must contain 3 to 500 characters.'; end if;
  if target_role='brand' and (coalesce(verified_only,false) or coalesce(published_only,false)) then
    raise exception 'Verification and published-profile filters apply to creator audiences only.';
  end if;

  insert into public.admin_announcements(
    admin_profile_id,title,body,audience_role,verified_only,published_only
  ) values (
    admin_id,clean_title,clean_body,target_role,coalesce(verified_only,false),coalesce(published_only,false)
  ) returning id into announcement_id;

  insert into public.notifications(user_id,type,title,body,href)
  select p.id,'admin_message',clean_title,clean_body,'/'
  from public.profiles p
  where p.role in ('creator','brand')
    and p.account_status='active'
    and (target_role='all' or p.role=target_role)
    and (
      not coalesce(verified_only,false)
      or (p.role='creator' and exists (
        select 1 from public.creator_public_profiles cpp
        where cpp.profile_id=p.id and cpp.verification_status='approved'
      ))
    )
    and (
      not coalesce(published_only,false)
      or (p.role='creator' and exists (
        select 1 from public.creator_public_profiles cpp
        where cpp.profile_id=p.id and cpp.is_published=true
      ))
    );
  get diagnostics recipients = row_count;

  update public.admin_announcements set recipient_count=recipients where id=announcement_id;
  insert into public.admin_audit_log(admin_profile_id,action,target_type,target_id,details)
  values(admin_id,'admin_announcement_sent','announcement',announcement_id,
    jsonb_build_object(
      'title',clean_title,'audience_role',target_role,
      'verified_only',coalesce(verified_only,false),
      'published_only',coalesce(published_only,false),
      'recipient_count',recipients
    ));
  return recipients;
end;
$$;
revoke all on function public.admin_send_announcement(text,boolean,boolean,text,text) from public, anon;
grant execute on function public.admin_send_announcement(text,boolean,boolean,text,text) to authenticated;

commit;
