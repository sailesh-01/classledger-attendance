import type { AttendanceRecord, Batch, MonthlyFeeDoc, Student } from '../types/attendance';
import { compareClasses, compareStudentNames } from './classOrder';

export const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export type FeeRegisterCellStatus = 'paid' | 'unpaid' | 'inactive' | 'future' | 'outside';

export interface FeeRegisterMonthCell {
  monthKey: string;
  status: FeeRegisterCellStatus;
  amount: number;
  label: string;
  differsFromBase: boolean;
}

export interface FeeRegisterStudentRow {
  sNo: number;
  studentId: string;
  studentName: string;
  className: string;
  monthlyFee: number;
  hasNoFee: boolean;
  months: FeeRegisterMonthCell[]; // always 12 entries (Jan..Dec)
  totalPaid: number;
  totalDue: number;
}

export interface FeeRegisterYearPage {
  year: number;
  sheetName: string;
  classLabel: string;
  printedOn: string;
  rows: FeeRegisterStudentRow[];
  monthlyCollected: number[]; // 12 entries
  monthlyPending: number[]; // 12 entries
  grandTotalPaid: number;
  grandTotalDue: number;
  studentsWithoutFeeCount: number;
}

function getStudentStartMonth(
  student: Student,
  records: AttendanceRecord[],
  feeDocsByMonth: Record<string, MonthlyFeeDoc>,
): string | null {
  const candidates: string[] = [];

  if (student.createdAt && /^\d{4}-\d{2}/.test(student.createdAt)) {
    candidates.push(student.createdAt.slice(0, 7));
  }

  for (const rec of records) {
    if (rec.date && /^\d{4}-\d{2}/.test(rec.date) && rec.entries[student.id] !== undefined) {
      candidates.push(rec.date.slice(0, 7));
    }
  }

  for (const [monthKey, doc] of Object.entries(feeDocsByMonth)) {
    if (doc.students[student.id] !== undefined) {
      candidates.push(monthKey);
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort();
  return candidates[0];
}

export function enumerateFeeMonths(startMonth: string, endMonth: string): string[] {
  const [sy, sm] = startMonth.split('-').map(Number);
  const [ey, em] = endMonth.split('-').map(Number);
  if (!sy || !sm || !ey || !em || startMonth > endMonth) return [];

  const out: string[] = [];
  let y = sy;
  let m = sm;
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

export function buildFeeExportFilename(
  classLabel: string,
  startMonth: string,
  endMonth: string,
  format: 'xlsx' | 'csv',
): string {
  const safeClass =
    classLabel === 'All Classes'
      ? 'All'
      : classLabel.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Class';

  const [sy, sm] = startMonth.split('-');
  const [ey, em] = endMonth.split('-');
  const rangePart = sy === ey && sm === '01' && em === '12' ? sy : `${startMonth}_to_${endMonth}`;

  return `Fees_${safeClass}_${rangePart}.${format}`;
}

export function buildFeeRegisterPages(options: {
  batches: Batch[];
  students: Student[];
  records: AttendanceRecord[];
  feeDocsByMonth: Record<string, MonthlyFeeDoc>;
  startMonth: string; // YYYY-MM
  endMonth: string; // YYYY-MM
  currentMonth: string; // YYYY-MM
  batchId?: string; // 'all' or specific batchId
  printedOn: string;
}): FeeRegisterYearPage[] {
  const {
    batches,
    students,
    records,
    feeDocsByMonth,
    startMonth,
    endMonth,
    currentMonth,
    batchId = 'all',
    printedOn,
  } = options;

  const allMonths = enumerateFeeMonths(startMonth, endMonth);
  if (allMonths.length === 0) return [];

  const batchMap = new Map(batches.map((b) => [b.id, b]));
  const selectedBatchName =
    batchId === 'all' ? 'All Classes' : (batchMap.get(batchId)?.name ?? 'Class');

  const scopedStudents = students
    .filter((s) => (batchId === 'all' ? true : s.batchId === batchId))
    .map((student) => {
      const batch = batchMap.get(student.batchId);
      return {
        student,
        batch: batch ?? { name: 'Unassigned', timing: '' },
        className: batch?.name ?? 'Unassigned',
        startMonth: getStudentStartMonth(student, records, feeDocsByMonth),
        endMonth:
          student.archived && student.archivedAt && /^\d{4}-\d{2}/.test(student.archivedAt)
            ? student.archivedAt.slice(0, 7)
            : null,
      };
    })
    .sort((a, b) => {
      const classCmp = compareClasses(a.batch, b.batch);
      if (classCmp !== 0) return classCmp;
      return compareStudentNames(a.student.name, b.student.name);
    });

  const years = Array.from(new Set(allMonths.map((m) => Number(m.slice(0, 4))))).sort(
    (a, b) => a - b,
  );

  return years.map((year) => {
    const monthlyCollected = Array<number>(12).fill(0);
    const monthlyPending = Array<number>(12).fill(0);
    let grandTotalPaid = 0;
    let grandTotalDue = 0;
    let studentsWithoutFeeCount = 0;
    const rows: FeeRegisterStudentRow[] = [];

    for (const item of scopedStudents) {
      const { student, className, startMonth: stuStart, endMonth: stuEnd } = item;
      const baseFee =
        typeof student.monthlyFee === 'number' && Number.isFinite(student.monthlyFee) && student.monthlyFee > 0
          ? student.monthlyFee
          : 0;
      const hasNoFee = baseFee === 0;

      const months: FeeRegisterMonthCell[] = [];
      let totalPaid = 0;
      let totalDue = 0;
      let hasAnyActiveInRange = false;

      for (let m = 1; m <= 12; m += 1) {
        const monthKey = `${year}-${String(m).padStart(2, '0')}`;
        const inRange = monthKey >= startMonth && monthKey <= endMonth;

        if (!inRange) {
          months.push({
            monthKey,
            status: 'outside',
            amount: 0,
            label: '',
            differsFromBase: false,
          });
          continue;
        }

        const beforeStart = stuStart !== null && monthKey < stuStart;
        const afterArchive = stuEnd !== null && monthKey > stuEnd;

        if (beforeStart || afterArchive) {
          months.push({
            monthKey,
            status: 'inactive',
            amount: 0,
            label: '-',
            differsFromBase: false,
          });
          continue;
        }

        hasAnyActiveInRange = true;

        if (monthKey > currentMonth) {
          months.push({
            monthKey,
            status: 'future',
            amount: 0,
            label: '',
            differsFromBase: false,
          });
          continue;
        }

        const saved = feeDocsByMonth[monthKey]?.students[student.id];
        const status = saved?.status === 'paid' ? 'paid' : 'unpaid';
        const amount =
          saved && Number.isFinite(saved.amount) && saved.amount >= 0 ? saved.amount : baseFee;

        if (status === 'paid') {
          const differsFromBase = amount !== baseFee;
          months.push({
            monthKey,
            status: 'paid',
            amount,
            label: differsFromBase ? `Paid\n${amount}` : 'Paid',
            differsFromBase,
          });
          totalPaid += amount;
          monthlyCollected[m - 1] += amount;
        } else {
          months.push({
            monthKey,
            status: 'unpaid',
            amount,
            label: 'Unpaid',
            differsFromBase: false,
          });
          totalDue += amount;
          monthlyPending[m - 1] += amount;
        }
      }

      if (!hasAnyActiveInRange) continue;

      if (hasNoFee) studentsWithoutFeeCount += 1;
      grandTotalPaid += totalPaid;
      grandTotalDue += totalDue;

      rows.push({
        sNo: rows.length + 1,
        studentId: student.id,
        studentName: student.name,
        className,
        monthlyFee: baseFee,
        hasNoFee,
        months,
        totalPaid,
        totalDue,
      });
    }

    return {
      year,
      sheetName: `Fees ${year}`,
      classLabel: selectedBatchName,
      printedOn,
      rows,
      monthlyCollected,
      monthlyPending,
      grandTotalPaid,
      grandTotalDue,
      studentsWithoutFeeCount,
    };
  });
}

/**
 * Converts one FeeRegisterYearPage into a plain 2D array for Excel or CSV output.
 */
export function toFeeRegister2DArray(page: FeeRegisterYearPage): Array<Array<string | number>> {
  const totalCols = 18; // S.No, Name, Class, Monthly Fee, 12 Months, Total Paid, Total Due
  const emptyRow = () => Array<string | number>(totalCols).fill('');

  const titleRow = emptyRow();
  titleRow[0] = 'FEE REGISTER';

  const metaRow = emptyRow();
  metaRow[0] = `Class: ${page.classLabel}`;
  metaRow[6] = `Year: ${page.year}`;
  metaRow[13] = `Printed on: ${page.printedOn}`;

  const header1 = emptyRow();
  header1[0] = 'S.No';
  header1[1] = 'Name of Student';
  header1[2] = 'Class';
  header1[3] = 'Monthly Fee';
  header1[4] = 'Months';
  header1[16] = 'Total Paid';
  header1[17] = 'Total Due';

  const header2 = emptyRow();
  for (let i = 0; i < 12; i += 1) {
    header2[4 + i] = SHORT_MONTHS[i];
  }

  const studentRows = page.rows.map((r) => [
    r.sNo,
    r.studentName,
    r.className,
    r.monthlyFee,
    ...r.months.map((m) => m.label),
    r.totalPaid,
    r.totalDue,
  ]);

  const collectedRow = emptyRow();
  collectedRow[1] = 'Collected';
  for (let i = 0; i < 12; i += 1) {
    collectedRow[4 + i] = page.monthlyCollected[i];
  }
  collectedRow[16] = page.grandTotalPaid;

  const pendingRow = emptyRow();
  pendingRow[1] = 'Pending';
  for (let i = 0; i < 12; i += 1) {
    pendingRow[4 + i] = page.monthlyPending[i];
  }
  pendingRow[17] = page.grandTotalDue;

  const noteRow = emptyRow();
  noteRow[0] = `Students without a fee amount: ${page.studentsWithoutFeeCount}`;

  const sigRow = emptyRow();
  sigRow[0] = "Teacher's signature: ________";

  return [
    titleRow,
    metaRow,
    header1,
    header2,
    ...studentRows,
    collectedRow,
    pendingRow,
    noteRow,
    sigRow,
  ];
}
