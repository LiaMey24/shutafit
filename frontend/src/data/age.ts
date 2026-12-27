/** Allowed ages. The database column is an integer of at least 18, so anything else would not be saved. */
export const MIN_AGE = 18;
export const MAX_AGE = 99;

export const isValidAge = (age: number) => Number.isInteger(age) && age >= MIN_AGE && age <= MAX_AGE;
