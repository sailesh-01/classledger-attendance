import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getTodayIsoDate } from '../utils/dateUtils';
import { ModalPortal } from './ModalPortal';

interface DatePickerFieldProps {
  id?: string;
  label?: string;
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  alignCenter?: boolean;
  heightClass?: string;
}

const WEEKDAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseIsoParts(isoDate: string): { year: number; month: number; day: number } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const now = new Date();
  return {
    year: y || now.getFullYear(),
    month: m || now.getMonth() + 1,
    day: d || now.getDate(),
  };
}

function formatReadableDate(isoDate: string): string {
  if (!isoDate) return 'Select date';
  const { year, month, day } = parseIsoParts(isoDate);
  return new Date(year, month - 1, day).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function DatePickerField({
  id,
  label,
  value,
  onChange,
  alignCenter = false,
  heightClass = 'h-11',
}: DatePickerFieldProps) {
  const [open, setOpen] = useState(false);
  const parsed = parseIsoParts(value || getTodayIsoDate());
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);

  const todayIso = getTodayIsoDate();

  const openPicker = () => {
    const current = parseIsoParts(value || todayIso);
    setViewYear(current.year);
    setViewMonth(current.month);
    setOpen(true);
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth - 1 + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth() + 1);
  };

  const cells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth - 1, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const list: Array<{ day: number | null; iso?: string }> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      list.push({ day: null });
    }
    const mStr = String(viewMonth).padStart(2, '0');
    for (let d = 1; d <= daysInMonth; d += 1) {
      list.push({ day: d, iso: `${viewYear}-${mStr}-${String(d).padStart(2, '0')}` });
    }
    return list;
  }, [viewYear, viewMonth]);

  const monthHeading = new Date(viewYear, viewMonth - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={openPicker}
        aria-label={label ?? 'Choose date'}
        className={`tap-toggle flex ${heightClass} w-full items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm font-semibold text-[var(--text-primary)] tabular-nums hover:opacity-95 ${
          alignCenter ? 'justify-center' : 'justify-between'
        }`}
      >
        <span>{formatReadableDate(value)}</span>
        <Calendar className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
      </button>

      {open && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Select date"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 pb-[max(72px,env(safe-area-inset-bottom))] sm:p-4"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[136px] text-center text-sm font-semibold text-[var(--text-primary)]">
                  {monthHeading}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close calendar"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[var(--text-secondary)]">
              {WEEKDAY_HEADERS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {cells.map((cell, idx) => {
                if (cell.day === null || !cell.iso) {
                  return <div key={`empty-${idx}`} className="h-10" />;
                }
                const isSelected = cell.iso === value;
                const isToday = cell.iso === todayIso;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => {
                      onChange(cell.iso!);
                      setOpen(false);
                    }}
                    className={`tap-toggle flex h-10 items-center justify-center rounded-xl text-sm font-medium tabular-nums ${
                      isSelected
                        ? 'bg-blue-700 font-semibold text-white dark:bg-blue-600'
                        : isToday
                          ? 'border border-blue-600/60 bg-blue-600/10 font-semibold text-blue-700 dark:text-blue-300'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
              <button
                type="button"
                onClick={() => {
                  onChange(todayIso);
                  setOpen(false);
                }}
                className="h-10 rounded-xl bg-[var(--bg-subtle)] px-4 text-xs font-semibold text-blue-700 dark:text-blue-400"
              >
                Today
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
