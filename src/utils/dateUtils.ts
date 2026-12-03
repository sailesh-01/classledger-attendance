import type { Batch, Weekday } from '../types/attendance';

const WEEKDAYS: Weekday[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Returns local calendar date formatted as YYYY-MM-DD. */
export function getTodayIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Shifts a YYYY-MM-DD date string by deltaDays and returns YYYY-MM-DD. */
export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d + deltaDays);
  return getTodayIsoDate(date);
}

/** Returns the Weekday ('Mon'..'Sun') for a YYYY-MM-DD date string. */
export function getWeekdayForIsoDate(isoDate: string): Weekday {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return 'Mon';
  const date = new Date(y, m - 1, d);
  return WEEKDAYS[date.getDay()];
}

/** True if isoDate is strictly after today's local YYYY-MM-DD date. */
export function isFutureIsoDate(isoDate: string, todayIso: string = getTodayIsoDate()): boolean {
  return isoDate > todayIso;
}

/** Splits batches into those scheduled on the date's weekday and all other batches. */
export function splitBatchesByWeekday(
  batches: Batch[],
  isoDate: string,
): { scheduled: Batch[]; others: Batch[] } {
  const weekday = getWeekdayForIsoDate(isoDate);
  const scheduled: Batch[] = [];
  const others: Batch[] = [];
  for (const batch of batches) {
    if (batch.days.includes(weekday)) scheduled.push(batch);
    else others.push(batch);
  }
  return { scheduled, others };
}

/** Returns current local month formatted as YYYY-MM. */
export function getCurrentMonthValue(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** Returns 1-based month/year and inclusive YYYY-MM-DD start/end bounds for a YYYY-MM string. */
export function getMonthDateRange(monthValue: string): {
  year: number;
  month: number;
  startDate: string;
  endDate: string;
} {
  const [yStr, mStr] = monthValue.split('-');
  const now = new Date();
  const year = Number(yStr) || now.getFullYear();
  const month = Number(mStr) || now.getMonth() + 1;
  const lastDay = new Date(year, month, 0).getDate();
  const mPadded = String(month).padStart(2, '0');
  return {
    year,
    month,
    startDate: `${year}-${mPadded}-01`,
    endDate: `${year}-${mPadded}-${String(lastDay).padStart(2, '0')}`,
  };
}
