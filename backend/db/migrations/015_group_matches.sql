-- Group matches: which of MY mutual matches could live together with me and with each other, by the same rule
-- that opens a group chat (a mutual match and at least 60% in every pair; two demo profiles count as matched).
-- It answers only about the caller's own matches, but does tell the caller that two of them matched each other:
-- that is what a group match is.
create function public.my_group_match_pairs() returns table (a text, b text, score integer)
  language sql stable security definer set search_path to 'public'
as $$
  with mine as (
    select p as profile, public.pair_match_percent(me, p) as score
    from public.profiles me
    join public.matches t on me.id in (t.profile_a, t.profile_b)
    join public.profiles p on p.id = case when t.profile_a = me.id then t.profile_b else t.profile_a end
    where me.id = current_uid()
  )
  select (x.profile).id, (y.profile).id, public.pair_match_percent(x.profile, y.profile)
  from mine x join mine y on (x.profile).id < (y.profile).id
  where x.score >= 60 and y.score >= 60
    and public.pair_match_percent(x.profile, y.profile) >= 60
    and (((x.profile).is_demo and (y.profile).is_demo) or exists (select 1 from public.matches t
      where t.profile_a = least((x.profile).id, (y.profile).id) and t.profile_b = greatest((x.profile).id, (y.profile).id)))
$$;

revoke all on function public.my_group_match_pairs() from public;
grant execute on function public.my_group_match_pairs() to authenticated;
