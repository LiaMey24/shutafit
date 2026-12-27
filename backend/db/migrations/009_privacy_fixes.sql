-- Signed-in users can also reach the database through Neon's Data API, so these rules must hold without our backend.

-- Answers only about the caller's own matches: it used to tell anyone whether any two people had matched.
-- Every policy that uses it already asks about the caller.
create or replace function public.is_matched(x text, y text) returns boolean
  language sql stable security definer set search_path to 'public'
as $$ select exists (select 1 from public.matches
      where profile_a = least(x,y) and profile_b = greatest(x,y) and current_uid() in (x, y)) $$;

-- I see my own swipes and who liked me, but not who passed on me.
alter policy swipes_select_participant on public.swipes
  using (from_profile_id = current_uid() or (to_profile_id = current_uid() and direction = 'like'));

-- A photo is an embedded picture, never a web address: loading one would show every viewer's IP address to its owner.
-- The app only ever saves embedded JPEGs, so anything else was not put there by it.
update public.profiles set photo = null where photo !~ '^data:image/(jpeg|png|webp);base64,';
alter table public.profiles add constraint profiles_photo_embedded
  check (photo ~ '^data:image/(jpeg|png|webp);base64,');
