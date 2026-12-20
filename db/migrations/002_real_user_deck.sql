-- 002_real_user_deck.sql
-- Applied on Neon project round-king-23647417, branches `dev` and `production`.
-- Tightens matches INSERT: a match with a REAL user requires that the other side already liked me
-- (visible to me through swipes_select_participant). Demo profiles keep the simulated like-back.
-- Everything else needed for real-user decks (profiles readable by signed-in users, swipes to me
-- readable, messages between matched users) already existed in 001.

drop policy matches_insert_member on public.matches;
create policy matches_insert_member on public.matches for insert to authenticated with check (
  (current_uid() = profile_a or current_uid() = profile_b)
  and exists (
    select 1 from swipes s
    where s.from_profile_id = current_uid() and s.direction = 'like'
      and s.to_profile_id = case when matches.profile_a = current_uid() then matches.profile_b else matches.profile_a end)
  and (
    is_demo_profile(case when matches.profile_a = current_uid() then matches.profile_b else matches.profile_a end)
    or exists (
      select 1 from swipes t
      where t.to_profile_id = current_uid() and t.direction = 'like'
        and t.from_profile_id = case when matches.profile_a = current_uid() then matches.profile_b else matches.profile_a end)));
