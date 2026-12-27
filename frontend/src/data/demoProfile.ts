import type { Profile } from '../types';

/**
 * The sample profile for trying the app without registering (offline demo mode only, never used when
 * login is configured). It is a fresh copy each time, so "restore" always returns to exactly this state.
 * It fills every field, including spoken languages, conditions and lifestyle, so each can be edited and tested.
 */
export function demoProfile(): Profile {
  return {
    id: 'me',
    name: 'Dana',
    age: 26,
    gender: 'f',
    occupation: 'UX designer',
    bio: 'Tidy, calm and friendly. Cooking together on Fridays is a plus.',
    moveIn: undefined,
    languages: ['he', 'en'],
    filters: {
      maxBudget: 3200,
      areas: ['tlv', 'ramatgan'],
      smokes: false,
      okWithSmoker: false, // smokers are "not for me"
      hasPet: false,
      okWithPet: true,
      keepsKosher: false,
      kosherIsDealBreaker: false,
      keepsShabbat: false,
      shabbatIsDealBreaker: false,
    },
    conditionPrefs: { pets: 'required' },
    roommatePrefs: { hosting: 2 },
    hostsPartners: false,
    lifestyle: ['quiet', 'earlyBird', 'vegetarian'],
    habits: { cleanliness: 4, sleep: 2, presence: 3, guests: 2, partner: 1, noise: 2 },
    personality: { socialBattery: 3, weekend: ['trips'], hobbies: ['cooking', 'yoga', 'reading'], shows: ['drama', 'docu'], music: ['israeli', 'pop'] },
  };
}
