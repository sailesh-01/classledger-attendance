import { describe, expect, it } from 'vitest';
import type { AttendanceRecord, Batch, MonthlyFeeDoc, Student } from '../types/attendance';
import {
  buildFeeExportFilename,
  buildFeeRegisterPages,
  toFeeRegister2DArray,
} from './feeRegister';

const batches: Batch[] = [
  { id: 'b10', name: 'Class 10', timing: '5 PM', days: ['Mon'], createdAt: '' },
  { id: 'b2', name: 'Class 2', timing: '4 PM', days: ['Mon'], createdAt: '' },
];

describe('feeRegister', () => {
  it('sorts classes in natural order (Class 2 before Class 10) and numbers S.No continuously', () => {
    const students: Student[] = [
      {
        id: 's10',
        name: 'Zara',
        phone: '',
        parentPhone: '',
        batchId: 'b10',
        monthlyFee: 1000,
        createdAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 's2',
        name: 'Aarav',
        phone: '',
        parentPhone: '',
        batchId: 'b2',
        monthlyFee: 800,
        createdAt: '2026-01-01T00:00:00Z',
      },
    ];

    const pages = buildFeeRegisterPages({
      batches,
      students,
      records: [],
      feeDocsByMonth: {},
      startMonth: '2026-01',
      endMonth: '2026-12',
      currentMonth: '2026-03',
      printedOn: '2026-03-15',
    });

    expect(pages).toHaveLength(1);
    expect(pages[0].rows.map((r) => [r.sNo, r.className, r.studentName])).toEqual([
      [1, 'Class 2', 'Aarav'],
      [2, 'Class 10', 'Zara'],
    ]);
  });

  it('marks inactive months as "-" (before created/records and after archived) and future months blank', () => {
    const students: Student[] = [
      {
        id: 's1',
        name: 'Diya',
        phone: '',
        parentPhone: '',
        batchId: 'b2',
        monthlyFee: 1000,
        archived: true,
        archivedAt: '2026-03-20',
        createdAt: '2026-02-05T00:00:00Z',
      },
    ];
    const records: AttendanceRecord[] = [
      { id: 'b2_2026-02-10', date: '2026-02-10', batchId: 'b2', entries: { s1: 'present' }, updatedAt: '' },
    ];
    const feeDocsByMonth: Record<string, MonthlyFeeDoc> = {
      '2026-02': { month: '2026-02', students: { s1: { status: 'paid', amount: 1000 } } },
    };

    const pages = buildFeeRegisterPages({
      batches,
      students,
      records,
      feeDocsByMonth,
      startMonth: '2026-01',
      endMonth: '2026-12',
      currentMonth: '2026-04',
      printedOn: '2026-04-01',
    });

    const row = pages[0].rows[0];
    expect(row.months[0].status).toBe('inactive'); // Jan (before Feb)
    expect(row.months[0].label).toBe('-');
    expect(row.months[1].status).toBe('paid'); // Feb
    expect(row.months[2].status).toBe('unpaid'); // Mar (archived in Mar, so still active in Mar)
    expect(row.months[3].status).toBe('inactive'); // Apr (after archive month)
    expect(row.months[3].label).toBe('-');

    // Also verify future month behavior for an active student
    const activeStudent: Student = {
      id: 's2',
      name: 'Kabir',
      phone: '',
      parentPhone: '',
      batchId: 'b2',
      monthlyFee: 500,
      createdAt: '2026-01-01T00:00:00Z',
    };
    const activePages = buildFeeRegisterPages({
      batches,
      students: [activeStudent],
      records: [],
      feeDocsByMonth: {},
      startMonth: '2026-01',
      endMonth: '2026-12',
      currentMonth: '2026-02',
      printedOn: '2026-02-15',
    });
    expect(activePages[0].rows[0].months[1].status).toBe('unpaid'); // Feb
    expect(activePages[0].rows[0].months[2].status).toBe('future'); // Mar
    expect(activePages[0].rows[0].months[2].label).toBe('');
  });

  it('computes totals with saved amounts, fallback monthlyFee, and students without a fee', () => {
    const students: Student[] = [
      {
        id: 's1',
        name: 'Aarav',
        phone: '',
        parentPhone: '',
        batchId: 'b2',
        monthlyFee: 1000,
        createdAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 's2',
        name: 'NoFee',
        phone: '',
        parentPhone: '',
        batchId: 'b2',
        createdAt: '2026-01-01T00:00:00Z',
      },
    ];
    const feeDocsByMonth: Record<string, MonthlyFeeDoc> = {
      '2026-01': {
        month: '2026-01',
        students: {
          s1: { status: 'paid', amount: 1200 }, // differs from 1000
          s2: { status: 'paid', amount: 0 },
        },
      },
      '2026-02': {
        month: '2026-02',
        students: {
          s1: { status: 'unpaid', amount: 900 }, // saved unpaid override
        },
      },
    };

    const pages = buildFeeRegisterPages({
      batches,
      students,
      records: [],
      feeDocsByMonth,
      startMonth: '2026-01',
      endMonth: '2026-12',
      currentMonth: '2026-03',
      printedOn: '2026-03-10',
    });

    const p = pages[0];
    expect(p.studentsWithoutFeeCount).toBe(1);
    expect(p.rows[0].months[0].differsFromBase).toBe(true);
    expect(p.rows[0].months[0].label).toBe('Paid\n1200');
    expect(p.rows[0].totalPaid).toBe(1200);
    // Feb saved unpaid (900) + Mar fallback monthlyFee (1000) = 1900
    expect(p.rows[0].totalDue).toBe(1900);
    expect(p.rows[1].totalPaid).toBe(0);
    expect(p.rows[1].totalDue).toBe(0);
    expect(p.grandTotalPaid).toBe(1200);
    expect(p.grandTotalDue).toBe(1900);

    const grid = toFeeRegister2DArray(p);
    expect(grid[0][0]).toBe('FEE REGISTER');
    expect(grid[grid.length - 2][0]).toBe('Students without a fee amount: 1');
    expect(grid[grid.length - 1][0]).toBe("Teacher's signature: ________");
  });

  it('splits ranges crossing two years into separate year pages and formats filenames', () => {
    const students: Student[] = [
      {
        id: 's1',
        name: 'Aarav',
        phone: '',
        parentPhone: '',
        batchId: 'b2',
        monthlyFee: 1000,
        createdAt: '2025-01-01T00:00:00Z',
      },
    ];

    const pages = buildFeeRegisterPages({
      batches,
      students,
      records: [],
      feeDocsByMonth: {},
      startMonth: '2025-11',
      endMonth: '2026-02',
      currentMonth: '2026-02',
      printedOn: '2026-02-15',
    });

    expect(pages.map((p) => p.sheetName)).toEqual(['Fees 2025', 'Fees 2026']);
    expect(pages[0].rows[0].totalDue).toBe(2000); // Nov, Dec 2025
    expect(pages[1].rows[0].totalDue).toBe(2000); // Jan, Feb 2026

    expect(buildFeeExportFilename('All Classes', '2026-01', '2026-12', 'xlsx')).toBe(
      'Fees_All_2026.xlsx',
    );
    expect(buildFeeExportFilename('Class 2', '2025-11', '2026-02', 'csv')).toBe(
      'Fees_Class_2_2025-11_to_2026-02.csv',
    );
  });
});
