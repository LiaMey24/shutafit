-- Unmatching ends the match for both people. It used to be remembered only in one browser.
-- Nothing already stored is changed: every existing match stays, and every existing message stays visible.

-- When each pair last unmatched. Both devices read it to drop what they still hold. It does not say who unmatched.
create table public.unmatches (
  profile_a text not null references public.profiles(id) on delete cascade,
  profile_b text not null references public.profiles(id) on delete cascade,
  unmatched_at timestamptz not null,
  primary key (profile_a, profile_b),
  check (profile_a < profile_b)
);
create index unmatches_profile_b_idx on public.unmatches (profile_b);
alter table public.unmatches enable row level security;
revoke all on public.unmatches from authenticated;
grant select on public.unmatches to authenticated;
create policy unmatches_select_member on public.unmatches for select to authenticated
  using (current_uid() = profile_a or current_uid() = profile_b);

-- The chat of an ended match stays in the database, but neither side can read it, also after a new match.
alter table public.messages add column hidden_at timestamptz;
alter policy messages_select_participant on public.messages
  using ((sender_id = current_uid() or recipient_id = current_uid()) and hidden_at is null);

-- Signed-in users reach these tables through Neon's Data API too: a match ends only through unmatch(),
-- and nobody edits or deletes a message, or chooses whether it is hidden.
revoke update, delete on public.matches from authenticated;
revoke insert, update, delete on public.messages from authenticated;
grant insert (id, sender_id, recipient_id, body, sent_at) on public.messages to authenticated;

-- Held to the end of the transaction, so that an unmatch and a write about the same two people never overlap.
create function public.pair_lock(x text, y text) returns void
  language sql volatile set search_path to 'public'
as $$ select pg_advisory_xact_lock(hashtextextended(least(x, y) || chr(1) || greatest(x, y), 0)) $$;

-- Ends my match with `peer`: the match and both likes are deleted, the chat is hidden, and I leave the groups we share.
-- Without a match nothing changes, so repeating it is harmless and it cannot remove anyone's like by itself.
create function public.unmatch(peer text) returns void
  language plpgsql volatile security definer set search_path to 'public', 'pg_temp'
as $$
declare
  me text := public.current_uid();
begin
  if me is null or peer is null or peer = me then return; end if;
  perform public.pair_lock(me, peer);
  delete from public.matches where profile_a = least(me, peer) and profile_b = greatest(me, peer);
  if not found then return; end if;

  delete from public.swipes
    where (from_profile_id = me and to_profile_id = peer) or (from_profile_id = peer and to_profile_id = me);
  update public.messages set hidden_at = now()
    where hidden_at is null and ((sender_id = me and recipient_id = peer) or (sender_id = peer and recipient_id = me));
  -- Milliseconds: the app compares this time, and JavaScript keeps no more than that.
  insert into public.unmatches (profile_a, profile_b, unmatched_at)
    values (least(me, peer), greatest(me, peer), date_trunc('milliseconds', clock_timestamp()))
    on conflict (profile_a, profile_b) do update set unmatched_at = excluded.unmatched_at;

  -- Pending invitations between the two are cancelled.
  delete from public.group_members where status = 'invited'
    and ((profile_id = peer and invited_by = me) or (profile_id = me and invited_by = peer));
  -- The one who unmatched leaves (or declines) every group the other is in. 004's trigger removes a group
  -- that is left without a real member.
  delete from public.group_members m where m.profile_id = me
    and exists (select 1 from public.group_members o where o.group_id = m.group_id and o.profile_id = peer);
end $$;

-- A message or a match that was on its way while the other side unmatched must not get through. The policies look
-- at the data as it was when the statement began; these look again after waiting for the unmatch to finish.
create function public.messages_still_matched() returns trigger
  language plpgsql volatile security definer set search_path to 'public', 'pg_temp'
as $$ begin
  -- Only about the caller's own chats, so the error tells nobody about other people.
  if public.current_uid() in (new.sender_id, new.recipient_id) then
    perform public.pair_lock(new.sender_id, new.recipient_id);
    if not exists (select 1 from public.matches
        where profile_a = least(new.sender_id, new.recipient_id) and profile_b = greatest(new.sender_id, new.recipient_id)) then
      raise exception 'not matched' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger messages_still_matched before insert on public.messages
  for each row execute function public.messages_still_matched();

create function public.matches_still_liked() returns trigger
  language plpgsql volatile security definer set search_path to 'public', 'pg_temp'
as $$
declare
  me text := public.current_uid();
  peer text := case when new.profile_a = me then new.profile_b else new.profile_a end;
begin
  if me in (new.profile_a, new.profile_b) then
    perform public.pair_lock(new.profile_a, new.profile_b);
    -- A repeated insert of an existing match is left to the conflict clause.
    if not exists (select 1 from public.matches where profile_a = new.profile_a and profile_b = new.profile_b)
      and (not exists (select 1 from public.swipes where from_profile_id = me and to_profile_id = peer and direction = 'like')
        or (not public.is_demo_profile(peer)
          and not exists (select 1 from public.swipes where from_profile_id = peer and to_profile_id = me and direction = 'like'))) then
      raise exception 'not liked' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger matches_still_liked before insert on public.matches
  for each row execute function public.matches_still_liked();

revoke all on function public.pair_lock(text, text), public.messages_still_matched(), public.matches_still_liked() from public, authenticated;
revoke all on function public.unmatch(text) from public;
grant execute on function public.unmatch(text) to authenticated;
do $$ begin
  -- Neon's role for visitors who are not signed in (absent in tests).
  if exists (select 1 from pg_roles where rolname = 'anonymous') then
    revoke all on function public.unmatch(text), public.pair_lock(text, text) from anonymous;
    revoke all on public.unmatches from anonymous;
  end if;
end $$;
