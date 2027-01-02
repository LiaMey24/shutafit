-- Gender and wanted move-in month, until now kept only in the browser, so logging out erased them.
--
-- Both are optional: NULL gender means "did not say", NULL move_in means "flexible". A month is 'YYYY-MM'.
-- Nothing ties it to today's date: a month that has passed stays valid, or the old row could no longer be updated.
-- The table's existing RLS policies and grants cover the new columns. Demo rows stay empty: the app takes the demo
-- profiles from its own seed data.

alter table public.profiles
  add column gender text check (gender in ('f', 'm')),
  add column move_in text check (move_in ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
