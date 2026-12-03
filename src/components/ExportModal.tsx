import { Download, FileSpreadsheet, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AttendanceRecord, Batch, Student } from '../types/attendance';
import { getCurrentMonthValue, getMonthDateRange } from '../utils/dateUtils';
import { buildExportFilename, buildRegisterPages } from '../utils/registerBuilder';
import { buildRegisterCsv } from '../utils/registerCsv';
import { buildRegisterExcelBlob, triggerBlobDownload } from '../utils/registerExcel';
import { DatePickerField } from './DatePickerField';
import { MonthPickerField } from './MonthPickerField';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  batches: Batch[];
  students: Student[];
  records: AttendanceRecord[];
}

export function ExportModal({
  isOpen,
  onClose,
  batches,
  students,
  records,
}: ExportModalProps) {
  const [batchId, setBatchId] = useState<string>('all');
  const [monthShortcut, setMonthShortcut] = useState<string>(() => getCurrentMonthValue());
  const [startDate, setStartDate] = useState<string>(
    () => getMonthDateRange(getCurrentMonthValue()).startDate,
  );
  const [endDate, setEndDate] = useState<string>(
    () => getMonthDateRange(getCurrentMonthValue()).endDate,
  );
  const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [downloading, setDownloading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const selectedBatches = useMemo(
    () => (batchId === 'all' ? batches : batches.filter((b) => b.id === batchId)),
    [batches, batchId],
  );

  const pages = useMemo(
    () =>
      buildRegisterPages({
        batches: selectedBatches,
        students,
        records,
        startDate,
        endDate,
      }),
    [selectedBatches, students, records, startDate, endDate],
  );

  const batchLabel =
    batchId === 'all' ? 'All_Batches' : (selectedBatches[0]?.name ?? 'Batch');
  const filename = buildExportFilename(batchLabel, startDate, endDate, format);

  if (!isOpen) return null;

  const handleMonthShortcut = (val: string) => {
    setMonthShortcut(val);
    setStatusMessage(null);
    const bounds = getMonthDateRange(val);
    setStartDate(bounds.startDate);
    setEndDate(bounds.endDate);
  };

  const handleDownload = async () => {
    if (pages.length === 0) return;
    setDownloading(true);
    setStatusMessage(null);
    try {
      if (format === 'xlsx') {
        const blob = await buildRegisterExcelBlob(pages, batchId === 'all');
        triggerBlobDownload(filename, blob);
      } else {
        const csv = buildRegisterCsv(pages);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        triggerBlobDownload(filename, blob);
      }
      setStatusMessage({ type: 'ok', text: `Downloaded ${filename}` });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to generate export file.',
      });
    } finally {
      setDownloading(false);
    }
  };

  const previewPage = pages[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-blue-700 dark:text-blue-400" />
            <h2 id="export-modal-title" className="text-base font-semibold text-[var(--text-primary)]">
              Export Register
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3.5">
          {/* Format first on mobile so choice is immediate */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Format
            </span>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                onClick={() => {
                  setFormat('xlsx');
                  setStatusMessage(null);
                }}
                className={`h-11 rounded-lg text-sm font-semibold ${
                  format === 'xlsx'
                    ? 'bg-blue-700 text-white dark:bg-blue-600'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormat('csv');
                  setStatusMessage(null);
                }}
                className={`h-11 rounded-lg text-sm font-semibold ${
                  format === 'csv'
                    ? 'bg-blue-700 text-white dark:bg-blue-600'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                CSV (.csv)
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="export-batch" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Batch / Class
            </label>
            <select
              id="export-batch"
              value={batchId}
              onChange={(e) => {
                setBatchId(e.target.value);
                setStatusMessage(null);
              }}
              className="h-12 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm font-medium text-[var(--text-primary)]"
            >
              <option value="all">All batches</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="export-month-shortcut" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Quick month
            </label>
            <MonthPickerField
              id="export-month-shortcut"
              label="Quick month"
              value={monthShortcut}
              onChange={handleMonthShortcut}
            />
          </div>

          {/* Stacked date inputs on mobile so native pickers never clip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="export-start" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Start date
              </label>
              <DatePickerField
                id="export-start"
                label="Start date"
                value={startDate}
                onChange={(val) => {
                  setStartDate(val);
                  setStatusMessage(null);
                }}
                heightClass="h-12"
              />
            </div>
            <div>
              <label htmlFor="export-end" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                End date
              </label>
              <DatePickerField
                id="export-end"
                label="End date"
                value={endDate}
                onChange={(val) => {
                  setEndDate(val);
                  setStatusMessage(null);
                }}
                heightClass="h-12"
              />
            </div>
          </div>

          {/* Compact Mobile Preview */}
          <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3">
            <div className="flex flex-col gap-0.5 text-xs text-[var(--text-secondary)]">
              <span>
                <strong className="text-[var(--text-primary)]">{pages.length}</strong>{' '}
                {format === 'xlsx' ? 'sheet(s)' : 'month block(s)'} ready
              </span>
              <span className="truncate font-mono text-[11px]">{filename}</span>
            </div>

            {previewPage ? (
              <div className="overflow-x-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-[11px]">
                <div className="mb-1 flex items-center justify-between gap-2 font-semibold text-[var(--text-primary)]">
                  <span className="truncate">{previewPage.batchName}</span>
                  <span className="shrink-0">{previewPage.monthLabel}</span>
                </div>
                <table className="w-max min-w-full border-collapse tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)]">
                      <th className="px-1.5 py-1 text-left">Name</th>
                      {previewPage.days.slice(0, 8).map((d) => (
                        <th
                          key={d.day}
                          className={`px-1 py-1 text-center ${
                            d.isGrey ? 'bg-zinc-200 dark:bg-zinc-700' : ''
                          }`}
                        >
                          {d.day}
                        </th>
                      ))}
                      {previewPage.days.length > 8 && <th className="px-1 py-1">…</th>}
                      <th className="px-1.5 py-1 text-right">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewPage.rows.slice(0, 3).map((r) => (
                      <tr key={r.studentId} className="border-t border-[var(--border-hairline)]">
                        <td className="max-w-[100px] truncate px-1.5 py-1 font-medium">
                          {r.studentName}
                        </td>
                        {r.dayCells.slice(0, 8).map((c, idx) => (
                          <td
                            key={idx}
                            className={`px-1 py-1 text-center ${
                              previewPage.days[idx]?.isGrey
                                ? 'bg-zinc-200 dark:bg-zinc-700'
                                : c === 'P'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : c === 'A'
                                    ? 'text-red-600 dark:text-red-400'
                                    : ''
                            }`}
                          >
                            {c}
                          </td>
                        ))}
                        {previewPage.days.length > 8 && <td className="px-1 py-1">…</td>}
                        <td className="px-1.5 py-1 text-right font-semibold">{r.percentageLabel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                Select a valid date range and at least one batch to preview.
              </p>
            )}
          </div>

          {statusMessage && (
            <p
              className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                statusMessage.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-300'
              }`}
            >
              {statusMessage.text}
            </p>
          )}

          <button
            type="button"
            disabled={pages.length === 0 || downloading}
            onClick={handleDownload}
            className="tap-toggle inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Download className="h-4 w-4" />
            <span>{downloading ? 'Generating…' : `Download ${format.toUpperCase()}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
