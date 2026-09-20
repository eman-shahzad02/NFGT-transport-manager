/**
 * Shared validation helpers for admin forms.
 * All validators return an error message string, or null when valid.
 */

/** Required field. */
export const required = (value: string, label: string): string | null =>
  value.trim().length === 0 ? `${label} is required` : null;

/** Pakistani mobile number: 03XX-XXXXXXX, 03XXXXXXXXX or +92-3XX-XXXXXXX. */
export const validatePhone = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return 'Phone number is required';
  const digits = trimmed.replace(/[^0-9+]/g, '');
  const normalized = digits.startsWith('+92')
    ? '0' + digits.slice(3)
    : digits;
  if (!/^03[0-9]{2}[- ]?[0-9]{7}$/.test(normalized.replace(/[- ]/g, '').replace(/^(\d{4})(\d{7})$/, '$1-$2'))) {
    return 'Enter a valid mobile number (e.g. 0300-1234567)';
  }
  return null;
};

/** Email address. */
export const validateEmail = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return 'Email is required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'Enter a valid email address';
  return null;
};

/** Pakistani CNIC: 13 digits, commonly formatted 35202-1234567-1. */
export const validateCNIC = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return 'CNIC is required';
  const digits = trimmed.replace(/[^0-9]/g, '');
  if (digits.length !== 13) return 'CNIC must contain exactly 13 digits (e.g. 35202-1234567-1)';
  return null;
};

/** Driving license number: at least 6 alphanumeric characters. */
export const validateLicense = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return 'License number is required';
  if (trimmed.replace(/[^a-zA-Z0-9]/g, '').length < 6) {
    return 'License number must be at least 6 characters';
  }
  return null;
};

/** Vehicle / truck registration number: 2-6 chars, dash, 2-6 digits (e.g. LEA-102). */
export const validateVehicleNumber = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return 'Vehicle number is required';
  if (!/^[a-zA-Z0-9]{2,6}-[a-zA-Z0-9]{2,6}$/.test(trimmed)) {
    return 'Use a format like LEA-102';
  }
  return null;
};

/** Positive monetary amount. */
export const validateAmount = (value: string, label = 'Amount'): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required`;
  const num = Number(trimmed.replace(/[^0-9.]/g, ''));
  if (Number.isNaN(num) || num <= 0) return `${label} must be a positive number`;
  return null;
};

/** Percentage between 0 and 100. */
export const validatePercent = (value: string, label = 'Percentage'): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required`;
  const num = Number(trimmed);
  if (Number.isNaN(num) || num < 0 || num > 100) return `${label} must be between 0 and 100`;
  return null;
};

/** ISO date string (YYYY-MM-DD). */
export const validateDate = (value: string, label = 'Date'): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return `${label} must be in YYYY-MM-DD format`;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return `${label} is not a valid date`;
  return null;
};

/** Expiry date must not be before the issue date. */
export const validateDateOrder = (
  issueDate: string,
  expiryDate: string
): string | null => {
  if (issueDate && expiryDate && issueDate > expiryDate) {
    return 'Expiry date cannot be before the issue date';
  }
  return null;
};

/** Positive integer count. */
export const validateCount = (value: string, label = 'Count'): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required`;
  const num = parseInt(trimmed, 10);
  if (Number.isNaN(num) || num < 1) return `${label} must be at least 1`;
  return null;
};

/** Returns the first non-null error from a list of validators, or null. */
export const firstError = (errors: (string | null)[]): string | null =>
  errors.find((e) => e !== null) ?? null;
