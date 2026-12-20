-- 004_role_grants.sql
-- Schema and function grants for the Data API role `authenticated`. Branch `dev` got these when its
-- Data API was provisioned; `production` needs them explicitly. Idempotent: safe on both branches.
-- (Table grants are in 001. No default privileges: grant each new table explicitly.)
grant usage on schema public to authenticated;
grant execute on function public.current_uid() to authenticated;
grant execute on function public.app_users_guard() to authenticated;
revoke all on function public.is_matched(text, text) from public;
grant execute on function public.is_matched(text, text) to authenticated;
revoke all on function public.is_demo_profile(text) from public;
grant execute on function public.is_demo_profile(text) to authenticated;
