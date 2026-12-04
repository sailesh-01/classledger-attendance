import { describe, expect, it } from 'vitest';
import type { AttendanceRecord, Batch, Holiday, Student } from '../types/attendance';
import {
  getAbsentTodayGrouped,
  getConsecutiveAbsences,
  getDaysSinceBackup,
  getMonthAtAGlance,
  getTodaySummaryCounts,
} from './dashboardStats';

const batches: Batch[] = [
  { id: 'b1', name: 'Class 2', timing: '6:00 PM', days: ['Mon', 'Wed', 'Fri'], createdAt: '' },
  { id: 'b2', name: 'Class 10', timing: '7:00 PM', days: ['Tue', 'Thu'], createdAt: '' },
];

const students: Student[] = [
  { id: 's1', name: 'Aarav', phone: '', parentPhone: '9876543210', batchId: 'b1', createdAt: '' },
  { id: 's2', name: 'Diya', phone: '', parentPhone: '', batchId: 'b1', createdAt: '' },
  { id: 's3', name: 'Kabir', phone: '', parentPhone: '9876543220', batchId: 'b2', createdAt: '' },
];

describe('dashboardStats', () => {
  it('computes today summary counts (present, absent, not marked yet)', () => {
    const records: AttendanceRecord[] = [
      {
        id: 'b1_2026-12-03',
        date: '2026-12-03',
        batchId: 'b1',
        entries: { s1: 'present', s2: 'absent' },
        updatedAt: '',
      },
    ];
    // b2 is not marked today -> s3 is notMarked
    expect(getTodaySummaryCounts(students, records, '2026-12-03')).toEqual({
      present: 1,
      absent: 1,
      notMarked: 1,
    });
  });

  it('groups absent students today by batch', () => {
    const records: AttendanceRecord[] = [
      {
        id: 'b1_2026-12-03',
        date: '2026-12-03',
        batchId: 'b1',
        entries: { s1: 'present', s2: 'absent' },
        updatedAt: '',
      },
      {
        id: 'b2_2026-12-03',
        date: '2026-12-03',
        batchId: 'b2',
        entries: { s3: 'absent' },
        updatedAt: '',
      },
    ];
    const grouped = getAbsentTodayGrouped(batches, students, records, '2026-12-03');
    expect(grouped.map((g) => [g.batch.name, g.students.map((s) => s.name)])).toEqual([
      ['Class 2', ['Diya']],
      ['Class 10', ['Kabir']],
    ]);
  });

  it('counts consecutive absences across non-class days (only marked days count)', () => {
    // Class 2 (b1) meets Mon (Nov 30 / Dec 1?), Wed (Dec 2), Fri (Dec 4) -> non-class days Dec 1, Dec 3 have no record.
    // s1: Dec 2 A, Dec 4 A => 2 in a row (even though Dec 3 had no class!)
    // s2: Dec 2 A, Dec 4 P => 0 in a row
    const records: AttendanceRecord[] = [
      {
        id: 'b1_2026-12-02',
        date: '2026-12-02',
        batchId: 'b1',
        entries: { s1: 'absent', s2: 'absent' },
        updatedAt: '',
      },
      {
        id: 'b1_2026-12-04',
        date: '2026-12-04',
        batchId: 'b1',
        entries: { s1: 'absent', s2: 'present' },
        updatedAt: '',
      },
    ];

    const streaks = getConsecutiveAbsences(batches, students, records, '2026-12');
    expect(streaks).toEqual([
      {
        student: students[0],
        batchName: 'Class 2',
        streakDays: 2,
      },
    ]);

    // Holiday on Dec 4 should exclude Dec 4 from streak (only Dec 2 absent => streak 1, not >= 2)
    const holidays: Holiday[] = [
      { id: '2026-12-04_all', date: '2026-12-04', scope: 'all', reason: 'Holiday', createdAt: '' },
    ];
    expect(getConsecutiveAbsences(batches, students, records, '2026-12', holidays)).toEqual([]);
  });

  it('computes monthly percentage and daily bars, handling no data safely', () => {
    expect(getMonthAtAGlance(students, [], 2026, 12)).toEqual({
      overallPercentage: null,
      dailyBars: [],
    });

    const records: AttendanceRecord[] = [
      {
        id: 'b1_2026-12-02',
        date: '2026-12-02',
        batchId: 'b1',
        entries: { s1: 'present', s2: 'absent' },
        updatedAt: '',
      },
      {
        id: 'b1_2026-12-03',
        date: '2026-12-03',
        batchId: 'b1',
        entries: { s1: 'present', s2: 'present' },
        updatedAt: '',
      },
    ];
    const glance = getMonthAtAGlance(students, records, 2026, 12);
    expect(glance.overallPercentage).toBe(75);
    expect(glance.dailyBars).toEqual([
      { date: '2026-12-02', dayLabel: '2', percentage: 50, present: 1, total: 2 },
      { date: '2026-12-03', dayLabel: '3', percentage: 100, present: 2, total: 2 },
    ]);
  });

  it('formats days since last backup and flags > 30 days or never', () => {
    const now = new Date('2026-12-03T12:00:00Z');
    expect(getDaysSinceBackup(null, now)).toEqual({
      daysAgo: null,
      isOverdue: true,
      label: 'Last backup: Never',
    });
    expect(getDaysSinceBackup('2026-12-03T08:00:00Z', now)).toEqual({
      daysAgo: 0,
      isOverdue: false,
      label: 'Last backup: Today',
    });
    expect(getDaysSinceBackup('2026-11-01T08:00:00Z', now)).toEqual({
      daysAgo: 32,
      isOverdue: true,
      label: 'Last backup: 32 days ago',
    });
  });
});
