import type { HousingType, RoommateCount } from './data/housing';
export type PetAttitude = 'yes' | 'preferNot' | 'no';

/** Layer 1 — hard filters / deal-breakers (spec §5, §10 HardFilters). */
export interface HardFilters {
  /** Max monthly rent per person, in ₪. */
  maxBudget: number;
  areas: string[];
  smokes: boolean;
  okWithSmoker: boolean;
  hasPet: boolean;
  okWithPet: boolean;
  /** Finer answer behind okWithPet (false only for 'no'). Missing on older profiles. */
  petAttitude?: PetAttitude;
  /** Kinds of pets owned (PET_TYPES ids) and free-text details; set only when hasPet. */
  petTypes?: string[];
  petDetails?: string;
  keepsKosher: boolean;
  /** When true, a non-kosher roommate is a deal-breaker. */
  kosherIsDealBreaker: boolean;
  keepsShabbat: boolean;
  shabbatIsDealBreaker: boolean;
}

/** Layer 2 — living habits, each on a 1–5 scale. */
export interface Habits {
  /** 1 = relaxed, 5 = spotless */
  cleanliness: number;
  /** 1 = rarely home, 5 = works from home */
  presence: number;
  /** How often friends visit: 1 = quiet sanctuary, 5 = open house */
  guests: number;
  /**
   * How often the person's partner visits: 1 = almost never (or no partner), 5 = almost every day.
   * Missing for profiles saved before this question existed; matching then skips it.
   */
  partner?: number;
  /** 1 = total silence, 5 = loud and lively */
  noise: number;
}

export type HabitKey = keyof Habits;

/** Every scenario scale of step 4: the habits, plus social energy (stored with the personality answers). */
export type ScaleKey = HabitKey | 'socialBattery';

export type Weekend = 'trips' | 'couch' | 'family' | 'hosting' | 'work' | 'sleep';

/** Layer 3 — personality, interests and vibe. */
export interface Personality {
  /** 1 = introvert, 5 = extrovert */
  socialBattery: number;
  weekend: Weekend[];
  hobbies: string[];
  shows: string[];
  music: string[];
}

export type Gender = 'f' | 'm';

export interface Profile {
  id: string;
  name: string;
  age: number;
  /** Optional so older saved profiles stay valid. */
  gender?: Gender;
  /** Desired move-in month, "YYYY-MM". Optional for older saved profiles. */
  moveIn?: string;
  /** Roommates wanted besides me, and the type of home. Optional; shown on profiles only (data/housing.ts). */
  roommateCount?: RoommateCount;
  housingType?: HousingType;
  occupation: string;
  bio: string;
  /** Spoken languages (ISO 639 ids such as "he", "en", "ru"; see src/data/languages.ts). Optional for older saved profiles. */
  languages?: string[];
  /**
   * Roommate conditions the legacy hard-filter fields cannot express (see matching/conditions.ts). Not a column of
   * its own: kosher / Shabbat "excluded" is stored with roommatePrefs and rebuilt on load (store/cloud.ts).
   */
  conditionPrefs?: Partial<Record<'smoking' | 'pets' | 'shabbat' | 'kosher', 'required' | 'excluded'>>;
  /** Step 3 scales: how I feel about each in a shared flat (see matching/preferences.ts). */
  roommatePrefs?: Partial<Record<PreferenceId, PreferenceLevel>>;
  /** Lifestyle chips the person selected (ids in matching/conditions.ts). Undefined = derive from habits. */
  lifestyle?: string[];
  /** Data URL of the cropped square JPEG (see src/photo/); without it a silhouette is shown. */
  photo?: string;
  filters: HardFilters;
  habits: Habits;
  personality: Personality;
}

/** 1 not for me · 2 prefer not · 3 neutral · 4 suits me. */
export type PreferenceLevel = 1 | 2 | 3 | 4;
export type PreferenceId = 'smoking' | 'pets' | 'shabbat' | 'kosher' | 'vegetarianKitchen' | 'veganKitchen';

export type SwipeDir = 'like' | 'pass';

export interface Match {
  profileId: string;
  createdAt: number;
}

export interface Message {
  id: string;
  /** 'me' or the other profile's id. */
  from: string;
  text: string;
  ts: number;
}
