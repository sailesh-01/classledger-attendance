import type { AttendanceRecord, Batch, Holiday, Student } from '../types/attendance';
import { compareClasses, compareStudentNames } from './classOrder';
import { getHolidayForBatchDate, isStudentActiveOnDate } from './studentFilters';

export interface DateRange {
  startDate?: string;
  endDate?: string;
}

export interface StudentStats {
  studentId: string;
  presentCount: number;
  absentCount: number;
  totalMarkedDays: number;
  /** Rounded to 1 decimal place, or null if totalMarkedDays === 0 */
  percentage: number | null;
}

export interface BatchStats {
  batchId: string;
  presentCount: number;
  absentCount: number;
  totalMarkedDays: number;
  percentage: number | null;
}

export interface LowAttendanceItem {
  student: Student;
  stats: StudentStats;
}

export type MatrixCell = 'P' | 'A' | 'H' | '-';

export interface MonthMatrix {
  days: number[];
  rows: Record<string, Record<number, MatrixCell>>;
}

export interface OverallStats {
  percentage: number | null;
  totalClassesMarked: number;
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function filterByDateRange(
  records: AttendanceRecord[],
  dateRange?: DateRange,
  holidays: Holiday[] = [],
): AttendanceRecord[] {
  return records.filter((r) => {
    if (dateRange?.startDate && r.date < dateRange.startDate) return false;
    if (dateRange?.endDate && r.date > dateRange.endDate) return false;
    if (holidays.length > 0 && getHolidayForBatchDate(holidays, r.date, r.batchId)) return false;
    return true;
  });
}

/**
 * Computes present, absent, total marked days, and percentage (1 decimal) for one student.
 * Unmarked days and holiday days are never counted as absent.
 */
export function getStudentStats(
  studentId: string,
  records: AttendanceRecord[],
  dateRange?: DateRange,
  holidays: Holiday[] = [],
  student?: Student,
): StudentStats {
  const scoped = filterByDateRange(records, dateRange, holidays);
  let presentCount = 0;
  let absentCount = 0;

  for (const rec of scoped) {
    if (student && !isStudentActiveOnDate(student, rec.date)) continue;
    const status = rec.entries[studentId];
    if (status === 'present') presentCount += 1;
    else if (status === 'absent') absentCount += 1;
  }

  const totalMarkedDays = presentCount + absentCount;
  const percentage =
    totalMarkedDays === 0 ? null : roundToOneDecimal((presentCount / totalMarkedDays) * 100);

  return {
    studentId,
    presentCount,
    absentCount,
    totalMarkedDays,
    percentage,
  };
}

/**
 * Computes attendance stats averaged across all marked student entries in a batch.
 */
export function getBatchStats(
  batchId: string,
  records: AttendanceRecord[],
  dateRange?: DateRange,
  holidays: Holiday[] = [],
): BatchStats {
  const scoped = filterByDateRange(records, dateRange, holidays).filter(
    (r) => r.batchId === batchId,
  );
  let presentCount = 0;
  let absentCount = 0;

  for (const rec of scoped) {
    for (const status of Object.values(rec.entries)) {
      if (status === 'present') presentCount += 1;
      else if (status === 'absent') absentCount += 1;
    }
  }

  const totalEntries = presentCount + absentCount;
  const percentage =
    totalEntries === 0 ? null : roundToOneDecimal((presentCount / totalEntries) * 100);

  return {
    batchId,
    presentCount,
    absentCount,
    totalMarkedDays: scoped.length,
    percentage,
  };
}

/**
 * Returns active (non-archived) students strictly below the threshold, sorted lowest first.
 */
export function getLowAttendanceStudents(
  students: Student[],
  records: AttendanceRecord[],
  threshold: number = 75,
  dateRange?: DateRange,
  holidays: Holiday[] = [],
  batches?: Batch[],
): LowAttendanceItem[] {
  const result: LowAttendanceItem[] = [];

  for (const student of students) {
    if (student.archived) continue;
    const stats = getStudentStats(student.id, records, dateRange, holidays, student);
    if (stats.percentage !== null && stats.percentage < threshold) {
      result.push({ student, stats });
    }
  }

  const batchMap = batches ? new Map(batches.map((b) => [b.id, b])) : null;

  return result.sort((a, b) => {
    const pctDiff = (a.stats.percentage ?? 0) - (b.stats.percentage ?? 0);
    if (pctDiff !== 0) return pctDiff;
    if (b.stats.absentCount !== a.stats.absentCount) {
      return b.stats.absentCount - a.stats.absentCount;
    }
    if (batchMap) {
      const classDiff = compareClasses(
        batchMap.get(a.student.batchId) ?? { name: '' },
        batchMap.get(b.student.batchId) ?? { name: '' },
      );
      if (classDiff !== 0) return classDiff;
    }
    return compareStudentNames(a.student.name, b.student.name);
  });
}

/**
 * Builds a day-by-day P / A / H / - matrix for a 1-based month (1 = Jan .. 12 = Dec).
 */
export function getMonthMatrix(
  studentIds: string[],
  records: AttendanceRecord[],
  year: number,
  month: number,
  holidays: Holiday[] = [],
  studentBatchMap?: Map<string, string>,
): MonthMatrix {
  const daysInMonth = new Date(year, month, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, idx) => idx + 1);
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;

  const monthRecords = records.filter((r) => r.date.startsWith(monthPrefix));
  const byDay = new Map<number, AttendanceRecord[]>();
  for (const rec of monthRecords) {
    const dayNum = Number(rec.date.slice(8, 10));
    const list = byDay.get(dayNum) ?? [];
    list.push(rec);
    byDay.set(dayNum, list);
  }

  const rows: Record<string, Record<number, MatrixCell>> = {};
  for (const sid of studentIds) {
    const row: Record<number, MatrixCell> = {};
    const batchId = studentBatchMap?.get(sid) ?? '';
    for (const day of days) {
      const isoDate = `${monthPrefix}${String(day).padStart(2, '0')}`;
      if (holidays.length > 0 && batchId && getHolidayForBatchDate(holidays, isoDate, batchId)) {
        row[day] = 'H';
        continue;
      }
      let cell: MatrixCell = '-';
      const dayRecs = byDay.get(day);
      if (dayRecs) {
        for (const rec of dayRecs) {
          const status = rec.entries[sid];
          if (status === 'present') cell = 'P';
          else if (status === 'absent') cell = 'A';
        }
      }
      row[day] = cell;
    }
    rows[sid] = row;
  }

  return { days, rows };
}

/**
 * Returns sorted absent dates (YYYY-MM-DD) for a student within an optional date range.
 */
export function getStudentAbsentDates(
  studentId: string,
  records: AttendanceRecord[],
  dateRange?: DateRange,
  holidays: Holiday[] = [],
): string[] {
  return filterByDateRange(records, dateRange, holidays)
    .filter((r) => r.entries[studentId] === 'absent')
    .map((r) => r.date)
    .sort((a, b) => a.localeCompare(b));
}

/**
 * Computes overall attendance percentage and total marked class sessions for the given records.
 */
export function getOverallStats(
  records: AttendanceRecord[],
  studentIds: string[],
  dateRange?: DateRange,
  holidays: Holiday[] = [],
): OverallStats {
  const scoped = filterByDateRange(records, dateRange, holidays);
  const allowed = new Set(studentIds);
  let present = 0;
  let absent = 0;

  for (const rec of scoped) {
    for (const [sid, status] of Object.entries(rec.entries)) {
      if (!allowed.has(sid)) continue;
      if (status === 'present') present += 1;
      else if (status === 'absent') absent += 1;
    }
  }

  const total = present + absent;
  return {
    percentage: total === 0 ? null : roundToOneDecimal((present / total) * 100),
    totalClassesMarked: scoped.length,
  };
}
