/**
 * Validates a phone number string. Allows digits, spaces, dashes, parentheses, and leading +.
 * Requires 7 to 15 digits total.
 */
export function isValidPhoneNumber(phone: string): boolean {
  const trimmed = phone.trim();
  if (!trimmed) return false;
  if (!/^[+\d][\d\s\-()]{5,20}$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export interface BatchFormErrors {
  name?: string;
  timing?: string;
  days?: string;
}

export function validateBatchForm(input: {
  name: string;
  timing: string;
  days: string[];
}): BatchFormErrors {
  const errors: BatchFormErrors = {};
  if (!input.name.trim()) {
    errors.name = 'Batch name is required.';
  }
  if (!input.timing.trim()) {
    errors.timing = 'Batch timing is required.';
  }
  if (input.days.length === 0) {
    errors.days = 'Select at least one day of the week.';
  }
  return errors;
}

export interface StudentFormErrors {
  name?: string;
  phone?: string;
  parentPhone?: string;
  batchId?: string;
}

export function validateStudentForm(input: {
  name: string;
  phone: string;
  parentPhone: string;
  batchId: string;
}): StudentFormErrors {
  const errors: StudentFormErrors = {};
  if (!input.name.trim()) {
    errors.name = 'Student name is required.';
  }
  if (input.phone.trim() && !isValidPhoneNumber(input.phone)) {
    errors.phone = 'Enter a valid phone number (7–15 digits).';
  }
  if (input.parentPhone.trim() && !isValidPhoneNumber(input.parentPhone)) {
    errors.parentPhone = 'Enter a valid parent phone number (7–15 digits).';
  }
  if (!input.batchId) {
    errors.batchId = 'Please select a batch.';
  }
  return errors;
}
