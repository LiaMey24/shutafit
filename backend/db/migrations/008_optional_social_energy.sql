-- Sign-up no longer asks the social-energy question, so a profile can have none. The 1-5 check stays for answers that exist.
-- (weekend, hobbies, shows and music already allow an empty list; weekend became a list in 006.)
alter table public.profiles alter column social_battery drop not null;
