export type AttendanceStatus = 'present' | 'absent';

export type ThemeMode = 'light' | 'dark' | 'system';

export type Weekday = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export interface Batch {
  id: string;
  name: string;
  timing: string;
  days: Weekday[];
  createdAt: string;
}

export interface Student {
  id: string;
  name: string;
  phone: string;
  parentPhone: string;
  batchId: string;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  /** ISO calendar date YYYY-MM-DD */
  date: string;
  batchId: string;
  entries: Record<string, AttendanceStatus>;
  updatedAt: string;
}

export interface DbSnapshot {
  version: number;
  exportedAt: string;
  batches: Batch[];
  students: Student[];
  records: AttendanceRecord[];
}
