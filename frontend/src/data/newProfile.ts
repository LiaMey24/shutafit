import type { Profile } from '../types';

/**
 * A brand-new profile (onboarding starts from this). Every roommate condition starts neutral: nothing is
 * required or excluded until the person selects it (`okWithSmoker` / `okWithPet` true = no deal-breaker,
 * no kosher / Shabbat deal-breaker, no `conditionPrefs`), and `lifestyle` is an explicit empty selection so
 * the card never falls back to chips derived from the habit answers.
 */
export function emptyProfile(): Profile {
  return {
    id: 'me',
    name: '',
    age: 0,
    occupation: '',
    bio: '',
    languages: [],
    lifestyle: [],
    filters: {
      maxBudget: 3000,
      areas: [],
      smokes: false,
      okWithSmoker: true,
      hasPet: false,
      okWithPet: true,
      keepsKosher: false,
      kosherIsDealBreaker: false,
      keepsShabbat: false,
      shabbatIsDealBreaker: false,
    },
    habits: { cleanliness: 0, sleep: 0, presence: 0, guests: 0, noise: 0 },
    personality: { socialBattery: 0, weekend: '' as Profile['personality']['weekend'], hobbies: [], shows: [], music: [] },
  };
}
