import { ArrowLeft, CheckCircle2, Clock, Download } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { DatePickerField } from '../components/DatePickerField';
import { MonthPickerField } from '../components/MonthPickerField';
import type {
  AttendanceRecord,
  Batch,
  FeeStatus,
  MonthlyFeeDoc,
  Student,
  StudentFeeEntry,
} from '../types/attendance';
import { getCurrentMonthValue, getTodayIsoDate } from '../utils/dateUtils';
import { type FeeRow, getFeeTotals, resolveMonthFeeRows } from '../utils/feeUtils';

const FeesExportModal = lazy(() =>
  import('../components/FeesExportModal').then((m) => ({ default: m.FeesExportModal })),
);

interface FeesPageProps {
  batches: Batch[];
  students: Student[];
  records: AttendanceRecord[];
  feeDocsByMonth: Record<string, MonthlyFeeDoc>;
  onLoadMonthFees: (month: string) => Promise<void>;
  onEnsureMonthsLoaded: (months: string[]) => Promise<Record<string, MonthlyFeeDoc>>;
  onSaveFeeEntry: (month: string, studentId: string, entry: StudentFeeEntry) => Promise<void>;
  onBack: () => void;
}

type FeeFilter = 'all' | 'unpaid' | 'paid';

export function FeesPage({
  batches,
  students,
  records,
  feeDocsByMonth,
  onLoadMonthFees,
  onEnsureMonthsLoaded,
  onSaveFeeEntry,
  onBack,
}: FeesPageProps) {
  const [month, setMonth] = useState<string>(() => getCurrentMonthValue());
  const [filter, setFilter] = useState<FeeFilter>('all');
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [amountDrafts, setAmountDrafts] = useState<Record<string, string>>({});
  const [isExportOpen, setIsExportOpen] = useState(false);

  const loadedDoc = feeDocsByMonth[month];
  const loadingMonth = !loadedDoc;

  useEffect(() => {
    if (loadedDoc) return;
    void onLoadMonthFees(month);
  }, [month, loadedDoc, onLoadMonthFees]);

  const rows = useMemo(
    () => resolveMonthFeeRows(batches, students, loadedDoc, month),
    [batches, students, loadedDoc, month],
  );

  const totals = useMemo(() => getFeeTotals(rows), [rows]);

  const filteredRows = useMemo(() => {
    if (filter === 'all') return rows;
    return rows.filter((r) => r.status === filter);
  }, [rows, filter]);

  const groupedRows = useMemo(() => {
    const groups = new Map<string, { batchName: string; rows: FeeRow[] }>();
    for (const batch of batches) {
      groups.set(batch.id, { batchName: batch.name, rows: [] });
    }
    for (const row of filteredRows) {
      const existing = groups.get(row.student.batchId);
      if (existing) {
        existing.rows.push(row);
      } else {
        groups.set(row.student.batchId, { batchName: row.batchName, rows: [row] });
      }
    }
    return Array.from(groups.values()).filter((g) => g.rows.length > 0);
  }, [batches, filteredRows]);

  const commitEntry = async (
    row: FeeRow,
    nextStatus: FeeStatus,
    nextAmount: number,
    nextPaidOn?: string,
  ) => {
    setSavingStudentId(row.student.id);
    try {
      const entry: StudentFeeEntry =
        nextStatus === 'paid'
          ? { status: 'paid', amount: nextAmount, paidOn: nextPaidOn || getTodayIsoDate() }
          : { status: 'unpaid', amount: nextAmount };
      await onSaveFeeEntry(month, row.student.id, entry);
    } finally {
      setSavingStudentId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Fees</h2>
        </div>

        <button
          type="button"
          onClick={() => setIsExportOpen(true)}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)]"
        >
          <Download className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
          <span>Export fees</span>
        </button>
      </div>

      {/* Month Picker & Filter */}
      <div className="glass space-y-3 rounded-2xl p-4">
        <MonthPickerField label="Month" value={month} onChange={setMonth} />

        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
          {(['all', 'unpaid', 'paid'] as const).map((tab) => {
            const active = filter === tab;
            const label =
              tab === 'all'
                ? `All (${rows.length})`
                : tab === 'unpaid'
                  ? `Unpaid (${totals.unpaidCount})`
                  : `Paid (${totals.paidCount})`;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Totals */}
      <section aria-label="Fee summary" className="grid grid-cols-3 gap-2">
        <div className="glass rounded-2xl p-3">
          <p className="text-[11px] font-medium text-[var(--text-secondary)]">Collected</p>
          <p className="mt-1 text-base font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            ₹{totals.collected}
          </p>
        </div>
        <div className="glass rounded-2xl p-3">
          <p className="text-[11px] font-medium text-[var(--text-secondary)]">Pending</p>
          <p className="mt-1 text-base font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
            ₹{totals.pending}
          </p>
        </div>
        <div className="glass rounded-2xl p-3">
          <p className="text-[11px] font-medium text-[var(--text-secondary)]">Unpaid</p>
          <p className="mt-1 text-base font-semibold text-red-600 dark:text-red-400 tabular-nums">
            {totals.unpaidCount}
          </p>
        </div>
      </section>

      {/* Student Fee List Grouped by Class */}
      {loadingMonth ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-secondary)]">
          Loading fees for {month}…
        </div>
      ) : groupedRows.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-secondary)]">
          No students match this filter for {month}.
        </div>
      ) : (
        <div className="space-y-3">
          {groupedRows.map((group) => (
            <section key={group.batchName} className="space-y-1.5">
              <h3 className="px-1 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                {group.batchName}
              </h3>
              <div className="surface-row divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border">
                {group.rows.map((row) => {
                  const sid = row.student.id;
                  const isPaid = row.status === 'paid';
                  const isSaving = savingStudentId === sid;
                  const draftVal = amountDrafts[sid] ?? String(row.amount);

                  return (
                    <div key={sid} className="space-y-2.5 px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {row.student.name}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                            {isPaid && row.paidOn ? `Paid on ${row.paidOn}` : 'Unpaid'}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => {
                            const parsed = Number(draftVal);
                            const amt =
                              Number.isFinite(parsed) && parsed >= 0 ? parsed : row.amount;
                            void commitEntry(
                              row,
                              isPaid ? 'unpaid' : 'paid',
                              amt,
                              row.paidOn ?? getTodayIsoDate(),
                            );
                          }}
                          className={`tap-toggle inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white disabled:opacity-50 ${
                            isPaid
                              ? 'bg-emerald-600 hover:bg-emerald-700'
                              : 'bg-amber-600 hover:bg-amber-700'
                          }`}
                        >
                          {isPaid ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Paid</span>
                            </>
                          ) : (
                            <>
                              <Clock className="h-3.5 w-3.5" />
                              <span>Unpaid</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label
                            htmlFor={`fee-amt-${sid}`}
                            className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
                          >
                            Amount (₹)
                          </label>
                          <input
                            id={`fee-amt-${sid}`}
                            type="number"
                            min={0}
                            step="1"
                            value={draftVal}
                            onChange={(e) =>
                              setAmountDrafts((prev) => ({ ...prev, [sid]: e.target.value }))
                            }
                            onBlur={() => {
                              const parsed = Number(draftVal);
                              if (!Number.isFinite(parsed) || parsed < 0) {
                                setAmountDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[sid];
                                  return next;
                                });
                                return;
                              }
                              if (parsed !== row.amount) {
                                void commitEntry(row, row.status, parsed, row.paidOn);
                              }
                            }}
                            className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] tabular-nums"
                          />
                        </div>

                        {isPaid && (
                          <div>
                            <DatePickerField
                              label="Paid on"
                              value={row.paidOn ?? getTodayIsoDate()}
                              onChange={(nextDate) =>
                                void commitEntry(row, 'paid', row.amount, nextDate)
                              }
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {isExportOpen && (
        <Suspense fallback={null}>
          <FeesExportModal
            isOpen={isExportOpen}
            onClose={() => setIsExportOpen(false)}
            batches={batches}
            students={students}
            records={records}
            feeDocsByMonth={feeDocsByMonth}
            onEnsureMonthsLoaded={onEnsureMonthsLoaded}
          />
        </Suspense>
      )}
    </div>
  );
}
