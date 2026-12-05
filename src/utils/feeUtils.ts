import type { Batch, FeeStatus, MonthlyFeeDoc, Student } from '../types/attendance';
import { compareClasses, compareStudentNames } from './classOrder';

export interface FeeRow {
  student: Student;
  batchName: string;
  status: FeeStatus;
  amount: number;
  paidOn?: string;
}

export interface FeeTotals {
  collected: number;
  pending: number;
  unpaidCount: number;
  paidCount: number;
}

/**
 * Archived students remain included during their archive month and are excluded
 * starting the month after `archivedAt` (YYYY-MM).
 */
export function isStudentActiveInMonth(student: Student, monthKey: string): boolean {
  if (!student.archived) return true;
  if (!student.archivedAt) return false;
  return student.archivedAt.slice(0, 7) >= monthKey;
}

export function resolveMonthFeeRows(
  batches: Batch[],
  students: Student[],
  feeDoc: MonthlyFeeDoc | undefined,
  monthKey: string,
): FeeRow[] {
  const batchMap = new Map(batches.map((b) => [b.id, b]));
  const entries = feeDoc?.students ?? {};

  return students
    .filter((s) => isStudentActiveInMonth(s, monthKey))
    .map((student) => {
      const saved = entries[student.id];
      const status: FeeStatus = saved?.status === 'paid' ? 'paid' : 'unpaid';
      const amount =
        saved && Number.isFinite(saved.amount) && saved.amount >= 0
          ? saved.amount
          : (student.monthlyFee ?? 0);

      return {
        student,
        batchName: batchMap.get(student.batchId)?.name ?? 'Unknown class',
        status,
        amount,
        paidOn: status === 'paid' ? saved?.paidOn : undefined,
      };
    })
    .sort((a, b) => {
      const classDiff = compareClasses(
        batchMap.get(a.student.batchId) ?? { name: a.batchName },
        batchMap.get(b.student.batchId) ?? { name: b.batchName },
      );
      if (classDiff !== 0) return classDiff;
      return compareStudentNames(a.student.name, b.student.name);
    });
}

export function getFeeTotals(rows: FeeRow[]): FeeTotals {
  let collected = 0;
  let pending = 0;
  let unpaidCount = 0;
  let paidCount = 0;

  for (const row of rows) {
    if (row.status === 'paid') {
      collected += row.amount;
      paidCount += 1;
    } else {
      pending += row.amount;
      unpaidCount += 1;
    }
  }

  return { collected, pending, unpaidCount, paidCount };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildFeesCsv(rows: FeeRow[], monthKey: string): string {
  const header = ['Month', 'Student', 'Class', 'Status', 'Amount', 'Paid On'];
  const lines = [header.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    lines.push(
      [
        monthKey,
        row.student.name,
        row.batchName,
        row.status === 'paid' ? 'Paid' : 'Unpaid',
        String(row.amount),
        row.paidOn ?? '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return `${lines.join('\r\n')}\r\n`;
}
