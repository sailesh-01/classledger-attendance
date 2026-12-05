import {
  Archive,
  ArchiveRestore,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DatePickerField } from '../components/DatePickerField';
import { ModalPortal } from '../components/ModalPortal';
import { MAX_REMARKS_LENGTH } from '../storage/db';
import type { Batch, Student } from '../types/attendance';
import { compareStudents } from '../utils/classOrder';
import { getTodayIsoDate } from '../utils/dateUtils';
import { type StudentFormErrors, validateStudentForm } from '../utils/validation';

interface StudentsPageProps {
  batches: Batch[];
  students: Student[];
  onAddStudent: (input: {
    name: string;
    phone: string;
    parentPhone: string;
    batchId: string;
    monthlyFee?: number;
    remarks?: string;
  }) => Promise<void> | void;
  onUpdateStudent: (
    id: string,
    input: {
      name: string;
      phone: string;
      parentPhone: string;
      batchId: string;
      monthlyFee?: number;
      remarks?: string;
    },
  ) => Promise<void> | void;
  onArchiveStudent: (id: string, archivedAt: string) => Promise<void>;
  onRestoreStudent: (id: string) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void> | void;
  onSwitchToBatches: () => void;
  onOpenFees: () => void;
  initialEditStudentId?: string | null;
  onClearInitialEdit?: () => void;
}

export function StudentsPage({
  batches,
  students,
  onAddStudent,
  onUpdateStudent,
  onArchiveStudent,
  onRestoreStudent,
  onDeleteStudent,
  onSwitchToBatches,
  onOpenFees,
  initialEditStudentId,
  onClearInitialEdit,
}: StudentsPageProps) {
  const initialTarget = initialEditStudentId
    ? students.find((s) => s.id === initialEditStudentId)
    : undefined;

  const [searchQuery, setSearchQuery] = useState('');
  const [batchFilter, setBatchFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(() => Boolean(initialTarget?.archived));

  const [showForm, setShowForm] = useState(() => Boolean(initialTarget));
  const [editingId, setEditingId] = useState<string | null>(() => initialTarget?.id ?? null);
  const [name, setName] = useState(() => initialTarget?.name ?? '');
  const [phone, setPhone] = useState(() => initialTarget?.phone ?? '');
  const [parentPhone, setParentPhone] = useState(() => initialTarget?.parentPhone ?? '');
  const [batchId, setBatchId] = useState(() => initialTarget?.batchId ?? batches[0]?.id ?? '');
  const [monthlyFee, setMonthlyFee] = useState(() =>
    initialTarget?.monthlyFee !== undefined ? String(initialTarget.monthlyFee) : '',
  );
  const [remarks, setRemarks] = useState(() => initialTarget?.remarks ?? '');
  const [errors, setErrors] = useState<StudentFormErrors>({});

  const [archiveTarget, setArchiveTarget] = useState<Student | null>(null);
  const [archiveDate, setArchiveDate] = useState<string>(() => getTodayIsoDate());
  const [confirmPermanentDelete, setConfirmPermanentDelete] = useState<Student | null>(null);

  const batchObjMap = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);
  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b.name])), [batches]);
  const activeCount = useMemo(() => students.filter((s) => !s.archived).length, [students]);
  const archivedCount = students.length - activeCount;

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => (showArchived ? Boolean(s.archived) : !s.archived))
      .filter((s) => (batchFilter === 'all' ? true : s.batchId === batchFilter))
      .filter((s) => (!q ? true : s.name.toLowerCase().includes(q)))
      .sort((a, b) => compareStudents(a, b, batchObjMap));
  }, [students, showArchived, batchFilter, searchQuery, batchObjMap]);

  const openNewForm = () => {
    setEditingId(null);
    setName('');
    setPhone('');
    setParentPhone('');
    setBatchId(batchFilter !== 'all' ? batchFilter : batches[0]?.id ?? '');
    setMonthlyFee('');
    setRemarks('');
    setErrors({});
    setShowForm(true);
  };

  const openEditForm = (student: Student) => {
    setEditingId(student.id);
    setName(student.name);
    setPhone(student.phone);
    setParentPhone(student.parentPhone);
    setBatchId(student.batchId);
    setMonthlyFee(student.monthlyFee !== undefined ? String(student.monthlyFee) : '');
    setRemarks(student.remarks ?? '');
    setErrors({});
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateStudentForm({ name, phone, parentPhone, batchId });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const parsedFee = monthlyFee.trim() === '' ? undefined : Number(monthlyFee);
    const cleanFee =
      parsedFee !== undefined && Number.isFinite(parsedFee) && parsedFee >= 0
        ? parsedFee
        : undefined;

    const payload = {
      name,
      phone,
      parentPhone,
      batchId,
      monthlyFee: cleanFee,
      remarks: remarks.trim().slice(0, MAX_REMARKS_LENGTH),
    };
    if (editingId) {
      await onUpdateStudent(editingId, payload);
    } else {
      await onAddStudent(payload);
    }
    setShowForm(false);
    setErrors({});
    onClearInitialEdit?.();
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation between Students and Batches */}
      <div className="glass grid grid-cols-2 rounded-2xl p-1">
        <button
          type="button"
          aria-current="page"
          className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)]"
        >
          Students ({activeCount})
        </button>
        <button
          type="button"
          onClick={onSwitchToBatches}
          className="h-10 rounded-lg text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Batches ({batches.length})
        </button>
      </div>

      {/* Header & Add Action */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            {showArchived ? 'Archived' : 'Students'}
          </h2>
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`h-8 rounded-lg px-2.5 text-xs font-semibold ${
              showArchived
                ? 'bg-blue-700 text-white dark:bg-blue-600'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            Archived ({archivedCount})
          </button>
          <button
            type="button"
            onClick={onOpenFees}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
          >
            <Receipt className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
            <span>Fees</span>
          </button>
        </div>

        {!showArchived &&
          (batches.length === 0 ? (
            <button
              type="button"
              onClick={onSwitchToBatches}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Create batch first</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openNewForm}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Add student</span>
            </button>
          ))}
      </div>

      {/* Search & Batch Filter */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input
            type="search"
            aria-label="Search students by name"
            placeholder="Search by name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
          />
        </div>

        <select
          aria-label="Filter by batch"
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
        >
          <option value="all">All batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Add/Edit Student Form */}
      {showForm && (
        <form onSubmit={handleSubmit} noValidate className="glass space-y-3.5 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {editingId ? 'Edit student' : 'New student'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Close student form"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div>
            <label htmlFor="student-name" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Full name *
            </label>
            <input
              id="student-name"
              type="text"
              placeholder="e.g., Aarav Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)]"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="student-batch" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Batch *
            </label>
            <select
              id="student-batch"
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="">Select a batch</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            {errors.batchId && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.batchId}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="student-phone" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Student phone (optional)
              </label>
              <input
                id="student-phone"
                type="tel"
                placeholder="e.g., 9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)] tabular-nums"
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.phone}</p>
              )}
            </div>

            <div>
              <label htmlFor="parent-phone" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Parent&apos;s phone (optional)
              </label>
              <input
                id="parent-phone"
                type="tel"
                placeholder="e.g., 9876543211"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)] tabular-nums"
              />
              {errors.parentPhone && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.parentPhone}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="student-monthly-fee" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Monthly fee (optional)
            </label>
            <input
              id="student-monthly-fee"
              type="number"
              min={0}
              step="1"
              placeholder="e.g., 1500"
              value={monthlyFee}
              onChange={(e) => setMonthlyFee(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)] tabular-nums"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="student-remarks" className="text-xs font-medium text-[var(--text-secondary)]">
                Remarks (optional)
              </label>
              <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                {remarks.length}/{MAX_REMARKS_LENGTH}
              </span>
            </div>
            <input
              id="student-remarks"
              type="text"
              maxLength={MAX_REMARKS_LENGTH}
              placeholder="Short note for register..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>

          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {editingId ? 'Save changes' : 'Add student'}
          </button>
        </form>
      )}

      {/* Student List */}
      {filteredStudents.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            {showArchived
              ? 'No archived students'
              : activeCount === 0
                ? 'No students added yet'
                : 'No matching students'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {showArchived
              ? 'Archived students will appear here.'
              : batches.length === 0
                ? 'Create a batch first, then add your students.'
                : activeCount === 0
                  ? 'Tap "Add student" above to enroll your first student.'
                  : 'Try clearing your search or switching the batch filter.'}
          </p>
        </div>
      ) : (
        <div className="surface-row divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border">
          {filteredStudents.map((student) => (
            <div key={student.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {student.name}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)] tabular-nums">
                  {batchMap.get(student.batchId) ?? 'Unknown batch'}
                  {student.phone ? ` · ${student.phone}` : ''}
                  {student.monthlyFee !== undefined && student.monthlyFee > 0
                    ? ` · Fee: ₹${student.monthlyFee}`
                    : ''}
                </p>
                {student.parentPhone && (
                  <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                    Parent: {student.parentPhone}
                  </p>
                )}
                {student.archived && student.archivedAt && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 tabular-nums">
                    Archived on {student.archivedAt}
                  </p>
                )}
                {student.remarks && (
                  <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                    Note: {student.remarks}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1">
                {!student.archived ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditForm(student)}
                      aria-label={`Edit ${student.name}`}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setArchiveDate(getTodayIsoDate());
                        setArchiveTarget(student);
                      }}
                      aria-label={`Archive ${student.name}`}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void onRestoreStudent(student.id)}
                      aria-label={`Restore ${student.name}`}
                      title="Restore student"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                    >
                      <ArchiveRestore className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPermanentDelete(student)}
                      aria-label={`Delete ${student.name} permanently`}
                      title="Delete permanently"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Archive Student Modal */}
      {archiveTarget && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="archive-student-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 pb-[max(72px,env(safe-area-inset-bottom))]"
          >
            <div className="glass-strong w-full max-w-sm rounded-2xl p-5">
              <h3 id="archive-student-title" className="text-base font-semibold text-[var(--text-primary)]">
                Archive student?
              </h3>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">
                  {archiveTarget.name}
                </span>{' '}
                will be hidden from active lists, while keeping past attendance up to the archive
                date.
              </p>

              <div className="mt-3">
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Archive date
                </label>
                <DatePickerField value={archiveDate} onChange={setArchiveDate} />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setArchiveTarget(null)}
                  className="h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const target = archiveTarget;
                    const date = archiveDate;
                    setArchiveTarget(null);
                    await onArchiveStudent(target.id, date);
                  }}
                  className="h-11 rounded-xl bg-amber-600 text-sm font-semibold text-white hover:bg-amber-700"
                >
                  Archive
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Permanent Delete Student Dialog (only for archived students) */}
      {confirmPermanentDelete && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 pb-[max(72px,env(safe-area-inset-bottom))]"
          >
            <div className="glass-strong w-full max-w-sm rounded-2xl p-5">
              <h3 id="confirm-delete-title" className="text-base font-semibold text-[var(--text-primary)]">
                Delete permanently?
              </h3>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Permanently delete{' '}
                <span className="font-semibold text-[var(--text-primary)]">
                  {confirmPermanentDelete.name}
                </span>
                ? This cannot be undone and cannot be recovered with Undo.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmPermanentDelete(null)}
                  className="h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const id = confirmPermanentDelete.id;
                    setConfirmPermanentDelete(null);
                    await onDeleteStudent(id);
                  }}
                  className="h-11 rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-700"
                >
                  Delete forever
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
