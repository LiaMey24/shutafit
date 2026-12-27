-- 013_step4_scenarios.sql
-- Step 4: the sleep-hours question was removed and a weekend scale (1 = mostly out, 5 = mostly home) was added.
-- sleep stays for old rows and older clients, but is no longer required.
-- weekend_home stays null for profiles saved before this, and matching skips it for them.

alter table public.profiles alter column sleep drop not null;
alter table public.profiles add column weekend_home smallint check (weekend_home between 1 and 5);

update public.profiles p set weekend_home = v.home
from (values
  ('d1', 1),
  ('d2', 5),
  ('d3', 5),
  ('d4', 4),
  ('d5', 2),
  ('d6', 1),
  ('d7', 4),
  ('d8', 4),
  ('d9', 1),
  ('d10', 4),
  ('d11', 5),
  ('d12', 2),
  ('d13', 3),
  ('d14', 5),
  ('d15', 4),
  ('d16', 1),
  ('d17', 2),
  ('d18', 5),
  ('d19', 5),
  ('d20', 1)
) as v(id, home)
where p.id = v.id and p.is_demo;

-- "Hiking" is no longer offered (the travel hobby is now just "trips"): demo profiles show the latter.
update public.profiles set hobbies = array_replace(hobbies, 'hiking', 'travel') where is_demo;
