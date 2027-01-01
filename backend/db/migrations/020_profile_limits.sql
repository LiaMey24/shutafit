-- The API checks these too, but signed-in users can also write through the Neon Data API, which only the database limits.
-- The numbers are the app's own where it has one. Every list is far above what its picker can hold. A photo from the crop
-- step stays under 200,000 characters, so 400,000 rejects none.
-- An empty area (NULL) or a nested list would crash the deck of everyone who sees the profile.
create function public.short_list(a text[], max_items integer) returns boolean
  language sql immutable set search_path to 'public'
as $$
  select coalesce(array_ndims(a), 1) = 1
     and coalesce(cardinality(a), 0) <= max_items
     and not exists (select 1 from unnest(a) x where x is null or char_length(x) > 30)
$$;

alter table public.profiles
  add constraint profiles_name_length check (char_length(name) <= 100),
  add constraint profiles_occupation_length check (char_length(occupation) <= 100),
  add constraint profiles_bio_length check (char_length(bio) <= 200),
  add constraint profiles_photo_size check (char_length(photo) <= 400000),
  add constraint profiles_roommate_prefs_size check (char_length(roommate_prefs::text) <= 500),
  add constraint profiles_areas_valid check (public.short_list(areas, 200)),
  add constraint profiles_hobbies_valid check (public.short_list(hobbies, 5)),
  add constraint profiles_languages_valid check (public.short_list(languages, 12)),
  add constraint profiles_lifestyle_valid check (public.short_list(lifestyle, 8)),
  add constraint profiles_weekend_valid check (public.short_list(weekend, 20)),
  add constraint profiles_shows_valid check (public.short_list(shows, 20)),
  add constraint profiles_music_valid check (public.short_list(music, 20)),
  add constraint profiles_pet_types_valid check (public.short_list(pet_types, 20));
