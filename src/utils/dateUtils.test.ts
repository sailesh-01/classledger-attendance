import { describe, expect, it } from 'vitest';
import { buildInitialDraft } from '../hooks/useAttendanceMarking';
import type { AttendanceRecord, Batch, Student } from '../types/attendance';
import {
  getWeekdayForIsoDate,
  isFutureIsoDate,
  shiftIsoDate,
  splitBatchesByWeekday,
} from './dateUtils';

describe('dateUtils', () => {
  it('shifts ISO dates across month boundaries', () => {
    expect(shiftIsoDate('2026-12-01', -1)).toBe('2026-11-30');
    expect(shiftIsoDate('2026-11-30', 1)).toBe('2026-12-01');
  });

  it('resolves weekday and splits batches by scheduled weekday', () => {
    // 2026-12-02 is a Wednesday
    expect(getWeekdayForIsoDate('2026-12-02')).toBe('Wed');

    const batches: Batch[] = [
      { id: 'b1', name: 'MWF Maths', timing: '6 PM', days: ['Mon', 'Wed', 'Fri'], createdAt: '' },
      { id: 'b2', name: 'TTS Physics', timing: '7 AM', days: ['Tue', 'Thu', 'Sat'], createdAt: '' },
    ];

    const { scheduled, others } = splitBatchesByWeekday(batches, '2026-12-02');
    expect(scheduled.map((b) => b.id)).toEqual(['b1']);
    expect(others.map((b) => b.id)).toEqual(['b2']);
  });

  it('detects future dates strictly', () => {
    expect(isFutureIsoDate('2026-12-03', '2026-12-02')).toBe(true);
    expect(isFutureIsoDate('2026-12-02', '2026-12-02')).toBe(false);
    expect(isFutureIsoDate('2026-12-01', '2026-12-02')).toBe(false);
  });
});

describe('buildInitialDraft', () => {
  const students: Student[] = [
    { id: 's1', name: 'Aarav', phone: '9876543210', parentPhone: '9876543211', batchId: 'b1', createdAt: '' },
    { id: 's2', name: 'Diya', phone: '9876543220', parentPhone: '9876543221', batchId: 'b1', createdAt: '' },
    { id: 's3', name: 'New Student', phone: '9876543230', parentPhone: '9876543231', batchId: 'b1', createdAt: '' },
  ];

  it('defaults all students to present when no attendance exists yet', () => {
    const draft = buildInitialDraft(students, undefined);
    expect(draft).toEqual({
      s1: 'present',
      s2: 'present',
      s3: 'present',
    });
  });

  it('marks newly added students as unmarked (not absent) when editing saved attendance', () => {
    const existing: AttendanceRecord = {
      id: 'att_1',
      date: '2026-12-01',
      batchId: 'b1',
      entries: { s1: 'present', s2: 'absent' },
      updatedAt: '',
    };
    const draft = buildInitialDraft(students, existing);
    expect(draft).toEqual({
      s1: 'present',
      s2: 'absent',
      s3: 'unmarked',
    });
  });
});
