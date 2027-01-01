-- The API checks these too, but signed-in users can also write through the Neon Data API, which only the database limits.
-- The numbers are the app's own (frontend/src/data/areas.ts, the name and bio fields); a photo from the crop step stays
-- under 200,000 characters, so 400,000 rejects none.
-- An empty area (NULL) or a nested list would crash the deck of everyone who sees the profile.
create function public.areas_valid(a text[]) returns boolean
  language sql immutable set search_path to 'public'
as $$
  select coalesce(array_ndims(a), 1) = 1
     and not exists (select 1 from unnest(a) x where x is null or char_length(x) > 30)
$$;

alter table public.profiles
  add constraint profiles_areas_valid check (public.areas_valid(areas)),
  add constraint profiles_name_length check (char_length(name) <= 100),
  add constraint profiles_bio_length check (char_length(bio) <= 200),
  add constraint profiles_photo_size check (char_length(photo) <= 400000);
