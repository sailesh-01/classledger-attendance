import { Download, FileSpreadsheet, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getCombineExport, setCombineExport } from '../storage/db';
import type { AttendanceRecord, Batch, Student } from '../types/attendance';
import { getCurrentMonthValue, getMonthDateRange } from '../utils/dateUtils';
import {
  buildCombinedRegisterPages,
  buildExportFilename,
  buildRegisterPages,
} from '../utils/registerBuilder';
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
  const [combineAll, setCombineAll] = useState<boolean>(() => getCombineExport());
  const [useCustomRange, setUseCustomRange] = useState(false);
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

  const isCombinedMode = batchId === 'all' && combineAll;

  const pages = useMemo(() => {
    const opts = {
      batches: selectedBatches,
      students,
      records,
      startDate,
      endDate,
    };
    return isCombinedMode ? buildCombinedRegisterPages(opts) : buildRegisterPages(opts);
  }, [selectedBatches, students, records, startDate, endDate, isCombinedMode]);

  const batchLabel =
    batchId === 'all' ? 'All_Batches' : (selectedBatches[0]?.name ?? 'Batch');
  const filename = buildExportFilename(batchLabel, startDate, endDate, format);

  if (!isOpen) return null;

  const handleToggleCombine = (next: boolean) => {
    setCombineAll(next);
    setCombineExport(next);
    setStatusMessage(null);
  };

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 pb-[max(72px,env(safe-area-inset-bottom))] sm:p-4"
    >
      <div className="flex max-h-[82dvh] w-full max-w-lg flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl">
        {/* Pinned Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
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

        {/* Scrollable Options & Preview */}
        <div className="themed-scroll flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
          {/* Format Toggle */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
            <button
              type="button"
              onClick={() => {
                setFormat('xlsx');
                setStatusMessage(null);
              }}
              className={`h-10 rounded-lg text-sm font-semibold ${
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
              className={`h-10 rounded-lg text-sm font-semibold ${
                format === 'csv'
                  ? 'bg-blue-700 text-white dark:bg-blue-600'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              CSV (.csv)
            </button>
          </div>

          {/* Class Selector + Combine Toggle */}
          <div className="space-y-2">
            <label htmlFor="export-batch" className="block text-xs font-medium text-[var(--text-secondary)]">
              Batch / Class
            </label>
            <select
              id="export-batch"
              value={batchId}
              onChange={(e) => {
                setBatchId(e.target.value);
                setStatusMessage(null);
              }}
              className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm font-medium text-[var(--text-primary)]"
            >
              <option value="all">All batches</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            {batchId === 'all' && (
              <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-3.5 py-2">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Combine all classes in one sheet
                </span>
                <input
                  type="checkbox"
                  checked={combineAll}
                  onChange={(e) => handleToggleCombine(e.target.checked)}
                  className="h-5 w-5 accent-blue-700"
                />
              </label>
            )}
          </div>

          {/* Date Range: Month Picker by default, expandable to Custom Range */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {useCustomRange ? 'Date range' : 'Month'}
              </span>
              <button
                type="button"
                onClick={() => setUseCustomRange((v) => !v)}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400"
              >
                {useCustomRange ? 'Use month picker' : 'Custom date range'}
              </button>
            </div>

            {!useCustomRange ? (
              <MonthPickerField
                id="export-month-shortcut"
                label="Month"
                value={monthShortcut}
                onChange={handleMonthShortcut}
                heightClass="h-11"
              />
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="export-start" className="mb-1 block text-[11px] text-[var(--text-secondary)]">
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
                    heightClass="h-11"
                  />
                </div>
                <div>
                  <label htmlFor="export-end" className="mb-1 block text-[11px] text-[var(--text-secondary)]">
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
                    heightClass="h-11"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Compact Mobile Preview */}
          <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3">
            <div className="flex flex-col gap-0.5 text-xs text-[var(--text-secondary)]">
              <span>
                <strong className="text-[var(--text-primary)]">{pages.length}</strong>{' '}
                {isCombinedMode
                  ? `${format === 'xlsx' ? 'sheet(s)' : 'block(s)'} (1 sheet per month)`
                  : `${format === 'xlsx' ? 'sheet(s)' : 'month block(s)'} ready`}
              </span>
              <span className="truncate font-mono text-[11px]">{filename}</span>
            </div>

            {previewPage ? (
              <div className="themed-scroll overflow-x-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-[11px]">
                <div className="mb-1 flex items-center justify-between gap-2 font-semibold text-[var(--text-primary)]">
                  <span className="truncate">
                    {previewPage.isCombined ? 'All Classes' : previewPage.batchName}
                  </span>
                  <span className="shrink-0">{previewPage.monthLabel}</span>
                </div>
                <table className="w-max min-w-full border-collapse tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)]">
                      <th className="px-1.5 py-1 text-left">Name</th>
                      {previewPage.isCombined && <th className="px-1.5 py-1 text-left">Class</th>}
                      {previewPage.days.slice(0, 8).map((d) => (
                        <th
                          key={d.day}
                          className={`px-1 py-1 text-center ${
                            !previewPage.isCombined && d.isGrey
                              ? 'bg-zinc-200 dark:bg-zinc-700'
                              : ''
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
                    {previewPage.rows.slice(0, 2).map((r) => (
                      <tr key={r.studentId} className="border-t border-[var(--border-hairline)]">
                        <td className="max-w-[96px] truncate px-1.5 py-1 font-medium">
                          {r.studentName}
                        </td>
                        {previewPage.isCombined && (
                          <td className="max-w-[76px] truncate px-1.5 py-1 text-[var(--text-secondary)]">
                            {r.className}
                          </td>
                        )}
                        {r.dayCells.slice(0, 8).map((c, idx) => {
                          const isGrey = r.rowGreyFlags
                            ? r.rowGreyFlags[idx]
                            : previewPage.days[idx]?.isGrey;
                          return (
                            <td
                              key={idx}
                              className={`px-1 py-1 text-center ${
                                isGrey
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
                          );
                        })}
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
        </div>

        {/* Pinned Download Footer */}
        <div className="shrink-0 space-y-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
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
