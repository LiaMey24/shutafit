-- Sign-up asks only the five living habits now, so a profile may have no social-energy answer. The 1-5 check stays for answers that exist.
-- (weekend, hobbies, shows and music already accept an empty list; weekend became a list in 006.)
alter table public.profiles alter column social_battery drop not null;
