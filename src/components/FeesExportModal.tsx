import { Download, FileSpreadsheet, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AttendanceRecord, Batch, MonthlyFeeDoc, Student } from '../types/attendance';
import { getCurrentMonthValue, getTodayIsoDate } from '../utils/dateUtils';
import {
  buildFeeExportFilename,
  buildFeeRegisterPages,
  enumerateFeeMonths,
} from '../utils/feeRegister';
import { buildFeeRegisterCsvBlob, buildFeeRegisterExcelBlob } from '../utils/feeRegisterExcel';
import { triggerBlobDownload } from '../utils/registerExcel';
import { ModalPortal } from './ModalPortal';
import { MonthPickerField } from './MonthPickerField';

interface FeesExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  batches: Batch[];
  students: Student[];
  records: AttendanceRecord[];
  feeDocsByMonth: Record<string, MonthlyFeeDoc>;
  onEnsureMonthsLoaded: (months: string[]) => Promise<Record<string, MonthlyFeeDoc>>;
}

export function FeesExportModal({
  isOpen,
  onClose,
  batches,
  students,
  records,
  feeDocsByMonth,
  onEnsureMonthsLoaded,
}: FeesExportModalProps) {
  const currentMonth = getCurrentMonthValue();
  const currentYear = Number(currentMonth.slice(0, 4));
  const yearOptions = [
    currentYear - 3,
    currentYear - 2,
    currentYear - 1,
    currentYear,
    currentYear + 1,
  ];

  const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [startMonth, setStartMonth] = useState<string>(`${currentYear}-01`);
  const [endMonth, setEndMonth] = useState<string>(`${currentYear}-12`);
  const [batchId, setBatchId] = useState<string>('all');
  const [downloading, setDownloading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const months = useMemo(() => enumerateFeeMonths(startMonth, endMonth), [startMonth, endMonth]);
  const years = useMemo(
    () => Array.from(new Set(months.map((m) => Number(m.slice(0, 4))))).sort((a, b) => a - b),
    [months],
  );

  const classLabel =
    batchId === 'all' ? 'All Classes' : (batches.find((b) => b.id === batchId)?.name ?? 'Class');
  const filename = buildFeeExportFilename(classLabel, startMonth, endMonth, format);

  if (!isOpen) return null;

  const handleYearChange = (year: number) => {
    setSelectedYear(year);
    setStartMonth(`${year}-01`);
    setEndMonth(`${year}-12`);
    setStatusMessage(null);
  };

  const handleDownload = async () => {
    if (months.length === 0) {
      setStatusMessage({ type: 'err', text: 'Start month must be before or equal to end month.' });
      return;
    }

    setDownloading(true);
    setStatusMessage(null);
    try {
      const mergedDocs = await onEnsureMonthsLoaded(months);
      const pages = buildFeeRegisterPages({
        batches,
        students,
        records,
        feeDocsByMonth: { ...feeDocsByMonth, ...mergedDocs },
        startMonth,
        endMonth,
        currentMonth,
        batchId,
        printedOn: getTodayIsoDate(),
      });

      const blob =
        format === 'xlsx'
          ? await buildFeeRegisterExcelBlob(pages)
          : buildFeeRegisterCsvBlob(pages);

      triggerBlobDownload(filename, blob);
      setStatusMessage({ type: 'ok', text: `Downloaded ${filename}` });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to export fee register.',
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <ModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fees-export-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 pb-[max(72px,env(safe-area-inset-bottom))] sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="glass-strong themed-scroll max-h-[85dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-blue-700 dark:text-blue-400" />
              <h2 id="fees-export-title" className="text-base font-semibold text-[var(--text-primary)]">
                Export Fee Register
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close fee export dialog"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Format Toggle */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[var(--text-secondary)]">Format</span>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                onClick={() => {
                  setFormat('xlsx');
                  setStatusMessage(null);
                }}
                className={`h-9 rounded-lg text-xs font-semibold ${
                  format === 'xlsx'
                    ? 'bg-blue-700 text-white dark:bg-blue-600'
                    : 'text-[var(--text-secondary)]'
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
                className={`h-9 rounded-lg text-xs font-semibold ${
                  format === 'csv'
                    ? 'bg-blue-700 text-white dark:bg-blue-600'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                CSV (.csv)
              </button>
            </div>
          </div>

          {/* Year Picker */}
          <div>
            <label
              htmlFor="fees-export-year"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Quick year
            </label>
            <select
              id="fees-export-year"
              value={selectedYear}
              onChange={(e) => handleYearChange(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)] tabular-nums"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* Month Range */}
          <div className="grid grid-cols-2 gap-2.5">
            <MonthPickerField
              label="Start month"
              value={startMonth}
              onChange={(val) => {
                setStartMonth(val);
                setStatusMessage(null);
              }}
            />
            <MonthPickerField
              label="End month"
              value={endMonth}
              onChange={(val) => {
                setEndMonth(val);
                setStatusMessage(null);
              }}
            />
          </div>

          {/* Class Filter */}
          <div>
            <label
              htmlFor="fees-export-batch"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Class
            </label>
            <select
              id="fees-export-batch"
              value={batchId}
              onChange={(e) => {
                setBatchId(e.target.value);
                setStatusMessage(null);
              }}
              className="h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="all">All classes</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Preview */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-3 text-xs">
            <p className="font-semibold text-[var(--text-primary)] tabular-nums">
              {years.length} {years.length === 1 ? 'sheet' : 'sheets'}:{' '}
              {years.length > 0 ? years.map((y) => `Fees ${y}`).join(', ') : 'Invalid range'}
            </p>
            <p className="mt-1 truncate text-[var(--text-secondary)]">{filename}</p>
          </div>

          {statusMessage && (
            <p
              className={`rounded-xl px-3 py-2 text-xs font-medium ${
                statusMessage.type === 'ok'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
              }`}
            >
              {statusMessage.text}
            </p>
          )}

          <button
            type="button"
            disabled={downloading || months.length === 0}
            onClick={() => void handleDownload()}
            className="tap-toggle inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Download className="h-4 w-4" />
            <span>
              {downloading
                ? 'Preparing export…'
                : `Download ${format === 'xlsx' ? 'Excel (.xlsx)' : 'CSV (.csv)'}`}
            </span>
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}
