import { useCallback, useMemo, useState } from 'react';
import { getAttendanceRecords, saveAttendanceRecord } from '../storage/db';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Batch,
  Holiday,
  Student,
} from '../types/attendance';
import { compareStudentNames, compareStudents } from '../utils/classOrder';
import { getTodayIsoDate, isFutureIsoDate, splitBatchesByWeekday } from '../utils/dateUtils';
import { getHolidayForBatchDate, isStudentActiveOnDate } from '../utils/studentFilters';

export const ALL_STUDENTS_BATCH_ID = '__all__';

export type DraftStatus = AttendanceStatus | 'unmarked';

export function buildInitialDraft(
  batchStudents: Student[],
  existingRecord: AttendanceRecord | undefined,
): Record<string, DraftStatus> {
  const draft: Record<string, DraftStatus> = {};
  for (const student of batchStudents) {
    if (existingRecord) {
      // Students added after attendance was saved stay unmarked, not absent.
      draft[student.id] = existingRecord.entries[student.id] ?? 'unmarked';
    } else {
      draft[student.id] = 'present';
    }
  }
  return draft;
}

export interface SaveAttendanceResult {
  savedRecords: AttendanceRecord[];
  previousRecords: Array<{ batchId: string; date: string; previous: AttendanceRecord | undefined }>;
}

export function useAttendanceMarking(
  batches: Batch[],
  students: Student[],
  holidays: Holiday[] = [],
  initialBatchId?: string,
) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIsoDate());
  const [showAllBatches, setShowAllBatches] = useState(false);
  const [selectedBatchId, setSelectedBatchId] = useState<string>(
    () => initialBatchId || ALL_STUDENTS_BATCH_ID,
  );
  const [draftOverrides, setDraftOverrides] = useState<Record<string, Record<string, DraftStatus>>>(
    {},
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const { scheduled, others } = useMemo(
    () => splitBatchesByWeekday(batches, selectedDate),
    [batches, selectedDate],
  );

  // Scheduled batches first; include others when "All batches" is enabled or no batches match the day.
  const availableBatches = useMemo(() => {
    if (showAllBatches || scheduled.length === 0) {
      return [...scheduled, ...others];
    }
    return scheduled;
  }, [scheduled, others, showAllBatches]);

  const effectiveBatchId = useMemo(() => {
    if (selectedBatchId === ALL_STUDENTS_BATCH_ID) {
      return ALL_STUDENTS_BATCH_ID;
    }
    if (selectedBatchId && batches.some((b) => b.id === selectedBatchId)) {
      return selectedBatchId;
    }
    return availableBatches[0]?.id ?? batches[0]?.id ?? '';
  }, [selectedBatchId, batches, availableBatches]);

  const isAllStudentsMode = effectiveBatchId === ALL_STUDENTS_BATCH_ID;
  const sessionKey = `${selectedDate}::${effectiveBatchId}`;

  const activeHoliday = useMemo(() => {
    if (isAllStudentsMode) {
      return holidays.find((h) => h.date === selectedDate && h.scope === 'all');
    }
    return getHolidayForBatchDate(holidays, selectedDate, effectiveBatchId);
  }, [holidays, selectedDate, effectiveBatchId, isAllStudentsMode]);

  const batchStudents = useMemo(() => {
    const batchMap = new Map(batches.map((b) => [b.id, b]));
    const list = (
      isAllStudentsMode ? students : students.filter((s) => s.batchId === effectiveBatchId)
    ).filter((s) => {
      if (!isStudentActiveOnDate(s, selectedDate)) return false;
      if (isAllStudentsMode && getHolidayForBatchDate(holidays, selectedDate, s.batchId)) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) =>
      isAllStudentsMode
        ? compareStudents(a, b, batchMap)
        : compareStudentNames(a.name, b.name),
    );
  }, [batches, students, effectiveBatchId, isAllStudentsMode, selectedDate, holidays]);

  const recordsForDateByBatch = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of records) {
      if (r.date === selectedDate) {
        map.set(r.batchId, r);
      }
    }
    return map;
  }, [records, selectedDate]);

  const existingRecord = useMemo(
    () => (isAllStudentsMode ? undefined : recordsForDateByBatch.get(effectiveBatchId)),
    [isAllStudentsMode, recordsForDateByBatch, effectiveBatchId],
  );

  const isAlreadyMarked = useMemo(() => {
    if (!isAllStudentsMode) return Boolean(existingRecord);
    const activeBatchIds = Array.from(new Set(batchStudents.map((s) => s.batchId)));
    return activeBatchIds.length > 0 && activeBatchIds.every((id) => recordsForDateByBatch.has(id));
  }, [isAllStudentsMode, existingRecord, batchStudents, recordsForDateByBatch]);

  const baseDraft = useMemo(() => {
    if (!isAllStudentsMode) {
      return buildInitialDraft(batchStudents, existingRecord);
    }
    const draft: Record<string, DraftStatus> = {};
    for (const student of batchStudents) {
      const rec = recordsForDateByBatch.get(student.batchId);
      draft[student.id] = rec ? (rec.entries[student.id] ?? 'unmarked') : 'present';
    }
    return draft;
  }, [isAllStudentsMode, batchStudents, existingRecord, recordsForDateByBatch]);

  const draftEntries = useMemo(() => {
    const overrides = draftOverrides[sessionKey];
    if (!overrides) return baseDraft;
    return { ...baseDraft, ...overrides };
  }, [baseDraft, draftOverrides, sessionKey]);

  const isDirty = useMemo(() => {
    if (!effectiveBatchId || batchStudents.length === 0 || activeHoliday) return false;
    return batchStudents.some((s) => draftEntries[s.id] !== baseDraft[s.id]);
  }, [effectiveBatchId, batchStudents, activeHoliday, draftEntries, baseDraft]);

  const isFutureDate = isFutureIsoDate(selectedDate);

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    for (const s of batchStudents) {
      const status = draftEntries[s.id];
      if (status === 'present') present += 1;
      else if (status === 'absent') absent += 1;
    }
    return { present, absent, total: batchStudents.length };
  }, [batchStudents, draftEntries]);

  const changeDate = useCallback((nextDate: string) => {
    setSelectedDate(nextDate);
    setSavedNotice(null);
  }, []);

  const changeBatch = useCallback((nextBatchId: string) => {
    setSelectedBatchId(nextBatchId);
    setSavedNotice(null);
  }, []);

  const toggleStudent = useCallback(
    (studentId: string) => {
      const current = draftEntries[studentId] ?? 'present';
      const next: DraftStatus = current === 'present' ? 'absent' : 'present';
      setDraftOverrides((prev) => ({
        ...prev,
        [sessionKey]: {
          ...(prev[sessionKey] ?? {}),
          [studentId]: next,
        },
      }));
      setSavedNotice(null);
    },
    [draftEntries, sessionKey],
  );

  const markAll = useCallback(
    (status: AttendanceStatus) => {
      const next: Record<string, DraftStatus> = {};
      for (const s of batchStudents) {
        next[s.id] = status;
      }
      setDraftOverrides((prev) => ({
        ...prev,
        [sessionKey]: next,
      }));
      setSavedNotice(null);
    },
    [batchStudents, sessionKey],
  );

  const save = useCallback(async (): Promise<SaveAttendanceResult | null> => {
    if (isFutureDate || activeHoliday || !effectiveBatchId || batchStudents.length === 0) {
      return null;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const previousRecords: SaveAttendanceResult['previousRecords'] = [];
      let savedRecords: AttendanceRecord[] = [];

      if (!isAllStudentsMode) {
        const cleanEntries: Record<string, AttendanceStatus> = {};
        for (const s of batchStudents) {
          const val = draftEntries[s.id];
          if (val === 'present' || val === 'absent') {
            cleanEntries[s.id] = val;
          }
        }
        previousRecords.push({
          batchId: effectiveBatchId,
          date: selectedDate,
          previous: recordsForDateByBatch.get(effectiveBatchId),
        });
        const saved = await saveAttendanceRecord(selectedDate, effectiveBatchId, cleanEntries);
        savedRecords = [saved];
      } else {
        const entriesByBatch = new Map<string, Record<string, AttendanceStatus>>();
        for (const s of batchStudents) {
          const val = draftEntries[s.id];
          if (val !== 'present' && val !== 'absent') continue;
          const map = entriesByBatch.get(s.batchId) ?? {};
          map[s.id] = val;
          entriesByBatch.set(s.batchId, map);
        }
        for (const bId of entriesByBatch.keys()) {
          previousRecords.push({
            batchId: bId,
            date: selectedDate,
            previous: recordsForDateByBatch.get(bId),
          });
        }
        savedRecords = await Promise.all(
          Array.from(entriesByBatch.entries()).map(([bId, entries]) =>
            saveAttendanceRecord(selectedDate, bId, entries),
          ),
        );
      }

      setRecords((prev) => {
        const next = [...prev];
        for (const saved of savedRecords) {
          const idx = next.findIndex((r) => r.id === saved.id);
          if (idx >= 0) next[idx] = saved;
          else next.push(saved);
        }
        return next;
      });

      setDraftOverrides((prev) => {
        const { [sessionKey]: _cleared, ...rest } = prev;
        return rest;
      });
      setSavedNotice(`Attendance saved for ${selectedDate}.`);
      return { savedRecords, previousRecords };
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save attendance.');
      return null;
    } finally {
      setSaving(false);
    }
  }, [
    isFutureDate,
    activeHoliday,
    effectiveBatchId,
    isAllStudentsMode,
    batchStudents,
    draftEntries,
    selectedDate,
    sessionKey,
    recordsForDateByBatch,
  ]);

  const discardUnsavedChanges = useCallback(() => {
    setDraftOverrides({});
    setSavedNotice(null);
    setSaveError(null);
  }, []);

  const reloadRecords = useCallback(async () => {
    const fresh = await getAttendanceRecords();
    setRecords(fresh);
    setDraftOverrides({});
    setSavedNotice(null);
    setSaveError(null);
  }, []);

  return {
    records,
    selectedDate,
    changeDate,
    effectiveBatchId,
    changeBatch,
    showAllBatches,
    setShowAllBatches,
    scheduledBatches: scheduled,
    otherBatches: others,
    availableBatches,
    batchStudents,
    existingRecord,
    isAlreadyMarked,
    activeHoliday,
    draftEntries,
    summary,
    isDirty,
    isFutureDate,
    savedNotice,
    saving,
    saveError,
    toggleStudent,
    markAllPresent: () => markAll('present'),
    markAllAbsent: () => markAll('absent'),
    save,
    discardUnsavedChanges,
    reloadRecords,
  };
}
