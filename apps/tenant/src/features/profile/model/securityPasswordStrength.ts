/** The four levels of the meter on 53 · Change password (ChangePassword.dc.html). */
export type PasswordStrengthLevel = "weak" | "fair" | "good" | "strong";

export interface PasswordStrength {
  /** Filled segments of four; 0 while nothing is typed. */
  filledCount: number;
  level: PasswordStrengthLevel | null;
}

const LEVELS: readonly PasswordStrengthLevel[] = [
  "weak",
  "fair",
  "good",
  "strong",
];

const LONG_PASSWORD_LENGTH = 12;
const MINIMUM_PASSWORD_LENGTH = 8;

/**
 * How strong a new password looks. Advisory only: whether the password may
 * be saved is the policy's decision, not the meter's. One point each for
 * the minimum length, a number or symbol, upper and lower case together,
 * and twelve characters or more; anything typed is at least "Weak".
 */
export function passwordStrength(password: string): PasswordStrength {
  if (password.length === 0) {
    return { filledCount: 0, level: null };
  }
  const points = [
    password.length >= MINIMUM_PASSWORD_LENGTH,
    /[\d\p{P}\p{S}]/u.test(password),
    /\p{Ll}/u.test(password) && /\p{Lu}/u.test(password),
    password.length >= LONG_PASSWORD_LENGTH,
  ].filter(Boolean).length;
  const filledCount =
    password.length < MINIMUM_PASSWORD_LENGTH ? 1 : Math.max(1, points);
  return { filledCount, level: LEVELS[filledCount - 1] ?? "weak" };
}
