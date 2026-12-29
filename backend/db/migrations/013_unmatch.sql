-- Unmatching removes the match for both people. It used to be remembered only in one browser.
-- Safe to run more than once.

-- The latest time each pair unmatched. Both devices read it to drop what they still hold.
create table if not exists public.unmatches (
  profile_a text not null references public.profiles(id) on delete cascade,
  profile_b text not null references public.profiles(id) on delete cascade,
  unmatched_at timestamptz not null,
  primary key (profile_a, profile_b),
  check (profile_a < profile_b)
);
create index if not exists unmatches_profile_b_idx on public.unmatches (profile_b);
alter table public.unmatches enable row level security;
revoke all on public.unmatches from authenticated;
grant select on public.unmatches to authenticated;
drop policy if exists unmatches_select_member on public.unmatches;
create policy unmatches_select_member on public.unmatches for select to authenticated
  using (current_uid() = profile_a or current_uid() = profile_b);

-- The chat of an ended match stays in the database, but neither side can read it, also after a new match.
alter table public.messages add column if not exists hidden_at timestamptz;
drop policy if exists messages_select_participant on public.messages;
create policy messages_select_participant on public.messages for select to authenticated
  using ((sender_id = current_uid() or recipient_id = current_uid()) and hidden_at is null);

-- Signed-in users reach these tables through Neon's Data API too: matches end only through unmatch(),
-- and nobody edits a message or chooses whether it is hidden.
revoke update, delete on public.matches from authenticated;
revoke insert, update, delete on public.messages from authenticated;
grant insert (id, sender_id, recipient_id, body, sent_at) on public.messages to authenticated;

-- Held to the end of the transaction, so that an unmatch and a write about the same two people never overlap.
create or replace function public.pair_lock(x text, y text) returns void
  language sql volatile set search_path to 'public'
as $$ select pg_advisory_xact_lock(hashtextextended(least(x, y) || chr(1) || greatest(x, y), 0)) $$;

-- Ends my match with `peer`: the match and both likes are deleted and the chat is hidden. Returns when this pair
-- last unmatched; without a match nothing changes (null if they never unmatched), so repeating it is harmless.
create or replace function public.unmatch(peer text) returns timestamptz
  language plpgsql volatile security definer set search_path to 'public', 'pg_temp'
as $$
declare
  me text := public.current_uid();
  a text := least(me, peer);
  b text := greatest(me, peer);
  ended timestamptz;
begin
  if me is null or peer is null or peer = me then return null; end if;
  perform public.pair_lock(a, b);
  delete from public.matches where profile_a = a and profile_b = b;
  if not found then
    return (select unmatched_at from public.unmatches where profile_a = a and profile_b = b);
  end if;
  -- Milliseconds: the app compares this time, and JavaScript keeps no more than that.
  ended := date_trunc('milliseconds', clock_timestamp());
  delete from public.swipes
    where (from_profile_id = me and to_profile_id = peer) or (from_profile_id = peer and to_profile_id = me);
  update public.messages set hidden_at = ended
    where hidden_at is null and ((sender_id = me and recipient_id = peer) or (sender_id = peer and recipient_id = me));
  insert into public.unmatches (profile_a, profile_b, unmatched_at) values (a, b, ended)
    on conflict (profile_a, profile_b) do update set unmatched_at = excluded.unmatched_at;
  return ended;
end $$;
revoke all on function public.unmatch(text) from public;
do $$ begin
  -- Neon's role for visitors who are not signed in (absent in tests).
  if exists (select 1 from pg_roles where rolname = 'anonymous') then
    revoke all on function public.unmatch(text) from anonymous;
    revoke all on public.unmatches from anonymous;
  end if;
end $$;
grant execute on function public.unmatch(text) to authenticated;

-- A message or a match that was on its way while the other side unmatched must not get through. The policies look
-- at the data as it was when the statement began; these look again after waiting for the unmatch to finish.
create or replace function public.messages_still_matched() returns trigger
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
drop trigger if exists messages_still_matched on public.messages;
create trigger messages_still_matched before insert on public.messages
  for each row execute function public.messages_still_matched();

create or replace function public.matches_still_liked() returns trigger
  language plpgsql volatile security definer set search_path to 'public', 'pg_temp'
as $$
declare
  me text := public.current_uid();
  peer text := case when new.profile_a = me then new.profile_b else new.profile_a end;
begin
  if me in (new.profile_a, new.profile_b) then
    perform public.pair_lock(new.profile_a, new.profile_b);
    if not exists (select 1 from public.matches where profile_a = new.profile_a and profile_b = new.profile_b)
      and (not exists (select 1 from public.swipes where from_profile_id = me and to_profile_id = peer and direction = 'like')
        or (not public.is_demo_profile(peer)
          and not exists (select 1 from public.swipes where from_profile_id = peer and to_profile_id = me and direction = 'like'))) then
      raise exception 'not liked' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists matches_still_liked on public.matches;
create trigger matches_still_liked before insert on public.matches
  for each row execute function public.matches_still_liked();
