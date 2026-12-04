import type { AttendanceRecord, Batch, Holiday, Student, Weekday } from '../types/attendance';
import {
  getHolidayForBatchDate,
  isStudentActiveInRange,
  isStudentActiveOnDate,
} from './studentFilters';

export type RegisterCell = 'P' | 'A' | 'H' | '';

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
  className?: string;
  remarks?: string;
  rowGreyFlags?: boolean[];
  dayCells: RegisterCell[];
  totalPresent: number;
  totalAbsent: number;
  percentageLabel: string;
}

export interface RegisterPage {
  isCombined?: boolean;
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
  holidays?: Holiday[];
  startDate: string;
  endDate: string;
}): RegisterPage[] {
  const { batches, students, records, holidays = [], startDate, endDate } = options;
  if (!startDate || !endDate || startDate > endDate) return [];

  const months = enumerateMonths(startDate, endDate);
  const pages: RegisterPage[] = [];

  for (const batch of batches) {
    const allBatchStudents = students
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
      const monthStart = `${year}-${monthStr}-01`;
      const monthEnd = `${year}-${monthStr}-${String(daysInMonth).padStart(2, '0')}`;
      const monthLabel = `${SHORT_MONTHS[month - 1]} ${year}`;
      const fullMonthLabel = new Date(year, month - 1, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });

      const batchStudents = allBatchStudents.filter((s) =>
        isStudentActiveInRange(s, monthStart, monthEnd),
      );

      const days: RegisterDayMeta[] = [];
      const holidayByDayIdx: boolean[] = [];
      for (let day = 1; day <= daysInMonth; day += 1) {
        const isoDate = `${year}-${monthStr}-${String(day).padStart(2, '0')}`;
        const jsDay = new Date(year, month - 1, day).getDay();
        const weekdayName = WEEKDAY_NAMES[jsDay];
        const inRange = isoDate >= startDate && isoDate <= endDate;
        const isHoliday = inRange && Boolean(getHolidayForBatchDate(holidays, isoDate, batch.id));
        const hasSavedRecord = batchRecordsByDate.has(isoDate);
        const isScheduled = batch.days.includes(weekdayName);

        holidayByDayIdx.push(isHoliday);
        // Grey if outside range, holiday, OR non-scheduled without extra-class record
        const isGrey = !inRange || isHoliday || (!isScheduled && !hasSavedRecord);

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
          if (!isStudentActiveOnDate(student, d.isoDate)) {
            return '';
          }
          if (holidayByDayIdx[dayIdx]) {
            return 'H';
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
          remarks: student.remarks ?? '',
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
        isCombined: false,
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
 * Builds combined attendance-notebook register pages: one page per month across all batches,
 * sorted naturally by class name then student name, with per-row non-class & holiday shading.
 */
export function buildCombinedRegisterPages(options: {
  batches: Batch[];
  students: Student[];
  records: AttendanceRecord[];
  holidays?: Holiday[];
  startDate: string;
  endDate: string;
}): RegisterPage[] {
  const { batches, students, records, holidays = [], startDate, endDate } = options;
  if (!startDate || !endDate || startDate > endDate) return [];

  const batchMap = new Map(batches.map((b) => [b.id, b]));
  const sortedAllStudents = [...students]
    .filter((s) => batchMap.has(s.batchId))
    .sort((a, b) => {
      const classA = batchMap.get(a.batchId)?.name ?? '';
      const classB = batchMap.get(b.batchId)?.name ?? '';
      const classDiff = classA.localeCompare(classB, undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      if (classDiff !== 0) return classDiff;
      return a.name.localeCompare(b.name);
    });

  const recordByBatchDate = new Map<string, AttendanceRecord>();
  for (const rec of records) {
    recordByBatchDate.set(`${rec.batchId}::${rec.date}`, rec);
  }

  const months = enumerateMonths(startDate, endDate);
  const pages: RegisterPage[] = [];

  for (const { year, month } of months) {
    const daysInMonth = new Date(year, month, 0).getDate();
    const monthStr = String(month).padStart(2, '0');
    const monthStart = `${year}-${monthStr}-01`;
    const monthEnd = `${year}-${monthStr}-${String(daysInMonth).padStart(2, '0')}`;
    const monthLabel = `${SHORT_MONTHS[month - 1]} ${year}`;
    const fullMonthLabel = new Date(year, month - 1, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    const sortedStudents = sortedAllStudents.filter((s) =>
      isStudentActiveInRange(s, monthStart, monthEnd),
    );

    const days: RegisterDayMeta[] = [];
    const weekdayNamesByDay: Weekday[] = [];
    for (let day = 1; day <= daysInMonth; day += 1) {
      const isoDate = `${year}-${monthStr}-${String(day).padStart(2, '0')}`;
      const jsDay = new Date(year, month - 1, day).getDay();
      weekdayNamesByDay.push(WEEKDAY_NAMES[jsDay]);
      days.push({
        day,
        isoDate,
        weekdayLetter: WEEKDAY_LETTERS[jsDay],
        isGrey: isoDate < startDate || isoDate > endDate,
      });
    }

    const dailyPresentCounts = new Array<number>(daysInMonth).fill(0);
    const dailyAbsentCounts = new Array<number>(daysInMonth).fill(0);
    const dayHasAnyActiveClassRow = new Array<boolean>(daysInMonth).fill(false);

    const rows: RegisterStudentRow[] = sortedStudents.map((student, idx) => {
      const batch = batchMap.get(student.batchId)!;
      let totalPresent = 0;
      let totalAbsent = 0;
      const rowGreyFlags: boolean[] = [];

      const dayCells: RegisterCell[] = days.map((d, dayIdx) => {
        const inRange = d.isoDate >= startDate && d.isoDate <= endDate;
        const isHoliday = inRange && Boolean(getHolidayForBatchDate(holidays, d.isoDate, batch.id));
        const rec = recordByBatchDate.get(`${batch.id}::${d.isoDate}`);
        const isScheduled = batch.days.includes(weekdayNamesByDay[dayIdx]);
        const isGrey = !inRange || isHoliday || (!isScheduled && !rec);
        rowGreyFlags.push(isGrey);

        if (!isGrey) {
          dayHasAnyActiveClassRow[dayIdx] = true;
        }

        if (!inRange || !isStudentActiveOnDate(student, d.isoDate)) return '';
        if (isHoliday) return 'H';

        const status = rec?.entries[student.id];
        if (status === 'present') {
          totalPresent += 1;
          dailyPresentCounts[dayIdx] += 1;
          return 'P';
        }
        if (status === 'absent') {
          totalAbsent += 1;
          dailyAbsentCounts[dayIdx] += 1;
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
        className: batch.name,
        remarks: student.remarks ?? '',
        rowGreyFlags,
        dayCells,
        totalPresent,
        totalAbsent,
        percentageLabel,
      };
    });

    const dailyPresent: Array<number | ''> = days.map((d, idx) =>
      d.isGrey || (rows.length > 0 && !dayHasAnyActiveClassRow[idx]) ? '' : dailyPresentCounts[idx],
    );
    const dailyAbsent: Array<number | ''> = days.map((d, idx) =>
      d.isGrey || (rows.length > 0 && !dayHasAnyActiveClassRow[idx]) ? '' : dailyAbsentCounts[idx],
    );

    pages.push({
      isCombined: true,
      batchId: 'all',
      batchName: 'All Classes',
      batchTiming: '',
      year,
      month,
      monthLabel,
      fullMonthLabel,
      days,
      rows,
      dailyPresent,
      dailyAbsent,
      grandTotalPresent: 0,
      grandTotalAbsent: 0,
    });
  }

  return pages;
}

/**
 * Converts a RegisterPage into a plain 2D array suitable for CSV, Excel, or testing.
 */
export function toRegister2DArray(page: RegisterPage): Array<Array<string | number>> {
  const isCombined = Boolean(page.isCombined);
  const leadingCols = isCombined ? 3 : 2;
  const totalCols = leadingCols + page.days.length + 4;
  const blankTail = ['', '', '', ''];

  const titleRow: Array<string | number> = new Array(totalCols).fill('');
  titleRow[0] = 'ATTENDANCE REGISTER';

  const metaRow: Array<string | number> = new Array(totalCols).fill('');
  if (isCombined) {
    metaRow[0] = 'Class: All Classes';
    metaRow[Math.floor(totalCols / 2)] = `Month: ${page.fullMonthLabel}`;
  } else {
    metaRow[0] = `Class: ${page.batchName}`;
    metaRow[Math.floor(totalCols / 2)] = `Month: ${page.fullMonthLabel}`;
    metaRow[totalCols - 2] = `Timing: ${page.batchTiming}`;
  }

  const dayHeaderRow: Array<string | number> = isCombined
    ? [
        'S.No',
        'Name of Student',
        'Class',
        ...page.days.map((d) => d.day),
        'Total Present',
        'Total Absent',
        'Attendance %',
        'Remarks',
      ]
    : [
        'S.No',
        'Name of Student',
        ...page.days.map((d) => d.day),
        'Total Present',
        'Total Absent',
        'Attendance %',
        'Remarks',
      ];

  const weekdayHeaderRow: Array<string | number> = isCombined
    ? ['', '', '', ...page.days.map((d) => d.weekdayLetter), ...blankTail]
    : ['', '', ...page.days.map((d) => d.weekdayLetter), ...blankTail];

  const studentRows: Array<Array<string | number>> = page.rows.map((r) =>
    isCombined
      ? [
          r.sNo,
          r.studentName,
          r.className ?? '',
          ...r.dayCells,
          r.totalPresent,
          r.totalAbsent,
          r.percentageLabel,
          r.remarks ?? '',
        ]
      : [
          r.sNo,
          r.studentName,
          ...r.dayCells,
          r.totalPresent,
          r.totalAbsent,
          r.percentageLabel,
          r.remarks ?? '',
        ],
  );

  const totalPresentRow: Array<string | number> = isCombined
    ? ['', 'Total Present', '', ...page.dailyPresent, '', '', '', '']
    : ['', 'Total Present', ...page.dailyPresent, page.grandTotalPresent, '', '', ''];

  const totalAbsentRow: Array<string | number> = isCombined
    ? ['', 'Total Absent', '', ...page.dailyAbsent, '', '', '', '']
    : ['', 'Total Absent', ...page.dailyAbsent, '', page.grandTotalAbsent, '', ''];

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
