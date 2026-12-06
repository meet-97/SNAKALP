-- SNAKALP Phase 8: invitations, notifications, masked conversations and messages
-- Apply once in Supabase SQL Editor after the Phase 7B marketplace migrations.
-- Safe to re-run. Uses existing profiles, briefs and brief_shortlists tables.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('invitation_received','invitation_accepted','invitation_declined','message_received')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null default '' check (char_length(body) <= 500),
  href text not null default '/',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_created_idx on public.notifications(user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications(user_id) where read_at is null;
alter table public.notifications enable row level security;
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  shortlist_id uuid not null unique references public.brief_shortlists(id) on delete cascade,
  brief_id uuid not null references public.briefs(id) on delete cascade,
  brand_profile_id uuid not null references public.profiles(id) on delete cascade,
  creator_profile_id uuid not null references public.creator_public_profiles(profile_id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  constraint conversations_distinct_participants check (brand_profile_id <> creator_profile_id)
);
create index if not exists conversations_brand_recent_idx on public.conversations(brand_profile_id, last_message_at desc);
create index if not exists conversations_creator_recent_idx on public.conversations(creator_profile_id, last_message_at desc);
alter table public.conversations enable row level security;
drop policy if exists "Conversation participants can read conversations" on public.conversations;
create policy "Conversation participants can read conversations" on public.conversations for select to authenticated
using ((select auth.uid()) in (brand_profile_id, creator_profile_id));
revoke all on public.conversations from anon, authenticated;
grant select on public.conversations to authenticated;

create or replace function public.message_has_contact_details(message_text text)
returns boolean
language sql immutable
set search_path = ''
as $$
  select
    coalesce(message_text, '') ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}'
    or coalesce(message_text, '') ~* '(https?://|www\.)'
    or coalesce(message_text, '') ~* '(\+?[0-9][0-9 ()().-]{6,}[0-9])'
    or coalesce(message_text, '') ~* '(^|[^A-Z0-9_])@[A-Z0-9_.]{3,}'
$$;
revoke all on function public.message_has_contact_details(text) from public, anon;
grant execute on function public.message_has_contact_details(text) to authenticated;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_profile_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id, created_at asc);
alter table public.messages enable row level security;
drop policy if exists "Participants read conversation messages" on public.messages;
create policy "Participants read conversation messages" on public.messages for select to authenticated
using (exists (
  select 1 from public.conversations c
  where c.id = conversation_id and (select auth.uid()) in (c.brand_profile_id, c.creator_profile_id)
));
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;

-- Create a creator-facing notification when a brand sends an invitation.
create or replace function public.notify_new_brief_invitation()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  brief_title text;
begin
  select b.title into brief_title from public.briefs b where b.id = new.brief_id;
  insert into public.notifications(user_id, type, title, body, href)
  values (new.creator_profile_id, 'invitation_received', 'New project invitation',
    'A brand invited you to review: ' || coalesce(brief_title, 'a project'), '/invitations');
  return new;
end;
$$;
drop trigger if exists brief_shortlist_notify_insert on public.brief_shortlists;
create trigger brief_shortlist_notify_insert after insert on public.brief_shortlists
for each row execute function public.notify_new_brief_invitation();

-- Invitation decisions must be made through the RPCs below. On acceptance,
-- create exactly one conversation and notify the brand.
create or replace function public.handle_invitation_decision()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  brief_title text;
  conversation_uuid uuid;
begin
  if old.status = new.status then return new; end if;
  select b.title into brief_title from public.briefs b where b.id = new.brief_id;
  if new.status = 'accepted' then
    insert into public.conversations(shortlist_id, brief_id, brand_profile_id, creator_profile_id)
    select new.id, b.id, b.brand_profile_id, new.creator_profile_id
    from public.briefs b where b.id = new.brief_id
    on conflict (shortlist_id) do nothing;
    select c.id into conversation_uuid from public.conversations c where c.shortlist_id = new.id;
    insert into public.notifications(user_id, type, title, body, href)
    select b.brand_profile_id, 'invitation_accepted', 'Invitation accepted',
      'A creator accepted your invitation for: ' || coalesce(brief_title, 'your project'),
      '/messages/' || conversation_uuid::text
    from public.briefs b where b.id = new.brief_id;
  elsif new.status = 'declined' then
    insert into public.notifications(user_id, type, title, body, href)
    select b.brand_profile_id, 'invitation_declined', 'Invitation declined',
      'A creator declined your invitation for: ' || coalesce(brief_title, 'your project'), '/briefs'
    from public.briefs b where b.id = new.brief_id;
  end if;
  return new;
end;
$$;
drop trigger if exists brief_shortlist_notify_decision on public.brief_shortlists;
create trigger brief_shortlist_notify_decision after update of status on public.brief_shortlists
for each row execute function public.handle_invitation_decision();

-- Prevent a brand from accepting/declining an invitation through its broad
-- Phase 7B shortlist-management policy. Only the invited creator can change
-- pending -> accepted/declined; the RPC above the application layer also checks this.
create or replace function public.guard_invitation_status_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if old.status <> 'pending' or new.status not in ('accepted', 'declined')
      or auth.uid() is distinct from old.creator_profile_id
      or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'creator') then
      raise exception 'Only the invited creator can accept or decline a pending invitation.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists brief_shortlist_guard_status on public.brief_shortlists;
create trigger brief_shortlist_guard_status before update of status on public.brief_shortlists
for each row execute function public.guard_invitation_status_change();

create or replace function public.respond_to_invitation(invitation_id uuid, decision text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  invitation public.brief_shortlists%rowtype;
  result_conversation_id uuid;
begin
  if current_user_id is null then raise exception 'Sign in to respond to invitations.'; end if;
  if decision not in ('accepted', 'declined') then raise exception 'Invalid invitation decision.'; end if;
  if not exists (select 1 from public.profiles p where p.id = current_user_id and p.role = 'creator') then
    raise exception 'Only creator accounts can respond to invitations.';
  end if;
  select * into invitation from public.brief_shortlists s
  where s.id = invitation_id and s.creator_profile_id = current_user_id
  for update;
  if not found then raise exception 'Invitation not found.'; end if;
  if invitation.status <> 'pending' then raise exception 'This invitation has already been answered.'; end if;
  update public.brief_shortlists set status = decision, updated_at = now() where id = invitation_id;
  if decision = 'accepted' then
    select c.id into result_conversation_id from public.conversations c where c.shortlist_id = invitation_id;
  end if;
  return result_conversation_id;
end;
$$;
revoke all on function public.respond_to_invitation(uuid, text) from public, anon;
grant execute on function public.respond_to_invitation(uuid, text) to authenticated;

create or replace function public.send_conversation_message(target_conversation_id uuid, message_body text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  new_message_id uuid;
begin
  if current_user_id is null then raise exception 'Sign in to send a message.'; end if;
  if char_length(btrim(coalesce(message_body, ''))) not between 1 and 2000 then
    raise exception 'Messages must contain 1 to 2000 characters.';
  end if;
  if public.message_has_contact_details(message_body) then
    raise exception 'For your protection, contact details, links and social handles cannot be shared in chat.';
  end if;
  if not exists (select 1 from public.conversations c where c.id = target_conversation_id
    and current_user_id in (c.brand_profile_id, c.creator_profile_id)) then
    raise exception 'Conversation not found.';
  end if;
  insert into public.messages(conversation_id, sender_profile_id, body)
  values (target_conversation_id, current_user_id, btrim(message_body)) returning id into new_message_id;
  update public.conversations set last_message_at = now() where id = target_conversation_id;
  insert into public.notifications(user_id, type, title, body, href)
  select case when c.brand_profile_id = current_user_id then c.creator_profile_id else c.brand_profile_id end,
    'message_received', 'New message', 'You received a new project message.', '/messages/' || target_conversation_id::text
  from public.conversations c where c.id = target_conversation_id;
  return new_message_id;
end;
$$;
revoke all on function public.send_conversation_message(uuid, text) from public, anon;
grant execute on function public.send_conversation_message(uuid, text) to authenticated;

-- RPC is the only supported write path for invitation decisions and chat messages.
-- Brand shortlist inserts remain governed by the existing Phase 7B RLS policy.

-- ---------------------------------------------------------------------------
-- Phase 8 privacy hardening: creators can read the complete brief, but cannot
-- read the brand name until they accept. PostgreSQL table-level SELECT is
-- removed and replaced with column-level SELECT on every non-private field.
-- The brand name is exposed only through the guarded RPC below.
-- ---------------------------------------------------------------------------

revoke select on table public.briefs from public, anon, authenticated;
grant select (
  id,
  brand_profile_id,
  title,
  description,
  deliverable_type,
  style_tags,
  aspect_ratio,
  required_tools,
  required_skills,
  budget_min,
  budget_max,
  deadline_days,
  commercial_use,
  status,
  assigned_creator_profile_id,
  created_at,
  updated_at
) on table public.briefs to authenticated;

create or replace function public.get_visible_brief_brand_names(brief_ids uuid[])
returns table (brief_id uuid, brand_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, b.brand_name
  from public.briefs b
  where b.id = any(coalesce(brief_ids, array[]::uuid[]))
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and (
          (p.role = 'brand' and b.brand_profile_id = p.id)
          or
          (p.role = 'creator' and exists (
            select 1
            from public.brief_shortlists s
            where s.brief_id = b.id
              and s.creator_profile_id = p.id
              and s.status = 'accepted'
          ))
        )
    );
$$;
revoke all on function public.get_visible_brief_brand_names(uuid[]) from public, anon;
grant execute on function public.get_visible_brief_brand_names(uuid[]) to authenticated;
