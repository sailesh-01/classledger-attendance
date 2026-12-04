import { describe, expect, it } from 'vitest';
import type { Student } from '../types/attendance';
import { searchStudentsClient, splitHighlightSegments } from './globalSearch';

const batchMap = new Map([
  ['b1', 'Class 10'],
  ['b2', 'Class 12'],
]);

const makeStudent = (idx: number, overrides: Partial<Student> = {}): Student => ({
  id: `s${idx}`,
  name: `Student ${String(idx).padStart(2, '0')}`,
  phone: `98765000${String(idx).padStart(2, '0')}`,
  parentPhone: `91234000${String(idx).padStart(2, '0')}`,
  batchId: idx % 2 === 0 ? 'b2' : 'b1',
  createdAt: '',
  ...overrides,
});

describe('globalSearch', () => {
  it('matches by name, class, or phone and hides archived students by default', () => {
    const list: Student[] = [
      makeStudent(1, { name: 'Aarav Sharma', batchId: 'b1' }),
      makeStudent(2, { name: 'Diya Nair', phone: '9988776655', batchId: 'b2' }),
      makeStudent(3, { name: 'KabirArchived', archived: true, batchId: 'b1' }),
    ];

    expect(searchStudentsClient(list, batchMap, 'aarav').map((r) => r.student.id)).toEqual(['s1']);
    expect(searchStudentsClient(list, batchMap, 'class 12').map((r) => r.student.id)).toEqual([
      's2',
    ]);
    expect(searchStudentsClient(list, batchMap, '998877').map((r) => r.student.id)).toEqual(['s2']);
    expect(searchStudentsClient(list, batchMap, 'kabir')).toHaveLength(0);
    expect(
      searchStudentsClient(list, batchMap, 'kabir', { includeArchived: true }).map(
        (r) => r.student.id,
      ),
    ).toEqual(['s3']);
  });

  it('caps results at 20 items', () => {
    const many = Array.from({ length: 30 }, (_, i) => makeStudent(i + 1));
    expect(searchStudentsClient(many, batchMap, 'student')).toHaveLength(20);
  });

  it('splits text into highlight segments case-insensitively', () => {
    expect(splitHighlightSegments('Aarav Sharma', 'ar')).toEqual([
      { text: 'A', match: false },
      { text: 'ar', match: true },
      { text: 'av Sh', match: false },
      { text: 'ar', match: true },
      { text: 'ma', match: false },
    ]);
  });
});
