import {
  CheckCircle2,
  Pencil,
  Phone,
  Search,
  StickyNote,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { MAX_REMARKS_LENGTH } from '../storage/db';
import type {
  AttendanceRecord,
  Batch,
  Holiday,
  MonthlyFeeDoc,
  Student,
  StudentFeeEntry,
} from '../types/attendance';
import { getStudentStats } from '../utils/attendanceStats';
import { getCurrentMonthValue, getTodayIsoDate } from '../utils/dateUtils';
import { searchStudentsClient, splitHighlightSegments } from '../utils/globalSearch';
import { ModalPortal } from './ModalPortal';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  batches: Batch[];
  students: Student[];
  records: AttendanceRecord[];
  holidays: Holiday[];
  currentMonthFees?: MonthlyFeeDoc;
  onEditStudent: (studentId: string) => void;
  onSaveRemark: (studentId: string, remarks: string) => Promise<void>;
  onMarkFeePaid: (month: string, studentId: string, entry: StudentFeeEntry) => Promise<void>;
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const segments = splitHighlightSegments(text, query);
  return (
    <>
      {segments.map((seg, i) =>
        seg.match ? (
          <mark
            key={i}
            className="rounded bg-blue-500/20 px-0.5 text-[var(--text-primary)] dark:bg-blue-400/25"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  );
}

export function GlobalSearchModal({
  isOpen,
  onClose,
  batches,
  students,
  records,
  holidays,
  currentMonthFees,
  onEditStudent,
  onSaveRemark,
  onMarkFeePaid,
}: GlobalSearchModalProps) {
  const [inputValue, setInputValue] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [editingRemark, setEditingRemark] = useState(false);
  const [remarkDraft, setRemarkDraft] = useState('');
  const [savingAction, setSavingAction] = useState(false);

  const currentMonth = getCurrentMonthValue();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(inputValue);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [inputValue]);

  const handleClose = () => {
    setInputValue('');
    setDebouncedQuery('');
    setSelectedStudentId(null);
    setEditingRemark(false);
    onClose();
  };

  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b.name])), [batches]);

  const results = useMemo(
    () =>
      searchStudentsClient(students, batchMap, debouncedQuery, {
        includeArchived,
        limit: 20,
      }),
    [students, batchMap, debouncedQuery, includeArchived],
  );

  const selectedStudent = useMemo(
    () => (selectedStudentId ? students.find((s) => s.id === selectedStudentId) ?? null : null),
    [students, selectedStudentId],
  );

  const selectedStats = useMemo(
    () =>
      selectedStudent
        ? getStudentStats(selectedStudent.id, records, undefined, holidays, selectedStudent)
        : null,
    [selectedStudent, records, holidays],
  );

  if (!isOpen) return null;

  const currentFeeEntry = selectedStudent
    ? currentMonthFees?.students[selectedStudent.id]
    : undefined;
  const isFeePaidThisMonth = currentFeeEntry?.status === 'paid';

  const handleSaveRemark = async () => {
    if (!selectedStudent) return;
    setSavingAction(true);
    try {
      await onSaveRemark(selectedStudent.id, remarkDraft);
      setEditingRemark(false);
    } finally {
      setSavingAction(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!selectedStudent || isFeePaidThisMonth) return;
    setSavingAction(true);
    try {
      await onMarkFeePaid(currentMonth, selectedStudent.id, {
        status: 'paid',
        amount: currentFeeEntry?.amount ?? selectedStudent.monthlyFee ?? 0,
        paidOn: getTodayIsoDate(),
      });
    } finally {
      setSavingAction(false);
    }
  };

  return (
    <ModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global student search"
        className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/50 sm:items-start sm:p-4 sm:pt-12"
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        <div className="glass-strong flex h-full w-full flex-col overflow-hidden sm:h-auto sm:max-h-[82dvh] sm:max-w-lg sm:rounded-2xl">
          {/* Search Input Header */}
          <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
            <Search className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
            <input
              type="search"
              autoFocus
              aria-label="Search students by name, class, or phone"
              placeholder="Search name, class, or phone…"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="h-9 flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close search"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Options Bar */}
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-2 text-xs">
            <span className="text-[var(--text-secondary)] tabular-nums">
              {results.length} {results.length === 1 ? 'result' : 'results'}
              {results.length === 20 ? ' (max 20)' : ''}
            </span>
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="h-4 w-4 rounded accent-blue-600"
              />
              <span>Show archived</span>
            </label>
          </div>

          {/* Results List (plain surfaces, no backdrop blur) */}
          <div className="themed-scroll flex-1 overflow-y-auto p-3">
            {results.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
                No matching students found.
              </p>
            ) : (
              <div className="surface-row divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border">
                {results.map(({ student, batchName }) => (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(student.id);
                      setEditingRemark(false);
                      setRemarkDraft(student.remarks ?? '');
                    }}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--bg-subtle)]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        <HighlightedText text={student.name} query={debouncedQuery} />
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)] tabular-nums">
                        <HighlightedText text={batchName} query={debouncedQuery} />
                        {student.phone ? (
                          <>
                            {' · '}
                            <HighlightedText text={student.phone} query={debouncedQuery} />
                          </>
                        ) : null}
                      </p>
                    </div>
                    {student.archived && (
                      <span className="shrink-0 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        Archived
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Action Sheet for Selected Student */}
          {selectedStudent && selectedStats && (
            <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {selectedStudent.name}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                    {batchMap.get(selectedStudent.batchId) ?? 'Unassigned'} · Attendance:{' '}
                    <span className="font-semibold text-[var(--text-primary)]">
                      {selectedStats.percentage === null ? 'N/A' : `${selectedStats.percentage}%`}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStudentId(null)}
                  aria-label="Close student actions"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {editingRemark ? (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span>Remark</span>
                    <span className="tabular-nums">
                      {remarkDraft.length}/{MAX_REMARKS_LENGTH}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={MAX_REMARKS_LENGTH}
                      value={remarkDraft}
                      onChange={(e) => setRemarkDraft(e.target.value)}
                      placeholder="Short note…"
                      className="h-10 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-xs text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={() => void handleSaveRemark()}
                      className="h-10 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedStudent.parentPhone && (
                    <a
                      href={`tel:${selectedStudent.parentPhone}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Call parent</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onEditStudent(selectedStudent.id);
                      handleClose();
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Edit student</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRemarkDraft(selectedStudent.remarks ?? '');
                      setEditingRemark(true);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    <StickyNote className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    <span>{selectedStudent.remarks ? 'Edit remark' : 'Add remark'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={savingAction || isFeePaidThisMonth}
                    onClick={() => void handleMarkPaid()}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white ${
                      isFeePaidThisMonth
                        ? 'bg-emerald-600/80'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{isFeePaidThisMonth ? 'Fee paid' : 'Mark fee paid'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
