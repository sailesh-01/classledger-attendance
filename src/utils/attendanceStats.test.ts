import { describe, expect, it } from 'vitest';
import type { AttendanceRecord, Holiday, Student } from '../types/attendance';
import {
  getBatchStats,
  getLowAttendanceStudents,
  getMonthMatrix,
  getStudentAbsentDates,
  getStudentStats,
} from './attendanceStats';

const students: Student[] = [
  {
    id: 's1',
    name: 'Aarav',
    phone: '9876543210',
    parentPhone: '9876543211',
    batchId: 'b1',
    createdAt: '',
  },
  {
    id: 's2',
    name: 'Diya',
    phone: '9876543220',
    parentPhone: '9876543221',
    batchId: 'b1',
    createdAt: '',
  },
  {
    id: 's3',
    name: 'MidMonth Joiner',
    phone: '9876543230',
    parentPhone: '9876543231',
    batchId: 'b1',
    createdAt: '',
  },
  {
    id: 's4',
    name: 'No Records Student',
    phone: '9876543240',
    parentPhone: '9876543241',
    batchId: 'b1',
    createdAt: '',
  },
];

const records: AttendanceRecord[] = [
  {
    id: 'r1',
    date: '2026-12-01',
    batchId: 'b1',
    entries: { s1: 'present', s2: 'present' },
    updatedAt: '',
  },
  {
    id: 'r2',
    date: '2026-12-02',
    batchId: 'b1',
    entries: { s1: 'present', s2: 'absent' },
    updatedAt: '',
  },
  {
    id: 'r3',
    date: '2026-12-03',
    batchId: 'b1',
    entries: { s1: 'present', s2: 'absent', s3: 'present' },
    updatedAt: '',
  },
  {
    id: 'r4',
    date: '2026-12-04',
    batchId: 'b1',
    entries: { s1: 'absent', s2: 'present', s3: 'present' },
    updatedAt: '',
  },
  {
    id: 'r5',
    date: '2026-12-05',
    batchId: 'b1',
    entries: { s1: 'present', s2: 'absent', s3: 'absent' },
    updatedAt: '',
  },
];

describe('attendanceStats (TDD)', () => {
  it('returns null percentage (not NaN) for a student with no records', () => {
    const stats = getStudentStats('s4', records);
    expect(stats).toEqual({
      studentId: 's4',
      presentCount: 0,
      absentCount: 0,
      totalMarkedDays: 0,
      percentage: null,
    });
    expect(Number.isNaN(stats.percentage)).toBe(false);
  });

  it('does not count unmarked days as absent for a student added mid-month', () => {
    // s3 only has entries on Dec 3 (P), Dec 4 (P), Dec 5 (A) => 2/3 = 66.7%
    const stats = getStudentStats('s3', records);
    expect(stats.presentCount).toBe(2);
    expect(stats.absentCount).toBe(1);
    expect(stats.totalMarkedDays).toBe(3);
    expect(stats.percentage).toBe(66.7);
  });

  it('rounds percentage to 1 decimal place', () => {
    // s2 has Dec 1 P, Dec 2 A, Dec 3 A => 1/3 = 33.3%
    const stats = getStudentStats('s2', records, {
      startDate: '2026-12-01',
      endDate: '2026-12-03',
    });
    expect(stats.percentage).toBe(33.3);
  });

  it('treats date range startDate and endDate boundaries as inclusive', () => {
    // Dec 2 to Dec 4 for s1: Dec 2 P, Dec 3 P, Dec 4 A => 2/3 = 66.7%
    const stats = getStudentStats('s1', records, {
      startDate: '2026-12-02',
      endDate: '2026-12-04',
    });
    expect(stats.totalMarkedDays).toBe(3);
    expect(stats.presentCount).toBe(2);
    expect(stats.absentCount).toBe(1);
    expect(stats.percentage).toBe(66.7);
  });

  it('does NOT flag a student whose percentage is exactly at the 75% threshold', () => {
    // First 4 records for s1: Dec 1 P, Dec 2 P, Dec 3 P, Dec 4 A => 3/4 = 75.0%
    const firstFour = records.slice(0, 4);
    const s1Stats = getStudentStats('s1', firstFour);
    expect(s1Stats.percentage).toBe(75);

    const low = getLowAttendanceStudents(students, firstFour, 75);
    expect(low.some((item) => item.student.id === 's1')).toBe(false);
    // s2 is 2/4 = 50% so s2 IS flagged
    expect(low.map((item) => item.student.id)).toEqual(['s2']);
  });

  it('computes batch stats across marked entries in date range', () => {
    const batchStats = getBatchStats('b1', records, {
      startDate: '2026-12-01',
      endDate: '2026-12-02',
    });
    // Dec 1: 2P, 0A; Dec 2: 1P, 1A => 3P, 1A => 75% across 2 marked sessions
    expect(batchStats).toEqual({
      batchId: 'b1',
      presentCount: 3,
      absentCount: 1,
      totalMarkedDays: 2,
      percentage: 75,
    });
  });

  it('builds a day-by-day P/A/- month matrix', () => {
    const matrix = getMonthMatrix(['s1', 's3'], records, 2026, 12);
    expect(matrix.days).toHaveLength(31);
    expect(matrix.rows.s1[1]).toBe('P');
    expect(matrix.rows.s1[4]).toBe('A');
    expect(matrix.rows.s1[10]).toBe('-');
    // s3 was unmarked on Dec 1 and Dec 2
    expect(matrix.rows.s3[1]).toBe('-');
    expect(matrix.rows.s3[2]).toBe('-');
    expect(matrix.rows.s3[3]).toBe('P');
    expect(matrix.rows.s3[5]).toBe('A');
  });

  it('returns sorted absent dates for a student', () => {
    expect(getStudentAbsentDates('s2', records)).toEqual([
      '2026-12-02',
      '2026-12-03',
      '2026-12-05',
    ]);
  });

  it('excludes holiday dates from student percentages and marks H in month matrix', () => {
    const holidays: Holiday[] = [
      { id: '2026-12-04_b1', date: '2026-12-04', scope: 'b1', reason: 'Holiday', createdAt: '' },
    ];
    // s1: Dec 1 P, Dec 2 P, Dec 3 P, Dec 4 (holiday, ignored!), Dec 5 P => 4/4 = 100%
    const stats = getStudentStats('s1', records, undefined, holidays);
    expect(stats.percentage).toBe(100);
    expect(stats.totalMarkedDays).toBe(4);

    const matrix = getMonthMatrix(
      ['s1'],
      records,
      2026,
      12,
      holidays,
      new Map([['s1', 'b1']]),
    );
    expect(matrix.rows.s1[4]).toBe('H');
  });
});
