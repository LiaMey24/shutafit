-- Neon's Data API gives `authenticated` full access to every new table by default, so the narrower
-- grants in 004 did not take anything away: a member could rewrite group_id or invited_by on their own row
-- and so enter a group they were never invited to. Start from nothing and grant only what the app needs.
-- (005 and 006 belong to the pet and questionnaire changes; the files do not depend on each other.)
revoke all on public.groups, public.group_members, public.group_messages from authenticated;

grant select, insert on public.groups to authenticated;
grant select, insert, delete on public.group_members to authenticated;
grant update (status) on public.group_members to authenticated;
grant select, insert on public.group_messages to authenticated;
