import type { Profile } from '../types';

/**
 * A brand-new profile (onboarding starts from this). Living with a smoker starts as "not for me" (the questionnaire
 * has always started from "no" there); it is visible in step 3 and one tap clears it. Every other roommate condition
 * starts neutral, and `lifestyle` is an explicit empty selection so the card never falls back to chips derived from
 * the habit answers.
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
      okWithSmoker: false,
      hasPet: false,
      okWithPet: true,
      keepsKosher: false,
      kosherIsDealBreaker: false,
      keepsShabbat: false,
      shabbatIsDealBreaker: false,
    },
    habits: { cleanliness: 0, presence: 0, guests: 0, partner: 0, noise: 0, weekendHome: 0 },
    personality: { socialBattery: 0, weekend: [], hobbies: [], shows: [], music: [] },
  };
}
