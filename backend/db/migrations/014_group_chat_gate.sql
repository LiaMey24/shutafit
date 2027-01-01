-- The group chat opens only when every two accepted members have a mutual match and at least 60% compatibility.
-- Signed-in users can also reach the database through Neon's Data API, so the rule lives here and not only in the app.

-- Same calculation as matchPercent in frontend/src/matching/preferences.ts (e2e/tests/group-chat.spec.ts compares them):
-- weighted similarity of the living habits both answered, less 5 points per "prefer not" clash, in either direction.
create function public.prefer_not_count(a public.profiles, b public.profiles) returns integer
  language sql immutable set search_path to 'public'
as $$
  select (coalesce(a.ok_with_smoker and a.roommate_prefs->>'smoking' = '2' and b.smokes, false))::int
       + (coalesce(a.ok_with_pet and (a.pet_attitude = 'preferNot' or a.roommate_prefs->>'pets' = '2') and b.has_pet, false))::int
       + (coalesce(not (a.keeps_shabbat and a.shabbat_is_deal_breaker) and a.roommate_prefs->>'shabbat' = '2' and b.keeps_shabbat, false))::int
       + (coalesce(not (a.keeps_kosher and a.kosher_is_deal_breaker) and a.roommate_prefs->>'kosher' = '2' and b.keeps_kosher, false))::int
       + (coalesce(a.roommate_prefs->>'vegetarianKitchen' = '2' and b.lifestyle && array['vegetarian','vegan'], false))::int
       + (coalesce(a.roommate_prefs->>'veganKitchen' = '2' and 'vegan' = any(b.lifestyle), false))::int
$$;

create function public.pair_match_percent(a public.profiles, b public.profiles) returns integer
  language plpgsql immutable set search_path to 'public'
as $$
declare
  -- Order and floating-point type follow the app, so both round the same way.
  weights constant float8[] := array[0.25, 0.2, 0.15, 0.1, 0.1, 0.1];
  x constant int[] := array[a.cleanliness, a.noise, a.presence, a.guests, a.partner, a.social_battery];
  y constant int[] := array[b.cleanliness, b.noise, b.presence, b.guests, b.partner, b.social_battery];
  total float8 := 0;
  weight float8 := 0;
begin
  for i in 1..6 loop
    continue when coalesce(x[i], 0) = 0 or coalesce(y[i], 0) = 0;
    total := total + weights[i] * (1 - abs(x[i] - y[i])::float8 / 4);
    weight := weight + weights[i];
  end loop;
  return greatest(0, floor(100 * (case when weight > 0 then total / weight else 0.5 end) + 0.5)::int
    - 5 * (prefer_not_count(a, b) + prefer_not_count(b, a)));
end $$;

-- Helpers for the two functions below only: called directly they would answer about any two people.
revoke all on function public.prefer_not_count(public.profiles, public.profiles) from public, authenticated;
revoke all on function public.pair_match_percent(public.profiles, public.profiles) from public, authenticated;

-- Every pair of accepted members, for an accepted member of that group only. Joining a group is consent to
-- show the other members whether you matched. Two demo profiles cannot swipe each other, so they count as matched.
create function public.group_pairs(g uuid) returns table (a text, b text, matched boolean, score integer)
  language sql stable security definer set search_path to 'public'
as $$
  select p.id, q.id,
         (p.is_demo and q.is_demo) or exists (select 1 from public.matches t
           where t.profile_a = least(p.id, q.id) and t.profile_b = greatest(p.id, q.id)),
         public.pair_match_percent(p, q)
  from public.group_members m
  join public.group_members n on n.group_id = m.group_id and m.profile_id < n.profile_id
  join public.profiles p on p.id = m.profile_id
  join public.profiles q on q.id = n.profile_id
  where m.group_id = g and m.status = 'accepted' and n.status = 'accepted' and public.my_group_status(g) = 'accepted'
$$;

create function public.group_chat_open(g uuid) returns boolean
  language sql stable security definer set search_path to 'public'
as $$
  select coalesce(public.my_group_status(g) = 'accepted', false)
     and exists (select 1 from public.group_pairs(g))
     and not exists (select 1 from public.group_pairs(g) x where not x.matched or x.score < 60)
$$;

revoke all on function public.group_pairs(uuid), public.group_chat_open(uuid) from public;
grant execute on function public.group_pairs(uuid), public.group_chat_open(uuid) to authenticated;

alter policy group_messages_select on public.group_messages using (group_chat_open(group_id));
alter policy group_messages_insert on public.group_messages
  with check (sender_id = current_uid() and group_chat_open(group_id));
