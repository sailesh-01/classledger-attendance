import { describe, expect, it } from 'vitest';
import { isValidPhoneNumber, validateBatchForm, validateStudentForm } from './validation';

describe('validation', () => {
  it('validates phone numbers properly', () => {
    expect(isValidPhoneNumber('9876543210')).toBe(true);
    expect(isValidPhoneNumber('+91 98765-43210')).toBe(true);
    expect(isValidPhoneNumber('12345')).toBe(false);
    expect(isValidPhoneNumber('abc1234567')).toBe(false);
    expect(isValidPhoneNumber('')).toBe(false);
  });

  it('validates batch form required fields', () => {
    expect(validateBatchForm({ name: '', timing: '', days: [] })).toEqual({
      name: 'Batch name is required.',
      timing: 'Batch timing is required.',
      days: 'Select at least one day of the week.',
    });
    expect(
      validateBatchForm({ name: 'Maths', timing: '6 PM', days: ['Mon'] }),
    ).toEqual({});
  });

  it('validates student form required fields and optional phones', () => {
    expect(
      validateStudentForm({ name: '', phone: '123', parentPhone: 'abc', batchId: '' }),
    ).toEqual({
      name: 'Student name is required.',
      phone: 'Enter a valid phone number (7–15 digits).',
      parentPhone: 'Enter a valid parent phone number (7–15 digits).',
      batchId: 'Please select a batch.',
    });

    expect(
      validateStudentForm({ name: 'Aarav', phone: '', parentPhone: '', batchId: 'b1' }),
    ).toEqual({});
  });
});
