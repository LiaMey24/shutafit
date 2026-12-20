-- The backend runs every user query as `authenticated`, so Row Level Security applies.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  execute format('grant authenticated to %I with set true', current_user);
end $$;
grant usage on schema public to authenticated;
