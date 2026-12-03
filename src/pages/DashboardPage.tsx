import { AlertTriangle, ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import type { AttendanceRecord, Batch, Student } from '../types/attendance';
import { getLowAttendanceStudents } from '../utils/attendanceStats';
import { getTodayIsoDate } from '../utils/dateUtils';

interface DashboardPageProps {
  batches: Batch[];
  students: Student[];
  records: AttendanceRecord[];
  threshold: number;
  onTakeAttendance: (batchId: string) => void;
  onGoToBatches: () => void;
  onGoToRecords: () => void;
}

export function DashboardPage({
  batches,
  students,
  records,
  threshold,
  onTakeAttendance,
  onGoToBatches,
  onGoToRecords,
}: DashboardPageProps) {
  const today = getTodayIsoDate();
  const todayRecords = records.filter((r) => r.date === today);
  const markedBatchIds = new Set(todayRecords.map((r) => r.batchId));
  const topLowAttendance = getLowAttendanceStudents(students, records, threshold).slice(0, 3);
  const batchMap = new Map(batches.map((b) => [b.id, b.name]));

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Dashboard</h2>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">{today}</span>
        </div>

        {batches.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">No batches set up yet</p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Create your first tuition batch to add students and take daily attendance.
            </p>
            <button
              type="button"
              onClick={onGoToBatches}
              className="tap-toggle mt-4 inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Create first batch
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {batches.map((batch) => {
              const isMarked = markedBatchIds.has(batch.id);
              const studentCount = students.filter((s) => s.batchId === batch.id).length;

              return (
                <div
                  key={batch.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {batch.name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-secondary)] tabular-nums">
                      <span>{batch.timing}</span>
                      <span>· {studentCount} students</span>
                      {isMarked ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Marked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                          <Clock className="h-3.5 w-3.5" />
                          Not marked yet
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onTakeAttendance(batch.id)}
                    className={`tap-toggle inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold ${
                      isMarked
                        ? 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    <span>{isMarked ? 'Edit' : 'Take attendance'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Low attendance top 3 */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Low attendance (&lt; {threshold}%)
            </h2>
          </div>
          {topLowAttendance.length > 0 && (
            <button
              type="button"
              onClick={onGoToRecords}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400"
            >
              View all
            </button>
          )}
        </div>

        {topLowAttendance.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-sm text-[var(--text-secondary)]">
            No students below {threshold}% attendance.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {topLowAttendance.map(({ student, stats }) => (
              <div key={student.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {student.name}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                    {batchMap.get(student.batchId) ?? ''} · {stats.absentCount} absent
                  </p>
                </div>
                <span className="rounded-lg bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800 tabular-nums dark:bg-red-950/60 dark:text-red-300">
                  {stats.percentage}%
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
