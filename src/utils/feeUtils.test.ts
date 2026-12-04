import { describe, expect, it } from 'vitest';
import type { Batch, MonthlyFeeDoc, Student } from '../types/attendance';
import {
  buildFeesCsv,
  getFeeTotals,
  isStudentActiveInMonth,
  resolveMonthFeeRows,
} from './feeUtils';

const batches: Batch[] = [
  { id: 'b1', name: 'Class 10', timing: '4 PM', days: ['Mon', 'Wed'], createdAt: '' },
];

const students: Student[] = [
  {
    id: 's1',
    name: 'Aarav',
    phone: '9000011111',
    parentPhone: '',
    batchId: 'b1',
    monthlyFee: 1500,
    createdAt: '',
  },
  {
    id: 's2',
    name: 'Diya',
    phone: '9000022222',
    parentPhone: '',
    batchId: 'b1',
    monthlyFee: 2000,
    createdAt: '',
  },
  {
    id: 's3',
    name: 'Kabir',
    phone: '9000033333',
    parentPhone: '',
    batchId: 'b1',
    monthlyFee: 1200,
    archived: true,
    archivedAt: '2026-11-15',
    createdAt: '',
  },
];

describe('feeUtils', () => {
  it('includes archived student in archive month and excludes in the month after', () => {
    expect(isStudentActiveInMonth(students[2], '2026-11')).toBe(true);
    expect(isStudentActiveInMonth(students[2], '2026-12')).toBe(false);
  });

  it('defaults new month entries to unpaid using student monthlyFee', () => {
    const emptyDoc: MonthlyFeeDoc = { month: '2026-12', students: {} };
    const rows = resolveMonthFeeRows(batches, students, emptyDoc, '2026-12');

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      student: { id: 's1' },
      status: 'unpaid',
      amount: 1500,
    });
    expect(rows[1]).toMatchObject({
      student: { id: 's2' },
      status: 'unpaid',
      amount: 2000,
    });
  });

  it('computes collected, pending, and unpaidCount totals accurately', () => {
    const doc: MonthlyFeeDoc = {
      month: '2026-12',
      students: {
        s1: { status: 'paid', amount: 1500, paidOn: '2026-12-03' },
      },
    };
    const rows = resolveMonthFeeRows(batches, students, doc, '2026-12');
    const totals = getFeeTotals(rows);

    expect(totals).toEqual({
      collected: 1500,
      pending: 2000,
      unpaidCount: 1,
      paidCount: 1,
    });
  });

  it('builds standalone CSV for fees export', () => {
    const doc: MonthlyFeeDoc = {
      month: '2026-12',
      students: {
        s1: { status: 'paid', amount: 1500, paidOn: '2026-12-03' },
      },
    };
    const rows = resolveMonthFeeRows(batches, students, doc, '2026-12');
    const csv = buildFeesCsv(rows, '2026-12');

    expect(csv).toContain('Month,Student,Class,Status,Amount,Paid On');
    expect(csv).toContain('2026-12,Aarav,Class 10,Paid,1500,2026-12-03');
    expect(csv).toContain('2026-12,Diya,Class 10,Unpaid,2000,');
  });
});
