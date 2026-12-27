-- Finer pet answers. ok_with_pet stays the hard filter (false only for 'no').
alter table public.profiles
  add column pet_attitude text check (pet_attitude in ('yes','preferNot','no')),
  add column pet_types text[] not null default '{}',
  add column pet_details text not null default '' check (char_length(pet_details) <= 100);
