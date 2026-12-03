import { AlertCircle, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { Batch, Student, Weekday } from '../types/attendance';
import { type BatchFormErrors, validateBatchForm } from '../utils/validation';

const ALL_DAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface BatchesPageProps {
  batches: Batch[];
  students: Student[];
  onAddBatch: (input: { name: string; timing: string; days: Weekday[] }) => Promise<void> | void;
  onUpdateBatch: (
    id: string,
    input: { name: string; timing: string; days: Weekday[] },
  ) => Promise<void> | void;
  onDeleteBatch: (id: string) => Promise<void> | void;
  onSwitchToStudents: () => void;
}

export function BatchesPage({
  batches,
  students,
  onAddBatch,
  onUpdateBatch,
  onDeleteBatch,
  onSwitchToStudents,
}: BatchesPageProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [timing, setTiming] = useState('');
  const [days, setDays] = useState<Weekday[]>(['Mon', 'Wed', 'Fri']);
  const [errors, setErrors] = useState<BatchFormErrors>({});
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openNewForm = () => {
    setEditingId(null);
    setName('');
    setTiming('');
    setDays(['Mon', 'Wed', 'Fri']);
    setErrors({});
    setDeleteError(null);
    setShowForm(true);
  };

  const openEditForm = (batch: Batch) => {
    setEditingId(batch.id);
    setName(batch.name);
    setTiming(batch.timing);
    setDays(batch.days);
    setErrors({});
    setDeleteError(null);
    setShowForm(true);
  };

  const toggleDay = (day: Weekday) => {
    setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateBatchForm({ name, timing, days });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    if (editingId) {
      await onUpdateBatch(editingId, { name, timing, days });
    } else {
      await onAddBatch({ name, timing, days });
    }
    setShowForm(false);
    setErrors({});
  };

  const handleDelete = async (batchId: string) => {
    setDeleteError(null);
    try {
      await onDeleteBatch(batchId);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete batch.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation between Students and Batches */}
      <div className="grid grid-cols-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
        <button
          type="button"
          onClick={onSwitchToStudents}
          className="h-10 rounded-lg text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Students ({students.length})
        </button>
        <button
          type="button"
          aria-current="page"
          className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)]"
        >
          Batches ({batches.length})
        </button>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">Batches</h2>
        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add batch</span>
        </button>
      </div>

      {deleteError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">{deleteError}</div>
          <button
            type="button"
            onClick={() => setDeleteError(null)}
            aria-label="Dismiss error"
            className="text-red-700 dark:text-red-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-3.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {editingId ? 'Edit batch' : 'New batch'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Close batch form"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div>
            <label htmlFor="batch-name" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Batch name *
            </label>
            <input
              id="batch-name"
              type="text"
              placeholder="e.g., Class 10 Maths"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)]"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="batch-timing" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Timing *
            </label>
            <input
              id="batch-timing"
              type="text"
              placeholder="e.g., 6:00 PM – 7:00 PM"
              value={timing}
              onChange={(e) => setTiming(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)]"
            />
            {errors.timing && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.timing}</p>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Days of the week *
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ALL_DAYS.map((day) => {
                const selected = days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    aria-pressed={selected}
                    className={`h-10 min-w-[46px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            {errors.days && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.days}</p>}
          </div>

          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {editingId ? 'Save changes' : 'Create batch'}
          </button>
        </form>
      )}

      {batches.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-secondary)]">
          No batches yet. Tap &ldquo;Add batch&rdquo; to create your first tuition batch.
        </div>
      ) : (
        <div className="space-y-2.5">
          {batches.map((batch) => {
            const count = students.filter((s) => s.batchId === batch.id).length;
            return (
              <div
                key={batch.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {batch.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)] tabular-nums">
                    {batch.timing} · {batch.days.join(', ')} · {count} student{count === 1 ? '' : 's'}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditForm(batch)}
                    aria-label={`Edit ${batch.name}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(batch.id)}
                    aria-label={`Delete ${batch.name}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
