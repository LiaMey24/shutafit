/**
 * Two optional housing answers: how many roommates I want besides me, and the type of home. They are shown on
 * profiles only: the score, the hard filters and the filter sheet do not use them. The same ids are checked by
 * the backend (routes.ts) and the database (017_housing_preferences.sql).
 */
export const ROOMMATE_COUNTS = ['1', '2', '3', '4+', 'any'] as const;
export const HOUSING_TYPES = ['sharedApartment', 'room', 'sharedStudio'] as const;
export type RoommateCount = (typeof ROOMMATE_COUNTS)[number];
export type HousingType = (typeof HOUSING_TYPES)[number];

/** The option as shown. The marks keep "4+" from turning into "+4" in right-to-left text. */
export const roommateCountText = (id: RoommateCount, anyText: string): string =>
  id === 'any' ? anyText : id === '4+' ? '\u200E4+\u200E' : id;

/** The stored value when it is one of the options, otherwise unanswered. */
export const toRoommateCount = (v: unknown): RoommateCount | undefined => ROOMMATE_COUNTS.find((id) => id === v);
export const toHousingType = (v: unknown): HousingType | undefined => HOUSING_TYPES.find((id) => id === v);
