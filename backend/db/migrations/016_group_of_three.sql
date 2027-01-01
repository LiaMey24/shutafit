-- A group starts with three people. A fourth can join only once all three are in, the three meet the group-chat rule,
-- and the newcomer meets it with each of them. Four is the most (it was five); larger existing groups are left as they are.

create function public.group_pair_ok(p public.profiles, q public.profiles) returns boolean
  language sql stable set search_path to 'public'
as $$
  select ((p.is_demo and q.is_demo) or exists (select 1 from public.matches t
           where t.profile_a = least(p.id, q.id) and t.profile_b = greatest(p.id, q.id)))
     and public.pair_match_percent(p, q) >= 60
$$;

create function public.group_accepts_fourth(g uuid, candidate text) returns boolean
  language sql stable security definer set search_path to 'public'
as $$
  with three as (
    select p as profile, m.status from public.group_members m join public.profiles p on p.id = m.profile_id
    where m.group_id = g and m.profile_id <> candidate
  ), newcomer as (select p as profile from public.profiles p where p.id = candidate)
  select (select count(*) = 3 and bool_and(status = 'accepted') from three)
     and exists (select 1 from newcomer)
     and not exists (select 1 from three a join three b on (a.profile).id < (b.profile).id
                     where not public.group_pair_ok(a.profile, b.profile))
     and not exists (select 1 from three a cross join newcomer n where not public.group_pair_ok(a.profile, n.profile))
$$;

-- Helpers: called directly they would answer about any two people or any group.
revoke all on function public.group_pair_ok(public.profiles, public.profiles) from public, authenticated;
revoke all on function public.group_accepts_fourth(uuid, text) from public, authenticated;

-- My matches who could be the fourth in a group I am in.
create function public.group_fourth_candidates(g uuid) returns setof text
  language sql stable security definer set search_path to 'public'
as $$
  select case when t.profile_a = current_uid() then t.profile_b else t.profile_a end
  from public.matches t
  where current_uid() in (t.profile_a, t.profile_b)
    and public.my_group_status(g) = 'accepted'
    and not exists (select 1 from public.group_members m where m.group_id = g
                    and m.profile_id = case when t.profile_a = current_uid() then t.profile_b else t.profile_a end)
    and public.group_accepts_fourth(g, case when t.profile_a = current_uid() then t.profile_b else t.profile_a end)
$$;

revoke all on function public.group_fourth_candidates(uuid) from public;
grant execute on function public.group_fourth_candidates(uuid) to authenticated;

create or replace function public.group_members_cap() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$
declare
  others integer;
begin
  -- Serialises concurrent invitations to one group.
  perform pg_advisory_xact_lock(hashtext(new.group_id::text));
  select count(*) into others from public.group_members where group_id = new.group_id and profile_id <> new.profile_id;
  if others >= 4 then
    raise exception 'group is full' using errcode = '23514';
  end if;
  if others = 3 and not public.group_accepts_fourth(new.group_id, new.profile_id) then
    raise exception 'a fourth member must meet the group rule' using errcode = '23514';
  end if;
  return new;
end $$;
