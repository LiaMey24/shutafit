-- 010_partner_habit.sql
-- The hosting question is now two: guests = how often friends visit, partner = how often a partner visits.
-- partner stays null for profiles saved before the split, and matching skips it for them.
-- The table's existing RLS policies and grants cover the new column.

alter table public.profiles add column partner smallint check (partner between 1 and 5);

update public.profiles p set partner = v.partner
from (values
  ('d1', 1),
  ('d2', 4),
  ('d3', 1),
  ('d4', 4),
  ('d5', 1),
  ('d6', 1),
  ('d7', 4),
  ('d8', 3),
  ('d9', 2),
  ('d10', 1),
  ('d11', 4),
  ('d12', 1),
  ('d13', 5),
  ('d14', 1),
  ('d15', 3),
  ('d16', 5),
  ('d17', 4),
  ('d18', 2),
  ('d19', 1),
  ('d20', 3)
) as v(id, partner)
where p.id = v.id and p.is_demo;
