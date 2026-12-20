-- 001_initial_schema.sql
-- Documents the schema ALREADY APPLIED on Neon project round-king-23647417, branch `dev`.
-- Reconstructed from the live database (read-only). No secrets.
-- Also applied to branch `production` (2026-12-20, after enabling Neon Auth + Data API there) for the Railway production environment.

create or replace function public.current_uid() returns text
  language sql stable set search_path to 'public'
as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', nullif(current_setting('request.jwt.claim.sub', true), '')) $$;

create table public.app_users (
  id text primary key,
  email text not null unique,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

create table public.profiles (
  id text primary key,
  owner_user_id text references public.app_users(id) on delete cascade,
  is_demo boolean not null default false,
  name text not null,
  age integer not null check (age >= 18 and age <= 120),
  occupation text not null default '',
  bio text not null default '',
  photo text,
  max_budget integer not null check (max_budget >= 0),
  areas text[] not null default '{}',
  smokes boolean not null default false,
  ok_with_smoker boolean not null default true,
  has_pet boolean not null default false,
  ok_with_pet boolean not null default true,
  keeps_kosher boolean not null default false,
  kosher_is_deal_breaker boolean not null default false,
  keeps_shabbat boolean not null default false,
  shabbat_is_deal_breaker boolean not null default false,
  cleanliness smallint not null check (cleanliness between 1 and 5),
  sleep smallint not null check (sleep between 1 and 5),
  presence smallint not null check (presence between 1 and 5),
  guests smallint not null check (guests between 1 and 5),
  noise smallint not null check (noise between 1 and 5),
  social_battery smallint not null check (social_battery between 1 and 5),
  weekend text not null check (weekend in ('trips','parties','couch','family','mixed')),
  hobbies text[] not null default '{}',
  shows text[] not null default '{}',
  music text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_owner_user_id_key on public.profiles (owner_user_id) where owner_user_id is not null;

create table public.swipes (
  from_profile_id text not null references public.profiles(id) on delete cascade,
  to_profile_id text not null references public.profiles(id) on delete cascade,
  direction text not null check (direction in ('like','pass')),
  created_at timestamptz not null default now(),
  primary key (from_profile_id, to_profile_id),
  check (from_profile_id <> to_profile_id)
);
create index swipes_to_profile_idx on public.swipes (to_profile_id);

create table public.matches (
  profile_a text not null references public.profiles(id) on delete cascade,
  profile_b text not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_a, profile_b),
  check (profile_a < profile_b)
);
create index matches_profile_b_idx on public.matches (profile_b);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id text not null references public.profiles(id) on delete cascade,
  recipient_id text not null references public.profiles(id) on delete cascade,
  body text not null,
  sent_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (least(sender_id, recipient_id), greatest(sender_id, recipient_id), sent_at);

create or replace function public.is_matched(x text, y text) returns boolean
  language sql stable security definer set search_path to 'public'
as $$ select exists (select 1 from public.matches where profile_a = least(x,y) and profile_b = greatest(x,y)) $$;

create or replace function public.is_demo_profile(x text) returns boolean
  language sql stable security definer set search_path to 'public'
as $$ select exists (select 1 from public.profiles where id = x and is_demo) $$;

create or replace function public.app_users_guard() returns trigger
  language plpgsql set search_path to 'public'
as $$ declare c jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb; begin new.id := public.current_uid(); if c ->> 'email' is not null then new.email := c ->> 'email'; end if; if tg_op = 'UPDATE' then new.created_at := old.created_at; end if; return new; end $$;

create trigger app_users_guard before insert or update on public.app_users
  for each row execute function app_users_guard();

alter table public.app_users enable row level security;
alter table public.profiles enable row level security;
alter table public.swipes enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;

grant select, insert, update on public.app_users to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.swipes to authenticated;
grant select, insert on public.matches to authenticated;
grant select, insert on public.messages to authenticated;

create policy app_users_insert_own on public.app_users for insert to authenticated with check (id = current_uid());
create policy app_users_select_own on public.app_users for select to authenticated using (id = current_uid());
create policy app_users_update_own on public.app_users for update to authenticated using (id = current_uid()) with check (id = current_uid());

create policy profiles_select_signed_in on public.profiles for select to authenticated using (true);
create policy profiles_insert_own on public.profiles for insert to authenticated with check (owner_user_id = current_uid() and id = current_uid() and not is_demo);
create policy profiles_update_own on public.profiles for update to authenticated using (owner_user_id = current_uid()) with check (owner_user_id = current_uid() and id = current_uid() and not is_demo);
create policy profiles_delete_own on public.profiles for delete to authenticated using (owner_user_id = current_uid());

create policy swipes_select_participant on public.swipes for select to authenticated using (from_profile_id = current_uid() or to_profile_id = current_uid());
create policy swipes_insert_own on public.swipes for insert to authenticated with check (from_profile_id = current_uid());
create policy swipes_update_own on public.swipes for update to authenticated using (from_profile_id = current_uid()) with check (from_profile_id = current_uid());
create policy swipes_delete_own on public.swipes for delete to authenticated using (from_profile_id = current_uid());

create policy matches_select_member on public.matches for select to authenticated using (current_uid() = profile_a or current_uid() = profile_b);
create policy matches_insert_member on public.matches for insert to authenticated with check (
  (current_uid() = profile_a or current_uid() = profile_b)
  and exists (select 1 from swipes s where s.from_profile_id = current_uid() and s.direction = 'like'
              and s.to_profile_id = case when matches.profile_a = current_uid() then matches.profile_b else matches.profile_a end));

create policy messages_select_participant on public.messages for select to authenticated using (sender_id = current_uid() or recipient_id = current_uid());
create policy messages_insert_own on public.messages for insert to authenticated with check (
  (sender_id = current_uid() and is_matched(sender_id, recipient_id))
  or (recipient_id = current_uid() and is_demo_profile(sender_id) and is_matched(sender_id, recipient_id)));
