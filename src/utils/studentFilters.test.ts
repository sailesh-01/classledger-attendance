import { describe, expect, it } from 'vitest';
import type { Holiday, Student } from '../types/attendance';
import {
  getHolidayForBatchDate,
  isStudentActiveInRange,
  isStudentActiveOnDate,
} from './studentFilters';

describe('studentFilters', () => {
  const activeStudent: Student = {
    id: 's1',
    name: 'Aarav',
    phone: '',
    parentPhone: '',
    batchId: 'b1',
    createdAt: '',
  };

  const archivedStudent: Student = {
    id: 's2',
    name: 'Diya',
    phone: '',
    parentPhone: '',
    batchId: 'b1',
    archived: true,
    archivedAt: '2026-12-10',
    createdAt: '',
  };

  it('includes archived students up to archivedAt and excludes them after', () => {
    expect(isStudentActiveOnDate(activeStudent, '2026-12-20')).toBe(true);
    expect(isStudentActiveOnDate(archivedStudent, '2026-12-09')).toBe(true);
    expect(isStudentActiveOnDate(archivedStudent, '2026-12-10')).toBe(true);
    expect(isStudentActiveOnDate(archivedStudent, '2026-12-11')).toBe(false);
  });

  it('includes archived students in past month ranges and excludes them from later months', () => {
    expect(isStudentActiveInRange(archivedStudent, '2026-12-01', '2026-12-31')).toBe(true);
    expect(isStudentActiveInRange(archivedStudent, '2027-01-01', '2027-01-31')).toBe(false);
  });

  it('resolves batch-specific and all-classes holidays', () => {
    const holidays: Holiday[] = [
      { id: '2026-12-05_all', date: '2026-12-05', scope: 'all', reason: 'Festival', createdAt: '' },
      { id: '2026-12-06_b1', date: '2026-12-06', scope: 'b1', reason: 'Class 2 off', createdAt: '' },
    ];
    expect(getHolidayForBatchDate(holidays, '2026-12-05', 'b2')?.reason).toBe('Festival');
    expect(getHolidayForBatchDate(holidays, '2026-12-06', 'b1')?.reason).toBe('Class 2 off');
    expect(getHolidayForBatchDate(holidays, '2026-12-06', 'b2')).toBeUndefined();
  });
});
