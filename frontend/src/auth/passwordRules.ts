/**
 * The rules for a password being chosen (sign-up and reset). Sign-in never checks them: older accounts keep
 * their passwords. The check is in the app only: the login service cannot be set to enforce it.
 */
export const MIN_PASSWORD = 8;

export const PASSWORD_RULES = [
  { id: 'length', met: (p: string) => p.length >= MIN_PASSWORD },
  /** Printable ASCII without the space (0x21 to 0x7E): English letters, digits and special characters. */
  { id: 'chars', met: (p: string) => /^[!-~]+$/.test(p) },
  { id: 'upper', met: (p: string) => /[A-Z]/.test(p) },
  { id: 'lower', met: (p: string) => /[a-z]/.test(p) },
] as const;

export const isValidPassword = (p: string) => PASSWORD_RULES.every((rule) => rule.met(p));
