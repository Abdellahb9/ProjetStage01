/** Loose check: something@something.tld, no spaces. The server stays the judge. */
export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export const MIN_PASSWORD_LENGTH = 6;

export type PasswordStrength = 'tooShort' | 'weak' | 'fair' | 'strong';

/** Same thresholds as before the redesign: <6, <8, <10, then strong. */
export function getPasswordStrength(password: string): PasswordStrength {
  if (password.length < MIN_PASSWORD_LENGTH) return 'tooShort';
  if (password.length < 8) return 'weak';
  if (password.length < 10) return 'fair';
  return 'strong';
}
