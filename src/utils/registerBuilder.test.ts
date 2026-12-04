import { describe, expect, it } from 'vitest';
import type { AttendanceRecord, Batch, Holiday, Student } from '../types/attendance';
import {
  buildCombinedRegisterPages,
  buildRegisterPages,
  toRegister2DArray,
} from './registerBuilder';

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

  it('builds combined register with natural class sort, per-row grey days, extra classes, and blank summary totals', () => {
    const class10: Batch = {
      id: 'b10',
      name: 'Class 10',
      timing: '5:00 PM',
      days: ['Tue', 'Thu'],
      createdAt: '',
    };
    const class2: Batch = {
      id: 'b2',
      name: 'Class 2',
      timing: '6:00 PM',
      days: ['Mon', 'Wed'],
      createdAt: '',
    };

    const mixedStudents: Student[] = [
      { id: 's10', name: 'Aarav', phone: '', parentPhone: '', batchId: 'b10', createdAt: '' },
      { id: 's2b', name: 'Zoya', phone: '', parentPhone: '', batchId: 'b2', createdAt: '' },
      { id: 's2a', name: 'Kabir', phone: '', parentPhone: '', batchId: 'b2', createdAt: '' },
    ];

    // 2026-12-01 = Tue (Class 10 scheduled; Class 2 not scheduled)
    // 2026-12-02 = Wed (Class 2 scheduled; Class 10 extra class with saved record!)
    const mixedRecords: AttendanceRecord[] = [
      { id: 'r1', date: '2026-12-01', batchId: 'b10', entries: { s10: 'present' }, updatedAt: '' },
      { id: 'r2', date: '2026-12-02', batchId: 'b2', entries: { s2a: 'present', s2b: 'absent' }, updatedAt: '' },
      { id: 'r3', date: '2026-12-02', batchId: 'b10', entries: { s10: 'absent' }, updatedAt: '' },
    ];

    const pages = buildCombinedRegisterPages({
      batches: [class10, class2],
      students: mixedStudents,
      records: mixedRecords,
      startDate: '2026-12-01',
      endDate: '2026-12-03',
    });

    expect(pages).toHaveLength(1);
    const page = pages[0];
    expect(page.isCombined).toBe(true);
    expect(page.monthLabel).toBe('Dec 2026');

    // Natural sort: Class 2 (Kabir, Zoya) before Class 10 (Aarav)
    expect(page.rows.map((r) => [r.sNo, r.className, r.studentName])).toEqual([
      [1, 'Class 2', 'Kabir'],
      [2, 'Class 2', 'Zoya'],
      [3, 'Class 10', 'Aarav'],
    ]);

    // Per-row grey days:
    // Dec 1 (idx 0, Tue): grey for Class 2 rows (0,1), NOT grey for Class 10 row (2)
    expect(page.rows[0].rowGreyFlags?.[0]).toBe(true);
    expect(page.rows[2].rowGreyFlags?.[0]).toBe(false);

    // Dec 2 (idx 1, Wed): NOT grey for Class 2, and NOT grey for Class 10 (extra class!)
    expect(page.rows[0].rowGreyFlags?.[1]).toBe(false);
    expect(page.rows[2].rowGreyFlags?.[1]).toBe(false);
    expect(page.rows[2].dayCells[1]).toBe('A');

    // Daily totals across classes on Dec 2 (idx 1): Kabir P, Zoya A, Aarav A => 1P, 2A
    expect(page.dailyPresent[1]).toBe(1);
    expect(page.dailyAbsent[1]).toBe(2);

    const grid = toRegister2DArray(page);
    expect(grid[1]).toContain('Class: All Classes');
    expect(grid[1].join(' ')).not.toContain('Timing:');
    expect(grid[2].slice(0, 3)).toEqual(['S.No', 'Name of Student', 'Class']);

    // Bottom Total Present / Total Absent rows leave summary columns blank
    const totalPresentRow = grid[grid.length - 3];
    const totalAbsentRow = grid[grid.length - 2];
    expect(totalPresentRow[1]).toBe('Total Present');
    expect(totalPresentRow.slice(-4)).toEqual(['', '', '', '']);
    expect(totalAbsentRow[1]).toBe('Total Absent');
    expect(totalAbsentRow.slice(-4)).toEqual(['', '', '', '']);
  });

  it('handles combined register when only one class has students', () => {
    const emptyBatch: Batch = {
      id: 'b_empty',
      name: 'Class 5',
      timing: '4:00 PM',
      days: ['Mon'],
      createdAt: '',
    };
    const pages = buildCombinedRegisterPages({
      batches: [batch, emptyBatch],
      students,
      records: [],
      startDate: '2026-12-01',
      endDate: '2026-12-05',
    });
    expect(pages).toHaveLength(1);
    expect(pages[0].rows).toHaveLength(2);
    expect(pages[0].rows.every((r) => r.className === 'Class 10 Maths')).toBe(true);
  });

  it('outputs H in grey cells for holidays (excluded from totals) and includes student remarks', () => {
    const holidays: Holiday[] = [
      { id: '2026-12-02_all', date: '2026-12-02', scope: 'all', reason: 'Holiday', createdAt: '' },
    ];
    const notedStudents: Student[] = [
      { ...students[1], remarks: 'Needs extra practice' },
    ];
    const recs: AttendanceRecord[] = [
      { id: 'r1', date: '2026-12-02', batchId: 'b1', entries: { s1: 'absent' }, updatedAt: '' },
      { id: 'r2', date: '2026-12-04', batchId: 'b1', entries: { s1: 'present' }, updatedAt: '' },
    ];

    const pages = buildRegisterPages({
      batches: [batch],
      students: notedStudents,
      records: recs,
      holidays,
      startDate: '2026-12-01',
      endDate: '2026-12-05',
    });

    const page = pages[0];
    expect(page.days[1].isGrey).toBe(true);
    expect(page.rows[0].dayCells[1]).toBe('H');
    expect(page.rows[0].totalPresent).toBe(1);
    expect(page.rows[0].totalAbsent).toBe(0);
    expect(page.rows[0].percentageLabel).toBe('100%');
    expect(page.dailyPresent[1]).toBe('');

    const grid = toRegister2DArray(page);
    const studentRow = grid[4];
    expect(studentRow[studentRow.length - 1]).toBe('Needs extra practice');
  });
});
