import type { AttendanceRecord, Batch, Holiday, Student } from '../types/attendance';
import { compareClasses, compareStudentNames } from './classOrder';
import { getHolidayForBatchDate } from './studentFilters';

const LAST_BACKUP_KEY = 'classledger_last_backup_v1';

export interface TodaySummaryCounts {
  present: number;
  absent: number;
  notMarked: number;
}

export interface AbsentBatchGroup {
  batch: Batch;
  students: Student[];
}

export interface ConsecutiveAbsenceItem {
  student: Student;
  batchName: string;
  streakDays: number;
}

export interface DailyAttendanceBar {
  date: string;
  dayLabel: string;
  percentage: number;
  present: number;
  total: number;
}

export interface MonthAtAGlance {
  overallPercentage: number | null;
  dailyBars: DailyAttendanceBar[];
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Counts present, absent, and not-marked-yet active students across all classes for todayIso. */
export function getTodaySummaryCounts(
  students: Student[],
  records: AttendanceRecord[],
  todayIso: string,
  holidays: Holiday[] = [],
): TodaySummaryCounts {
  const byBatch = new Map<string, AttendanceRecord>();
  for (const r of records) {
    if (r.date === todayIso) byBatch.set(r.batchId, r);
  }

  let present = 0;
  let absent = 0;
  let notMarked = 0;

  for (const student of students) {
    if (student.archived) continue;
    if (holidays.length > 0 && getHolidayForBatchDate(holidays, todayIso, student.batchId)) {
      continue;
    }
    const rec = byBatch.get(student.batchId);
    const status = rec?.entries[student.id];
    if (status === 'present') present += 1;
    else if (status === 'absent') absent += 1;
    else notMarked += 1;
  }

  return { present, absent, notMarked };
}

/** Groups active students marked absent today by their batch, sorted naturally by batch then name. */
export function getAbsentTodayGrouped(
  batches: Batch[],
  students: Student[],
  records: AttendanceRecord[],
  todayIso: string,
  holidays: Holiday[] = [],
): AbsentBatchGroup[] {
  const byBatch = new Map<string, AttendanceRecord>();
  for (const r of records) {
    if (r.date === todayIso) byBatch.set(r.batchId, r);
  }

  const sortedBatches = [...batches].sort(compareClasses);

  const groups: AbsentBatchGroup[] = [];
  for (const batch of sortedBatches) {
    if (holidays.length > 0 && getHolidayForBatchDate(holidays, todayIso, batch.id)) continue;
    const rec = byBatch.get(batch.id);
    if (!rec) continue;
    const absentStudents = students
      .filter((s) => !s.archived && s.batchId === batch.id && rec.entries[s.id] === 'absent')
      .sort((a, b) => compareStudentNames(a.name, b.name));
    if (absentStudents.length > 0) {
      groups.push({ batch, students: absentStudents });
    }
  }
  return groups;
}

/**
 * Finds active students absent 2+ marked class days in a row within monthPrefix (YYYY-MM).
 * Non-class days and holiday days do not break or add to streaks.
 */
export function getConsecutiveAbsences(
  batches: Batch[],
  students: Student[],
  records: AttendanceRecord[],
  monthPrefix: string,
  holidays: Holiday[] = [],
): ConsecutiveAbsenceItem[] {
  const batchMap = new Map(batches.map((b) => [b.id, b.name]));
  const recordsByBatch = new Map<string, AttendanceRecord[]>();

  for (const r of records) {
    if (!r.date.startsWith(monthPrefix)) continue;
    if (holidays.length > 0 && getHolidayForBatchDate(holidays, r.date, r.batchId)) continue;
    const list = recordsByBatch.get(r.batchId) ?? [];
    list.push(r);
    recordsByBatch.set(r.batchId, list);
  }

  for (const list of recordsByBatch.values()) {
    list.sort((a, b) => b.date.localeCompare(a.date));
  }

  const items: ConsecutiveAbsenceItem[] = [];
  for (const student of students) {
    if (student.archived) continue;
    const batchRecords = recordsByBatch.get(student.batchId);
    if (!batchRecords || batchRecords.length === 0) continue;

    let streak = 0;
    for (const rec of batchRecords) {
      const status = rec.entries[student.id];
      if (!status) continue; // unmarked day does not count
      if (status === 'absent') streak += 1;
      else break;
    }

    if (streak >= 2) {
      items.push({
        student,
        batchName: batchMap.get(student.batchId) ?? '',
        streakDays: streak,
      });
    }
  }

  const batchObjMap = new Map(batches.map((b) => [b.id, b]));
  return items.sort((a, b) => {
    if (b.streakDays !== a.streakDays) return b.streakDays - a.streakDays;
    const classDiff = compareClasses(
      batchObjMap.get(a.student.batchId) ?? { name: a.batchName },
      batchObjMap.get(b.student.batchId) ?? { name: b.batchName },
    );
    if (classDiff !== 0) return classDiff;
    return compareStudentNames(a.student.name, b.student.name);
  });
}

/** Computes overall attendance % and daily attendance bars for the given 1-based month. */
export function getMonthAtAGlance(
  students: Student[],
  records: AttendanceRecord[],
  year: number,
  month: number,
  holidays: Holiday[] = [],
): MonthAtAGlance {
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;
  const allowedIds = new Set(students.filter((s) => !s.archived).map((s) => s.id));
  const dailyMap = new Map<string, { present: number; total: number }>();

  let totalPresent = 0;
  let totalMarked = 0;

  for (const rec of records) {
    if (!rec.date.startsWith(monthPrefix)) continue;
    if (holidays.length > 0 && getHolidayForBatchDate(holidays, rec.date, rec.batchId)) continue;
    let dayPresent = 0;
    let dayTotal = 0;
    for (const [sid, status] of Object.entries(rec.entries)) {
      if (!allowedIds.has(sid)) continue;
      if (status === 'present') {
        dayPresent += 1;
        dayTotal += 1;
      } else if (status === 'absent') {
        dayTotal += 1;
      }
    }
    if (dayTotal === 0) continue;

    totalPresent += dayPresent;
    totalMarked += dayTotal;

    const prev = dailyMap.get(rec.date) ?? { present: 0, total: 0 };
    dailyMap.set(rec.date, {
      present: prev.present + dayPresent,
      total: prev.total + dayTotal,
    });
  }

  const dailyBars: DailyAttendanceBar[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, counts]) => ({
      date,
      dayLabel: String(Number(date.slice(8, 10))),
      percentage: roundToOneDecimal((counts.present / counts.total) * 100),
      present: counts.present,
      total: counts.total,
    }));

  return {
    overallPercentage: totalMarked === 0 ? null : roundToOneDecimal((totalPresent / totalMarked) * 100),
    dailyBars,
  };
}

export function getLastBackupIso(): string | null {
  try {
    return window.localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function recordLastBackupIso(iso: string = new Date().toISOString()): void {
  try {
    window.localStorage.setItem(LAST_BACKUP_KEY, iso);
  } catch {
    // Ignore storage quota errors for metadata
  }
}

export function getDaysSinceBackup(
  lastBackupIso: string | null,
  now: Date = new Date(),
): { daysAgo: number | null; isOverdue: boolean; label: string } {
  if (!lastBackupIso) {
    return { daysAgo: null, isOverdue: true, label: 'Last backup: Never' };
  }
  const parsed = new Date(lastBackupIso);
  if (Number.isNaN(parsed.getTime())) {
    return { daysAgo: null, isOverdue: true, label: 'Last backup: Never' };
  }
  const diffMs = Math.max(0, now.getTime() - parsed.getTime());
  const daysAgo = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const label =
    daysAgo === 0
      ? 'Last backup: Today'
      : `Last backup: ${daysAgo} ${daysAgo === 1 ? 'day' : 'days'} ago`;
  return {
    daysAgo,
    isOverdue: daysAgo > 30,
    label,
  };
}
