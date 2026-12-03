import type { AttendanceRecord, Batch, Student, Weekday } from '../types/attendance';

export type RegisterCell = 'P' | 'A' | '';

export interface RegisterDayMeta {
  day: number;
  isoDate: string;
  weekdayLetter: string;
  isGrey: boolean;
}

export interface RegisterStudentRow {
  sNo: number;
  studentId: string;
  studentName: string;
  dayCells: RegisterCell[];
  totalPresent: number;
  totalAbsent: number;
  percentageLabel: string;
}

export interface RegisterPage {
  batchId: string;
  batchName: string;
  batchTiming: string;
  year: number;
  month: number; // 1-12
  monthLabel: string; // e.g., "Dec 2026"
  fullMonthLabel: string; // e.g., "December 2026"
  days: RegisterDayMeta[];
  rows: RegisterStudentRow[];
  dailyPresent: Array<number | ''>;
  dailyAbsent: Array<number | ''>;
  grandTotalPresent: number;
  grandTotalAbsent: number;
}

const WEEKDAY_NAMES: Weekday[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const SHORT_MONTHS = [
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
];

function enumerateMonths(startDate: string, endDate: string): Array<{ year: number; month: number }> {
  const [sy, sm] = startDate.split('-').map(Number);
  const [ey, em] = endDate.split('-').map(Number);
  if (!sy || !sm || !ey || !em) return [];

  const result: Array<{ year: number; month: number }> = [];
  let y = sy;
  let m = sm;
  while (y < ey || (y === ey && m <= em)) {
    result.push({ year: y, month: m });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return result;
}

/**
 * Builds attendance-notebook register pages: one page per (batch, month) in [startDate, endDate].
 */
export function buildRegisterPages(options: {
  batches: Batch[];
  students: Student[];
  records: AttendanceRecord[];
  startDate: string;
  endDate: string;
}): RegisterPage[] {
  const { batches, students, records, startDate, endDate } = options;
  if (!startDate || !endDate || startDate > endDate) return [];

  const months = enumerateMonths(startDate, endDate);
  const pages: RegisterPage[] = [];

  for (const batch of batches) {
    const batchStudents = students
      .filter((s) => s.batchId === batch.id)
      .sort((a, b) => a.name.localeCompare(b.name));

    const batchRecordsByDate = new Map<string, AttendanceRecord>();
    for (const rec of records) {
      if (rec.batchId === batch.id) {
        batchRecordsByDate.set(rec.date, rec);
      }
    }

    for (const { year, month } of months) {
      const daysInMonth = new Date(year, month, 0).getDate();
      const monthStr = String(month).padStart(2, '0');
      const monthLabel = `${SHORT_MONTHS[month - 1]} ${year}`;
      const fullMonthLabel = new Date(year, month - 1, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });

      const days: RegisterDayMeta[] = [];
      for (let day = 1; day <= daysInMonth; day += 1) {
        const isoDate = `${year}-${monthStr}-${String(day).padStart(2, '0')}`;
        const jsDay = new Date(year, month - 1, day).getDay();
        const weekdayName = WEEKDAY_NAMES[jsDay];
        const inRange = isoDate >= startDate && isoDate <= endDate;
        const hasSavedRecord = batchRecordsByDate.has(isoDate);
        const isScheduled = batch.days.includes(weekdayName);

        // Grey if outside range, OR if not a scheduled class day and no extra-class record exists
        const isGrey = !inRange || (!isScheduled && !hasSavedRecord);

        days.push({
          day,
          isoDate,
          weekdayLetter: WEEKDAY_LETTERS[jsDay],
          isGrey,
        });
      }

      const dailyPresentCounts = new Array<number>(daysInMonth).fill(0);
      const dailyAbsentCounts = new Array<number>(daysInMonth).fill(0);
      let grandTotalPresent = 0;
      let grandTotalAbsent = 0;

      const rows: RegisterStudentRow[] = batchStudents.map((student, idx) => {
        let totalPresent = 0;
        let totalAbsent = 0;

        const dayCells: RegisterCell[] = days.map((d, dayIdx) => {
          if (d.isoDate < startDate || d.isoDate > endDate) {
            return '';
          }
          const rec = batchRecordsByDate.get(d.isoDate);
          const status = rec?.entries[student.id];
          if (status === 'present') {
            totalPresent += 1;
            dailyPresentCounts[dayIdx] += 1;
            grandTotalPresent += 1;
            return 'P';
          }
          if (status === 'absent') {
            totalAbsent += 1;
            dailyAbsentCounts[dayIdx] += 1;
            grandTotalAbsent += 1;
            return 'A';
          }
          return '';
        });

        const marked = totalPresent + totalAbsent;
        const percentageLabel =
          marked === 0 ? 'N/A' : `${Math.round((totalPresent / marked) * 1000) / 10}%`;

        return {
          sNo: idx + 1,
          studentId: student.id,
          studentName: student.name,
          dayCells,
          totalPresent,
          totalAbsent,
          percentageLabel,
        };
      });

      const dailyPresent: Array<number | ''> = days.map((d, idx) =>
        d.isGrey ? '' : dailyPresentCounts[idx],
      );
      const dailyAbsent: Array<number | ''> = days.map((d, idx) =>
        d.isGrey ? '' : dailyAbsentCounts[idx],
      );

      pages.push({
        batchId: batch.id,
        batchName: batch.name,
        batchTiming: batch.timing,
        year,
        month,
        monthLabel,
        fullMonthLabel,
        days,
        rows,
        dailyPresent,
        dailyAbsent,
        grandTotalPresent,
        grandTotalAbsent,
      });
    }
  }

  return pages;
}

/**
 * Converts a RegisterPage into a plain 2D array suitable for CSV, Excel, or testing.
 */
export function toRegister2DArray(page: RegisterPage): Array<Array<string | number>> {
  const totalCols = 2 + page.days.length + 4;
  const blankTail = ['', '', '', ''];

  const titleRow: Array<string | number> = new Array(totalCols).fill('');
  titleRow[0] = 'ATTENDANCE REGISTER';

  const metaRow: Array<string | number> = new Array(totalCols).fill('');
  metaRow[0] = `Class: ${page.batchName}`;
  metaRow[Math.floor(totalCols / 2)] = `Month: ${page.fullMonthLabel}`;
  metaRow[totalCols - 2] = `Timing: ${page.batchTiming}`;

  const dayHeaderRow: Array<string | number> = [
    'S.No',
    'Name of Student',
    ...page.days.map((d) => d.day),
    'Total Present',
    'Total Absent',
    'Attendance %',
    'Remarks',
  ];

  const weekdayHeaderRow: Array<string | number> = [
    '',
    '',
    ...page.days.map((d) => d.weekdayLetter),
    ...blankTail,
  ];

  const studentRows: Array<Array<string | number>> = page.rows.map((r) => [
    r.sNo,
    r.studentName,
    ...r.dayCells,
    r.totalPresent,
    r.totalAbsent,
    r.percentageLabel,
    '',
  ]);

  const totalPresentRow: Array<string | number> = [
    '',
    'Total Present',
    ...page.dailyPresent,
    page.grandTotalPresent,
    '',
    '',
    '',
  ];

  const totalAbsentRow: Array<string | number> = [
    '',
    'Total Absent',
    ...page.dailyAbsent,
    '',
    page.grandTotalAbsent,
    '',
    '',
  ];

  const signatureRow: Array<string | number> = new Array(totalCols).fill('');
  signatureRow[0] = "Teacher's signature: ________";

  return [
    titleRow,
    metaRow,
    dayHeaderRow,
    weekdayHeaderRow,
    ...studentRows,
    totalPresentRow,
    totalAbsentRow,
    signatureRow,
  ];
}

export function buildExportFilename(
  batchLabel: string,
  startDate: string,
  endDate: string,
  ext: 'xlsx' | 'csv',
): string {
  const safeBatch = batchLabel.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'All';
  return `Attendance_${safeBatch}_${startDate}_to_${endDate}.${ext}`;
}
