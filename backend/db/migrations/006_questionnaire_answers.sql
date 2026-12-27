-- The weekend question takes several answers. 'parties' and 'mixed' are no longer offered,
-- so those answers become empty and the person picks again when editing the profile.
alter table public.profiles drop constraint profiles_weekend_check;
alter table public.profiles alter column weekend type text[]
  using case when weekend in ('trips','couch','family') then array[weekend] else '{}'::text[] end;
alter table public.profiles add constraint profiles_weekend_check
  check (weekend <@ array['trips','couch','family','hosting','work','sleep']::text[]);

update public.profiles set weekend = array['trips'] where id = 'd1' and is_demo;
update public.profiles set weekend = array['couch'] where id = 'd2' and is_demo;
update public.profiles set weekend = array['couch'] where id = 'd3' and is_demo;
update public.profiles set weekend = array['hosting','sleep'] where id = 'd4' and is_demo;
update public.profiles set weekend = array['family'] where id = 'd5' and is_demo;
update public.profiles set weekend = array['trips'] where id = 'd6' and is_demo;
update public.profiles set weekend = array['work','sleep'] where id = 'd7' and is_demo;
update public.profiles set weekend = array['hosting','sleep'] where id = 'd8' and is_demo;
update public.profiles set weekend = array['trips'] where id = 'd9' and is_demo;
update public.profiles set weekend = array['hosting','work'] where id = 'd10' and is_demo;
update public.profiles set weekend = array['couch'] where id = 'd11' and is_demo;
update public.profiles set weekend = array['family'] where id = 'd12' and is_demo;
update public.profiles set weekend = array['hosting','trips'] where id = 'd13' and is_demo;
update public.profiles set weekend = array['couch'] where id = 'd14' and is_demo;
update public.profiles set weekend = array['hosting'] where id = 'd15' and is_demo;
update public.profiles set weekend = array['trips'] where id = 'd16' and is_demo;
update public.profiles set weekend = array['family'] where id = 'd17' and is_demo;
update public.profiles set weekend = array['hosting','couch'] where id = 'd18' and is_demo;
update public.profiles set weekend = array['couch'] where id = 'd19' and is_demo;
update public.profiles set weekend = array['trips'] where id = 'd20' and is_demo;

-- TV question: crime and anime are no longer offered.
update public.profiles set shows = array_remove(array_remove(shows, 'crime'), 'anime')
  where shows && array['crime','anime'];

update public.profiles set shows = array['scifi'] where id = 'd2' and is_demo;
update public.profiles set shows = array['sporttv'] where id = 'd6' and is_demo;
update public.profiles set shows = array['drama'] where id = 'd7' and is_demo;
update public.profiles set shows = array['drama','comedy'] where id = 'd11' and is_demo;
update public.profiles set shows = array['scifi'] where id = 'd14' and is_demo;
update public.profiles set shows = array['sporttv','comedy'] where id = 'd18' and is_demo;
update public.profiles set shows = array['scifi'] where id = 'd19' and is_demo;

-- Music question: indie, classical and silence are no longer offered.
update public.profiles set music = array_remove(array_remove(array_remove(music, 'indie'), 'classical'), 'silence')
  where music && array['indie','classical','silence'];

update public.profiles set music = array['pop'] where id = 'd1' and is_demo;
update public.profiles set music = array['israeli'] where id = 'd3' and is_demo;
update public.profiles set music = array['israeli'] where id = 'd7' and is_demo;
update public.profiles set music = array['rock'] where id = 'd8' and is_demo;
update public.profiles set music = array['israeli'] where id = 'd9' and is_demo;
update public.profiles set music = array['hiphop'] where id = 'd11' and is_demo;
update public.profiles set music = array['israeli'] where id = 'd12' and is_demo;
update public.profiles set music = array['electronic'] where id = 'd14' and is_demo;
update public.profiles set music = array['rock'] where id = 'd16' and is_demo;
update public.profiles set music = array['israeli'] where id = 'd19' and is_demo;
update public.profiles set music = array['pop'] where id = 'd20' and is_demo;

-- Hobbies: mixology was replaced by writing.
update public.profiles set hobbies = array_remove(hobbies, 'cocktails') where 'cocktails' = any(hobbies);

update public.profiles set hobbies = array['instrument','dancing'] where id = 'd4' and is_demo;
update public.profiles set hobbies = array['instrument','dancing'] where id = 'd8' and is_demo;
update public.profiles set hobbies = array['boardgames','gaming'] where id = 'd10' and is_demo;
update public.profiles set hobbies = array['cooking','hiking'] where id = 'd13' and is_demo;
