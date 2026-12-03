import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ModalPortal } from '../components/ModalPortal';
import type { Batch, Student } from '../types/attendance';
import { type StudentFormErrors, validateStudentForm } from '../utils/validation';

interface StudentsPageProps {
  batches: Batch[];
  students: Student[];
  onAddStudent: (input: {
    name: string;
    phone: string;
    parentPhone: string;
    batchId: string;
  }) => void;
  onUpdateStudent: (
    id: string,
    input: {
      name: string;
      phone: string;
      parentPhone: string;
      batchId: string;
    },
  ) => void;
  onDeleteStudent: (id: string) => void;
  onSwitchToBatches: () => void;
}

export function StudentsPage({
  batches,
  students,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onSwitchToBatches,
}: StudentsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [batchFilter, setBatchFilter] = useState('all');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [batchId, setBatchId] = useState(batches[0]?.id ?? '');
  const [errors, setErrors] = useState<StudentFormErrors>({});

  const [confirmDeleteStudent, setConfirmDeleteStudent] = useState<Student | null>(null);

  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b.name])), [batches]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => (batchFilter === 'all' ? true : s.batchId === batchFilter))
      .filter((s) => (!q ? true : s.name.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [students, batchFilter, searchQuery]);

  const openNewForm = () => {
    setEditingId(null);
    setName('');
    setPhone('');
    setParentPhone('');
    setBatchId(batchFilter !== 'all' ? batchFilter : batches[0]?.id ?? '');
    setErrors({});
    setShowForm(true);
  };

  const openEditForm = (student: Student) => {
    setEditingId(student.id);
    setName(student.name);
    setPhone(student.phone);
    setParentPhone(student.parentPhone);
    setBatchId(student.batchId);
    setErrors({});
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateStudentForm({ name, phone, parentPhone, batchId });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload = { name, phone, parentPhone, batchId };
    if (editingId) {
      onUpdateStudent(editingId, payload);
    } else {
      onAddStudent(payload);
    }
    setShowForm(false);
    setErrors({});
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation between Students and Batches */}
      <div className="grid grid-cols-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
        <button
          type="button"
          aria-current="page"
          className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)]"
        >
          Students ({students.length})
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
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">Students</h2>
        {batches.length === 0 ? (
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
        )}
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
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-3.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
        >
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
            {students.length === 0 ? 'No students added yet' : 'No matching students'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {batches.length === 0
              ? 'Create a batch first, then add your students.'
              : students.length === 0
                ? 'Tap "Add student" above to enroll your first student.'
                : 'Try clearing your search or switching the batch filter.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          {filteredStudents.map((student) => (
            <div
              key={student.id}
              className="flex items-center justify-between gap-3 px-4 py-3.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {student.name}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)] tabular-nums">
                  {batchMap.get(student.batchId) ?? 'Unknown batch'}
                  {student.phone ? ` · ${student.phone}` : ''}
                </p>
                {student.parentPhone && (
                  <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                    Parent: {student.parentPhone}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1">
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
                  onClick={() => setConfirmDeleteStudent(student)}
                  aria-label={`Delete ${student.name}`}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confirm Delete Student Dialog */}
      {confirmDeleteStudent && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 pb-[max(72px,env(safe-area-inset-bottom))]"
          >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <h3 id="confirm-delete-title" className="text-base font-semibold text-[var(--text-primary)]">
              Delete student?
            </h3>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Are you sure you want to remove{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {confirmDeleteStudent.name}
              </span>
              ? This cannot be undone.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteStudent(null)}
                className="h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteStudent(confirmDeleteStudent.id);
                  setConfirmDeleteStudent(null);
                }}
                className="h-11 rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}
