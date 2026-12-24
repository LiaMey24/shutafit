-- Roommate groups: membership by consent, group chat. A group has at most 5 members (invited included).

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_by text not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  profile_id text not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('invited','accepted')),
  invited_by text not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, profile_id)
);
create index group_members_profile_idx on public.group_members (profile_id);

create table public.group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  sender_id text not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  sent_at timestamptz not null default now()
);
create index group_messages_group_idx on public.group_messages (group_id, sent_at);

-- The helpers only ever answer about the caller (current_uid), and are security definer
-- so that policies on group_members do not recurse into themselves.
create function public.my_group_status(g uuid) returns text
  language sql stable security definer set search_path to 'public'
as $$ select status from public.group_members where group_id = g and profile_id = current_uid() $$;

-- True only while the group I just created has no members yet.
create function public.can_bootstrap_group(g uuid) returns boolean
  language sql stable security definer set search_path to 'public'
as $$ select exists (select 1 from public.groups where id = g and created_by = current_uid())
      and not exists (select 1 from public.group_members where group_id = g) $$;

create function public.group_members_cap() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$ begin
  -- Serialises concurrent invitations to one group.
  perform pg_advisory_xact_lock(hashtext(new.group_id::text));
  if (select count(*) from public.group_members where group_id = new.group_id and profile_id <> new.profile_id) >= 5 then
    raise exception 'group is full' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger group_members_cap before insert on public.group_members
  for each row execute function public.group_members_cap();

-- A group with no real member left is deleted, together with its chat.
create function public.group_members_cleanup() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$ begin
  delete from public.groups g where g.id = old.group_id and not exists (
    select 1 from public.group_members m join public.profiles p on p.id = m.profile_id
    where m.group_id = g.id and m.status = 'accepted' and not p.is_demo);
  return null;
end $$;
create trigger group_members_cleanup after delete on public.group_members
  for each row execute function public.group_members_cleanup();

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_messages enable row level security;

grant select, insert on public.groups to authenticated;
grant select, insert, delete on public.group_members to authenticated;
grant update (status) on public.group_members to authenticated;
grant select, insert on public.group_messages to authenticated;

create policy groups_select_member on public.groups for select to authenticated
  using (created_by = current_uid() or my_group_status(id) is not null);
create policy groups_insert_own on public.groups for insert to authenticated with check (created_by = current_uid());

create policy group_members_select on public.group_members for select to authenticated
  using (my_group_status(group_id) is not null);
create policy group_members_insert on public.group_members for insert to authenticated with check (
  invited_by = current_uid() and (
    -- the creator joins their new group
    (profile_id = current_uid() and status = 'accepted' and can_bootstrap_group(group_id))
    -- a member invites one of their matches; demo profiles accept at once, real people must accept themselves
    or (profile_id <> current_uid() and my_group_status(group_id) = 'accepted' and is_matched(current_uid(), profile_id)
        and status = case when is_demo_profile(profile_id) then 'accepted' else 'invited' end)));
create policy group_members_accept_own on public.group_members for update to authenticated
  using (profile_id = current_uid()) with check (profile_id = current_uid() and status = 'accepted');
create policy group_members_leave_own on public.group_members for delete to authenticated
  using (profile_id = current_uid());

create policy group_messages_select on public.group_messages for select to authenticated
  using (my_group_status(group_id) = 'accepted');
create policy group_messages_insert on public.group_messages for insert to authenticated
  with check (sender_id = current_uid() and my_group_status(group_id) = 'accepted');
