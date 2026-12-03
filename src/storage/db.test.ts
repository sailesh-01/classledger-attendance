import { describe, expect, it, vi } from 'vitest';

vi.mock('../firebase', () => ({
  auth: { currentUser: null },
  firestore: {},
  isFirebaseConfigured: false,
}));

import {
  fromFirestoreAttendanceMap,
  getAttendanceDocId,
  toFirestoreAttendanceMap,
  validateSnapshot,
} from './db';

describe('storage/db (Firestore helpers & validation)', () => {
  it('formats attendance document keys as {batchId}_{YYYY-MM-DD}', () => {
    expect(getAttendanceDocId('batch_abc123', '2026-12-02')).toBe('batch_abc123_2026-12-02');
  });

  it('maps between app status (present/absent) and Firestore P/A marks', () => {
    const firestoreMap = toFirestoreAttendanceMap({
      stu_1: 'present',
      stu_2: 'absent',
    });
    expect(firestoreMap).toEqual({
      stu_1: 'P',
      stu_2: 'A',
    });

    const appMap = fromFirestoreAttendanceMap(firestoreMap);
    expect(appMap).toEqual({
      stu_1: 'present',
      stu_2: 'absent',
    });
  });

  it('validates Stage 5 JSON backups and rejects malformed records', () => {
    const valid = validateSnapshot({
      version: 1,
      exportedAt: '2026-12-02T00:00:00Z',
      batches: [{ id: 'b1', name: 'Class 10 Maths', timing: '6 PM', days: ['Mon'] }],
      students: [{ id: 's1', name: 'Aarav', phone: '9876543210', parentPhone: '9876543211', batchId: 'b1' }],
      records: [{ id: 'r1', date: '2026-12-02', batchId: 'b1', entries: { s1: 'present' } }],
    });
    expect(valid.batches).toHaveLength(1);
    expect(valid.students).toHaveLength(1);
    expect(valid.records).toHaveLength(1);

    expect(() =>
      validateSnapshot({
        batches: [],
        students: [],
        records: [{ id: 'r1', date: 'bad-date', batchId: 'b1', entries: {} }],
      }),
    ).toThrow(/Invalid attendance record/);

    expect(() =>
      validateSnapshot({
        batches: [{ id: '', name: 'X' }],
        students: [],
        records: [],
      }),
    ).toThrow(/Invalid batch/);
  });
});
