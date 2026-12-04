import {
  AlertTriangle,
  CalendarOff,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Save,
  StickyNote,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DatePickerField } from '../components/DatePickerField';
import { ModalPortal } from '../components/ModalPortal';
import { ALL_STUDENTS_BATCH_ID, type DraftStatus } from '../hooks/useAttendanceMarking';
import { MAX_REMARKS_LENGTH } from '../storage/db';
import type { AttendanceRecord, Batch, Holiday, Student } from '../types/attendance';
import { getWeekdayForIsoDate, shiftIsoDate } from '../utils/dateUtils';

interface AttendancePageProps {
  batches: Batch[];
  records: AttendanceRecord[];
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
  activeHoliday: Holiday | undefined;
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
  onSave: () => Promise<unknown> | void;
  onMarkHoliday: (input: { date: string; scope: string; reason: string }) => Promise<void>;
  onRemoveHoliday: (holidayId: string) => Promise<void>;
  onSaveRemark: (studentId: string, remarks: string) => Promise<void>;
  onGoToStudents: () => void;
  onGoToBatches: () => void;
}

export function AttendancePage({
  batches,
  records,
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
  activeHoliday,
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
  onMarkHoliday,
  onRemoveHoliday,
  onSaveRemark,
  onGoToStudents,
  onGoToBatches,
}: AttendancePageProps) {
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [holidayScope, setHolidayScope] = useState<'all' | 'batch'>('all');
  const [holidayReason, setHolidayReason] = useState('');
  const [confirmOverwriteHoliday, setConfirmOverwriteHoliday] = useState(false);
  const [holidayBusy, setHolidayBusy] = useState(false);

  const [remarkStudent, setRemarkStudent] = useState<Student | null>(null);
  const [remarkDraft, setRemarkDraft] = useState('');
  const [remarkSaving, setRemarkSaving] = useState(false);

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

  const openHolidayModal = () => {
    setHolidayScope(isAllStudentsMode ? 'all' : 'batch');
    setHolidayReason('');
    setConfirmOverwriteHoliday(false);
    setHolidayModalOpen(true);
  };

  const targetScope = holidayScope === 'all' || isAllStudentsMode ? 'all' : effectiveBatchId;
  const hasExistingAttendanceForScope = useMemo(() => {
    if (targetScope === 'all') {
      return records.some((r) => r.date === selectedDate);
    }
    return records.some((r) => r.date === selectedDate && r.batchId === targetScope);
  }, [records, selectedDate, targetScope]);

  const submitHoliday = async () => {
    if (hasExistingAttendanceForScope && !confirmOverwriteHoliday) {
      setConfirmOverwriteHoliday(true);
      return;
    }
    setHolidayBusy(true);
    try {
      await onMarkHoliday({
        date: selectedDate,
        scope: targetScope,
        reason: holidayReason,
      });
      setHolidayModalOpen(false);
    } finally {
      setHolidayBusy(false);
    }
  };

  const submitRemark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remarkStudent) return;
    setRemarkSaving(true);
    try {
      await onSaveRemark(remarkStudent.id, remarkDraft);
      setRemarkStudent(null);
    } finally {
      setRemarkSaving(false);
    }
  };

  if (batches.length === 0) {
    return (
      <section className="glass rounded-2xl p-6 text-center">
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
    <div className="space-y-4 pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-6">
      {/* Top Controls: Date + Weekday Batch Selector + Mark as no class */}
      <section className="glass space-y-3 rounded-2xl p-4">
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
              {!activeHoliday && isAlreadyMarked && (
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

        {!activeHoliday && (
          <button
            type="button"
            onClick={openHolidayModal}
            className="tap-toggle inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/80 px-3 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90"
          >
            <CalendarOff className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <span>Mark as no class</span>
          </button>
        )}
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

      {activeHoliday ? (
        <section className="glass rounded-2xl p-6 text-center">
          <CalendarOff className="mx-auto h-7 w-7 text-[var(--text-secondary)]" />
          <p className="mt-2 text-base font-semibold text-[var(--text-primary)]">
            {activeHoliday.reason ? `No class: ${activeHoliday.reason}` : 'No class'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {activeHoliday.scope === 'all' ? 'All classes' : batchMap.get(activeHoliday.scope) ?? ''} ·{' '}
            {selectedDate}
          </p>
          <button
            type="button"
            disabled={holidayBusy}
            onClick={async () => {
              setHolidayBusy(true);
              try {
                await onRemoveHoliday(activeHoliday.id);
              } finally {
                setHolidayBusy(false);
              }
            }}
            className="tap-toggle mt-4 inline-flex h-11 items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 text-sm font-semibold text-[var(--text-primary)]"
          >
            {holidayBusy ? 'Removing…' : 'Remove holiday'}
          </button>
        </section>
      ) : batchStudents.length === 0 ? (
        <section className="glass rounded-2xl p-6 text-center">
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
              className="glass tap-toggle inline-flex h-11 items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
            >
              <CheckCheck className="h-4 w-4" />
              <span>Mark all present</span>
            </button>

            <button
              type="button"
              onClick={onMarkAllAbsent}
              className="glass tap-toggle inline-flex h-11 items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-semibold text-red-700 dark:text-red-400"
            >
              <XCircle className="h-4 w-4" />
              <span>Mark all absent</span>
            </button>
          </div>

          {/* Live Summary Bar (mobile only; desktop shows summary once in the sticky save bar) */}
          <div
            aria-live="polite"
            className="glass rounded-2xl px-4 py-2.5 text-center text-xs font-semibold text-[var(--text-primary)] tabular-nums lg:hidden"
          >
            Present {summary.present} / Absent {summary.absent} / Total {summary.total}
          </div>

          {/* One-Tap Student List (plain semi-opaque rows for smooth scrolling) */}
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
                <div
                  key={student.id}
                  className={`flex min-h-[64px] items-center gap-2 rounded-2xl border px-3 py-2.5 ${rowStyle}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setRemarkStudent(student);
                      setRemarkDraft(student.remarks ?? '');
                    }}
                    aria-label={`Edit note for ${student.name}`}
                    title={student.remarks || 'Add note'}
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 ${
                      student.remarks
                        ? 'text-blue-700 dark:text-blue-400'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <StickyNote className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleStudent(student.id)}
                    aria-pressed={isPresent}
                    className="tap-toggle flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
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
                </div>
              );
            })}
          </div>

          {/* Sticky Save Bar (fixed above BottomNav on phone; column-aligned sticky on desktop) */}
          <div className="glass-bar fixed inset-x-0 bottom-[calc(59px+env(safe-area-inset-bottom))] z-20 border-x-0 border-b-0 px-4 py-2.5 lg:sticky lg:inset-x-auto lg:bottom-4 lg:z-30 lg:mt-4 lg:rounded-2xl lg:border lg:px-4 lg:py-3">
            <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
                <span className="hidden text-[var(--text-primary)] lg:inline">
                  Present {summary.present} / Absent {summary.absent} / Total {summary.total}
                </span>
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
                  <span className="text-[var(--text-secondary)] lg:hidden">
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

      {/* Mark as No Class / Holiday Modal */}
      {holidayModalOpen && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="holiday-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 pb-[max(72px,env(safe-area-inset-bottom))] sm:p-4"
          >
            <div className="glass-strong w-full max-w-sm rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 id="holiday-modal-title" className="text-base font-semibold text-[var(--text-primary)]">
                  Mark as no class
                </h3>
                <button
                  type="button"
                  onClick={() => setHolidayModalOpen(false)}
                  aria-label="Close holiday modal"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3">
                <p className="text-xs text-[var(--text-secondary)] tabular-nums">Date: {selectedDate}</p>

                {!isAllStudentsMode && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setHolidayScope('batch');
                        setConfirmOverwriteHoliday(false);
                      }}
                      className={`h-10 rounded-xl border text-xs font-semibold ${
                        holidayScope === 'batch'
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                      }`}
                    >
                      This class only
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHolidayScope('all');
                        setConfirmOverwriteHoliday(false);
                      }}
                      className={`h-10 rounded-xl border text-xs font-semibold ${
                        holidayScope === 'all'
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                      }`}
                    >
                      All classes
                    </button>
                  </div>
                )}

                <div>
                  <label htmlFor="holiday-reason" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Reason (optional)
                  </label>
                  <input
                    id="holiday-reason"
                    type="text"
                    placeholder="e.g., Pongal, Teacher unwell"
                    value={holidayReason}
                    onChange={(e) => setHolidayReason(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </div>

                {confirmOverwriteHoliday && (
                  <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
                    Attendance is already saved for this date. Marking it as a holiday will ignore
                    those marks in reports and registers. Confirm?
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setHolidayModalOpen(false)}
                    className="h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--text-primary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={holidayBusy}
                    onClick={() => void submitHoliday()}
                    className="h-11 rounded-xl bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                  >
                    {holidayBusy
                      ? 'Saving…'
                      : confirmOverwriteHoliday
                        ? 'Confirm holiday'
                        : 'Save holiday'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Student Remark Modal */}
      {remarkStudent && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="remark-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 pb-[max(72px,env(safe-area-inset-bottom))] sm:p-4"
          >
            <form onSubmit={submitRemark} className="glass-strong w-full max-w-sm rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 id="remark-modal-title" className="text-base font-semibold text-[var(--text-primary)]">
                  Note · {remarkStudent.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setRemarkStudent(null)}
                  aria-label="Close note modal"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <textarea
                rows={3}
                maxLength={MAX_REMARKS_LENGTH}
                placeholder="Short note (max 80 characters)..."
                value={remarkDraft}
                onChange={(e) => setRemarkDraft(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-sm text-[var(--text-primary)]"
              />
              <p className="mt-1 text-right text-[11px] text-[var(--text-secondary)] tabular-nums">
                {remarkDraft.length}/{MAX_REMARKS_LENGTH}
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRemarkStudent(null)}
                  className="h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={remarkSaving}
                  className="h-11 rounded-xl bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                >
                  {remarkSaving ? 'Saving…' : 'Save note'}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
