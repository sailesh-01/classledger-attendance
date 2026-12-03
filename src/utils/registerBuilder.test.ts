import { describe, expect, it } from 'vitest';
import type { AttendanceRecord, Batch, Student } from '../types/attendance';
import { buildRegisterPages, toRegister2DArray } from './registerBuilder';

const batch: Batch = {
  id: 'b1',
  name: 'Class 10 Maths',
  timing: '6:00 PM',
  days: ['Mon', 'Wed', 'Fri'],
  createdAt: '',
};

const students: Student[] = [
  { id: 's2', name: 'Zoya Khan', phone: '9876543210', parentPhone: '9876543211', batchId: 'b1', createdAt: '' },
  { id: 's1', name: 'Aarav Sharma', phone: '9876543220', parentPhone: '9876543221', batchId: 'b1', createdAt: '' },
];

describe('registerBuilder', () => {
  it('handles February leap year (29 days) vs non-leap year (28 days)', () => {
    const leapPages = buildRegisterPages({
      batches: [batch],
      students,
      records: [],
      startDate: '2024-02-01',
      endDate: '2024-02-29',
    });
    expect(leapPages).toHaveLength(1);
    expect(leapPages[0].days).toHaveLength(29);
    expect(leapPages[0].monthLabel).toBe('Feb 2024');

    const nonLeapPages = buildRegisterPages({
      batches: [batch],
      students,
      records: [],
      startDate: '2026-02-01',
      endDate: '2026-02-28',
    });
    expect(nonLeapPages[0].days).toHaveLength(28);
  });

  it('sorts students alphabetically and handles range cut-offs, unmarked cells, non-class days, and extra class days', () => {
    // 2026-12-02 = Wed (scheduled), 2026-12-03 = Thu (non-class, no record -> grey),
    // 2026-12-05 = Sat (extra class with saved record -> NOT grey!)
    const records: AttendanceRecord[] = [
      {
        id: 'r1',
        date: '2026-12-02',
        batchId: 'b1',
        entries: { s1: 'present', s2: 'absent' },
        updatedAt: '',
      },
      {
        id: 'r2',
        date: '2026-12-04',
        batchId: 'b1',
        entries: { s1: 'present' }, // s2 unmarked
        updatedAt: '',
      },
      {
        id: 'r3',
        date: '2026-12-05', // Saturday extra class
        batchId: 'b1',
        entries: { s1: 'absent', s2: 'present' },
        updatedAt: '',
      },
    ];

    const pages = buildRegisterPages({
      batches: [batch],
      students,
      records,
      startDate: '2026-12-02',
      endDate: '2026-12-05',
    });

    expect(pages).toHaveLength(1);
    const page = pages[0];

    // Alphabetical order: Aarav (s1) first, Zoya (s2) second
    expect(page.rows.map((r) => r.studentName)).toEqual(['Aarav Sharma', 'Zoya Khan']);

    // Day 1 (Dec 1) is before startDate -> outOfRange & grey
    expect(page.days[0].isGrey).toBe(true);
    // Day 2 (Dec 2, Wed) -> scheduled -> not grey
    expect(page.days[1].isGrey).toBe(false);
    // Day 3 (Dec 3, Thu) -> not scheduled & no record -> grey
    expect(page.days[2].isGrey).toBe(true);
    // Day 5 (Dec 5, Sat) -> not scheduled BUT has saved attendance -> extra class, NOT grey
    expect(page.days[4].isGrey).toBe(false);
    // Day 6 (Dec 6) -> after endDate -> grey
    expect(page.days[5].isGrey).toBe(true);

    // Aarav: Dec 2 P, Dec 4 P, Dec 5 A => 2P, 1A, 66.7%
    expect(page.rows[0].totalPresent).toBe(2);
    expect(page.rows[0].totalAbsent).toBe(1);
    expect(page.rows[0].percentageLabel).toBe('66.7%');

    // Zoya: Dec 2 A, Dec 4 unmarked (""), Dec 5 P => 1P, 1A, 50%
    expect(page.rows[1].dayCells[1]).toBe('A');
    expect(page.rows[1].dayCells[3]).toBe('');
    expect(page.rows[1].dayCells[4]).toBe('P');
    expect(page.rows[1].totalPresent).toBe(1);
    expect(page.rows[1].totalAbsent).toBe(1);
    expect(page.rows[1].percentageLabel).toBe('50%');

    // Daily totals on Dec 2 (index 1): 1P, 1A
    expect(page.dailyPresent[1]).toBe(1);
    expect(page.dailyAbsent[1]).toBe(1);

    // Plain 2D array output
    const grid = toRegister2DArray(page);
    expect(grid[0][0]).toBe('ATTENDANCE REGISTER');
    expect(grid[2][0]).toBe('S.No');
    expect(grid[2][1]).toBe('Name of Student');
    expect(grid[3][2]).toBe('T'); // Dec 1 2026 is Tuesday
    expect(grid[grid.length - 1][0]).toContain("Teacher's signature:");
  });
});
