import type { Holiday, Student } from '../types/attendance';

/**
 * True if a student is active on isoDate (YYYY-MM-DD):
 * - Non-archived students are always active.
 * - Archived students stay included on dates up to and including their archivedAt date.
 */
export function isStudentActiveOnDate(student: Student, isoDate: string): boolean {
  if (!student.archived) return true;
  if (!student.archivedAt) return false;
  return isoDate <= student.archivedAt;
}

/**
 * True if a student should appear in a report/register covering [startDate, endDate].
 */
export function isStudentActiveInRange(
  student: Student,
  startDate?: string,
  _endDate?: string,
): boolean {
  if (!student.archived) return true;
  if (!student.archivedAt) return false;
  if (!startDate) return true;
  return startDate <= student.archivedAt;
}

/**
 * Returns the matching Holiday for (date, batchId), preferring batch-specific over 'all'.
 */
export function getHolidayForBatchDate(
  holidays: Holiday[],
  date: string,
  batchId: string,
): Holiday | undefined {
  let globalMatch: Holiday | undefined;
  for (const h of holidays) {
    if (h.date !== date) continue;
    if (h.scope === batchId) return h;
    if (h.scope === 'all') globalMatch = h;
  }
  return globalMatch;
}
