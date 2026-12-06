/** Client-side checks that mirror the API's DTO rules, for instant feedback. */

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export interface LoginForm {
  email: string;
  password: string;
}

export interface RegisterForm extends LoginForm {
  name: string;
}

export function validateLogin(form: LoginForm): FieldErrors<LoginForm> {
  const errors: FieldErrors<LoginForm> = {};
  if (!EMAIL_PATTERN.test(form.email.trim())) {
    errors.email = 'Enter a valid email address';
  }
  if (!form.password) {
    errors.password = 'Enter your password';
  }
  return errors;
}

export function validateRegistration(
  form: RegisterForm,
): FieldErrors<RegisterForm> {
  const errors: FieldErrors<RegisterForm> = {};
  const name = form.name.trim();
  if (name.length < 2 || name.length > 50) {
    errors.name = 'Name must be 2–50 characters';
  }
  if (!EMAIL_PATTERN.test(form.email.trim())) {
    errors.email = 'Enter a valid email address';
  }
  const password = newPasswordProblem(form.password);
  if (password) {
    errors.password = password;
  }
  return errors;
}

/**
 * What's wrong with a new password (sign-up, changing it), or undefined.
 * Same rules as the server: 8–72 characters, a letter and a number.
 */
export function newPasswordProblem(password: string): string | undefined {
  if (password.length < 8) {
    return 'Use at least 8 characters';
  }
  if (password.length > 72) {
    return 'Use at most 72 characters';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Include at least one letter and one number';
  }
  return undefined;
}

export const hasErrors = (errors: object) => Object.keys(errors).length > 0;

/** 0–4 score for the strength meter on the sign-up screen. */
export function passwordStrength(password: string): {
  score: number;
  label: string;
} {
  if (!password) {
    return { score: 0, label: '' };
  }
  let score = 0;
  if (password.length >= 8) {
    score++;
  }
  if (password.length >= 12) {
    score++;
  }
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) {
    score++;
  }
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) {
    score++;
  }
  const labels = ['Too weak', 'Weak', 'Okay', 'Strong', 'Excellent'];
  return { score, label: labels[score] };
}
