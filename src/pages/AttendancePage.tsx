import {
  AlertTriangle,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Save,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { DatePickerField } from '../components/DatePickerField';
import { ALL_STUDENTS_BATCH_ID, type DraftStatus } from '../hooks/useAttendanceMarking';
import type { AttendanceRecord, Batch, Student } from '../types/attendance';
import { getWeekdayForIsoDate, shiftIsoDate } from '../utils/dateUtils';

interface AttendancePageProps {
  batches: Batch[];
  selectedDate: string;
  onChangeDate: (date: string) => void;
  effectiveBatchId: string;
  onChangeBatch: (batchId: string) => void;
  showAllBatches: boolean;
  onToggleShowAllBatches: (showAll: boolean) => void;
  scheduledBatches: Batch[];
  otherBatches: Batch[];
  availableBatches: Batch[];
  batchStudents: Student[];
  existingRecord: AttendanceRecord | undefined;
  isAlreadyMarked?: boolean;
  draftEntries: Record<string, DraftStatus>;
  summary: { present: number; absent: number; total: number };
  isDirty: boolean;
  isFutureDate: boolean;
  savedNotice: string | null;
  saving?: boolean;
  saveError?: string | null;
  onToggleStudent: (studentId: string) => void;
  onMarkAllPresent: () => void;
  onMarkAllAbsent: () => void;
  onSave: () => Promise<boolean> | boolean | void;
  onGoToStudents: () => void;
  onGoToBatches: () => void;
}

export function AttendancePage({
  batches,
  selectedDate,
  onChangeDate,
  effectiveBatchId,
  onChangeBatch,
  showAllBatches,
  onToggleShowAllBatches,
  scheduledBatches,
  otherBatches,
  availableBatches,
  batchStudents,
  existingRecord,
  isAlreadyMarked = Boolean(existingRecord),
  draftEntries,
  summary,
  isDirty,
  isFutureDate,
  savedNotice,
  saving = false,
  saveError = null,
  onToggleStudent,
  onMarkAllPresent,
  onMarkAllAbsent,
  onSave,
  onGoToStudents,
  onGoToBatches,
}: AttendancePageProps) {
  // Warn before closing/refreshing the browser tab if there are unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const weekday = getWeekdayForIsoDate(selectedDate);
  const isAllStudentsMode = effectiveBatchId === ALL_STUDENTS_BATCH_ID;
  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b.name])), [batches]);

  if (batches.length === 0) {
    return (
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">No batches yet</h2>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Create a batch and add students before taking attendance.
        </p>
        <button
          type="button"
          onClick={onGoToBatches}
          className="mt-4 inline-flex h-11 items-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Create a batch
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-4 pb-24">
      {/* Top Controls: Date + Weekday Batch Selector */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onChangeDate(shiftIsoDate(selectedDate, -1))}
            aria-label="Previous day"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="flex-1">
            <DatePickerField
              id="attendance-date"
              label="Attendance date"
              value={selectedDate}
              onChange={onChangeDate}
              alignCenter
            />
          </div>

          <button
            type="button"
            onClick={() => onChangeDate(shiftIsoDate(selectedDate, 1))}
            aria-label="Next day"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="attendance-batch"
              className="text-xs font-medium text-[var(--text-secondary)]"
            >
              Batch ({weekday})
              {isAlreadyMarked && (
                <span className="ml-2 inline-flex items-center rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Already marked
                </span>
              )}
            </label>

            {otherBatches.length > 0 && scheduledBatches.length > 0 && (
              <button
                type="button"
                onClick={() => onToggleShowAllBatches(!showAllBatches)}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400"
              >
                {showAllBatches ? `Scheduled only (${scheduledBatches.length})` : 'All batches'}
              </button>
            )}
          </div>

          <select
            id="attendance-batch"
            value={effectiveBatchId}
            onChange={(e) => onChangeBatch(e.target.value)}
            className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm font-medium text-[var(--text-primary)]"
          >
            <option value={ALL_STUDENTS_BATCH_ID}>All students</option>
            {availableBatches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.timing})
              </option>
            ))}
          </select>
        </div>
      </section>

      {isFutureDate && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Cannot save attendance for a future date. Pick today or an earlier date.</span>
        </div>
      )}

      {batchStudents.length === 0 ? (
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center">
          <Users className="mx-auto h-7 w-7 text-[var(--text-secondary)]" />
          <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
            No students in this batch
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Add students to this batch before marking attendance.
          </p>
          <button
            type="button"
            onClick={onGoToStudents}
            className="mt-4 inline-flex h-11 items-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Go to Students
          </button>
        </section>
      ) : (
        <>
          {/* Quick Bulk Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onMarkAllPresent}
              className="tap-toggle inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-emerald-700 hover:bg-[var(--bg-subtle)] dark:text-emerald-400"
            >
              <CheckCheck className="h-4 w-4" />
              <span>Mark all present</span>
            </button>

            <button
              type="button"
              onClick={onMarkAllAbsent}
              className="tap-toggle inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-red-700 hover:bg-[var(--bg-subtle)] dark:text-red-400"
            >
              <XCircle className="h-4 w-4" />
              <span>Mark all absent</span>
            </button>
          </div>

          {/* Live Summary Bar */}
          <div
            aria-live="polite"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-center text-xs font-semibold text-[var(--text-primary)] tabular-nums"
          >
            Present {summary.present} / Absent {summary.absent} / Total {summary.total}
          </div>

          {/* One-Tap Student List */}
          <div className="space-y-2">
            {batchStudents.map((student) => {
              const status = draftEntries[student.id] ?? 'present';
              const isPresent = status === 'present';
              const isAbsent = status === 'absent';
              const isUnmarked = status === 'unmarked';

              const rowStyle = isPresent
                ? 'border-emerald-300 bg-emerald-50/90 dark:border-emerald-800/80 dark:bg-emerald-950/35'
                : isAbsent
                  ? 'border-red-400 bg-red-50/95 dark:border-red-800/80 dark:bg-red-950/45'
                  : 'border-amber-400 bg-amber-50/90 dark:border-amber-800/80 dark:bg-amber-950/35';

              const pillStyle = isPresent
                ? 'bg-emerald-700 text-white dark:bg-emerald-600'
                : isAbsent
                  ? 'bg-red-700 text-white dark:bg-red-600'
                  : 'bg-amber-600 text-white dark:bg-amber-500';

              return (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => onToggleStudent(student.id)}
                  aria-pressed={isPresent}
                  className={`tap-toggle flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left ${rowStyle}`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium text-[var(--text-primary)]">
                      {student.name}
                    </p>
                    {isAllStudentsMode && (
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {batchMap.get(student.batchId) ?? ''}
                      </p>
                    )}
                    {isUnmarked && (
                      <p className="mt-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                        Added after attendance was saved · tap to mark
                      </p>
                    )}
                  </div>

                  <span
                    className={`inline-flex h-11 min-w-[104px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold ${pillStyle}`}
                  >
                    {isPresent && (
                      <>
                        <Check className="h-4 w-4" strokeWidth={2.5} />
                        <span>P · Present</span>
                      </>
                    )}
                    {isAbsent && (
                      <>
                        <X className="h-4 w-4" strokeWidth={2.5} />
                        <span>A · Absent</span>
                      </>
                    )}
                    {isUnmarked && <span>Unmarked</span>}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sticky Save Bar above BottomNav */}
          <div className="fixed inset-x-0 bottom-[calc(59px+env(safe-area-inset-bottom))] z-20 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 px-4 py-2.5 backdrop-blur-sm">
            <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
              <div className="min-w-0 text-xs font-semibold tabular-nums">
                {saveError ? (
                  <span className="inline-flex items-center rounded-lg bg-red-100 px-2.5 py-1 text-red-800 dark:bg-red-950/70 dark:text-red-300">
                    {saveError}
                  </span>
                ) : savedNotice ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    <span>{savedNotice}</span>
                  </span>
                ) : isDirty ? (
                  <span className="inline-flex items-center rounded-lg bg-amber-100 px-2.5 py-1 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
                    Unsaved changes
                  </span>
                ) : (
                  <span className="text-[var(--text-secondary)]">
                    Present {summary.present} / Absent {summary.absent} / Total {summary.total}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onSave}
                disabled={isFutureDate || saving}
                className="tap-toggle inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? 'Saving…' : isAlreadyMarked ? 'Update' : 'Save'}</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
