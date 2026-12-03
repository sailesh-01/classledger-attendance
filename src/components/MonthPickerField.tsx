import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useState } from 'react';
import { getCurrentMonthValue } from '../utils/dateUtils';
import { ModalPortal } from './ModalPortal';

interface MonthPickerFieldProps {
  id?: string;
  label?: string;
  value: string; // YYYY-MM
  onChange: (monthValue: string) => void;
  heightClass?: string;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatMonthLabel(monthValue: string): string {
  const [yStr, mStr] = monthValue.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return 'Select month';
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function MonthPickerField({
  id,
  label,
  value,
  onChange,
  heightClass = 'h-12',
}: MonthPickerFieldProps) {
  const [open, setOpen] = useState(false);
  const currentMonth = getCurrentMonthValue();
  const [viewYear, setViewYear] = useState(() => Number(value.split('-')[0]) || new Date().getFullYear());

  const openPicker = () => {
    setViewYear(Number(value.split('-')[0]) || new Date().getFullYear());
    setOpen(true);
  };

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={openPicker}
        aria-label={label ?? 'Choose month'}
        className={`tap-toggle flex ${heightClass} w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm font-semibold text-[var(--text-primary)] tabular-nums hover:opacity-95`}
      >
        <span>{formatMonthLabel(value)}</span>
        <Calendar className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
      </button>

      {open && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Select month"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 pb-[max(72px,env(safe-area-inset-bottom))] sm:p-4"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setViewYear((y) => y - 1)}
                  aria-label="Previous year"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[80px] text-center text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                  {viewYear}
                </span>
                <button
                  type="button"
                  onClick={() => setViewYear((y) => y + 1)}
                  aria-label="Next year"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close month picker"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {MONTH_NAMES.map((name, idx) => {
                const mVal = `${viewYear}-${String(idx + 1).padStart(2, '0')}`;
                const isSelected = mVal === value;
                const isThisMonth = mVal === currentMonth;
                return (
                  <button
                    key={mVal}
                    type="button"
                    onClick={() => {
                      onChange(mVal);
                      setOpen(false);
                    }}
                    className={`tap-toggle h-11 rounded-xl text-sm font-semibold ${
                      isSelected
                        ? 'bg-blue-700 text-white dark:bg-blue-600'
                        : isThisMonth
                          ? 'border border-blue-600/60 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                          : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
              <button
                type="button"
                onClick={() => {
                  onChange(currentMonth);
                  setOpen(false);
                }}
                className="h-10 rounded-xl bg-[var(--bg-subtle)] px-4 text-xs font-semibold text-blue-700 dark:text-blue-400"
              >
                This month
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-10 rounded-xl px-4 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </>
  );
}
