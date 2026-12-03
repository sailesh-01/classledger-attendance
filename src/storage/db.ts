import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, firestore } from '../firebase';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Batch,
  DbSnapshot,
  Student,
  ThemeMode,
  Weekday,
} from '../types/attendance';

// Single storage module backed by Cloud Firestore under users/{uid}/.
const THEME_KEY = 'classledger_theme_v1';
const THRESHOLD_KEY = 'classledger_threshold_v1';
const COMBINE_EXPORT_KEY = 'classledger_combine_export_v1';
const SCHEMA_VERSION = 1;

const VALID_DAYS = new Set<Weekday>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function requireFirebase() {
  if (!auth || !firestore) {
    throw new Error('Firebase is not configured. Add VITE_FIREBASE_* keys to .env.');
  }
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must be signed in to access attendance data.');
  }
  return { uid, db: firestore };
}

function batchesCol(uid: string) {
  return collection(requireFirebase().db, 'users', uid, 'batches');
}

function studentsCol(uid: string) {
  return collection(requireFirebase().db, 'users', uid, 'students');
}

function attendanceCol(uid: string) {
  return collection(requireFirebase().db, 'users', uid, 'attendance');
}

/** Deterministic Firestore document ID: {batchId}_{YYYY-MM-DD}. */
export function getAttendanceDocId(batchId: string, date: string): string {
  return `${batchId}_${date}`;
}

export function toFirestoreAttendanceMap(
  entries: Record<string, AttendanceStatus>,
): Record<string, 'P' | 'A'> {
  const out: Record<string, 'P' | 'A'> = {};
  for (const [sid, status] of Object.entries(entries)) {
    if (!UNSAFE_KEYS.has(sid)) {
      out[sid] = status === 'present' ? 'P' : 'A';
    }
  }
  return out;
}

export function fromFirestoreAttendanceMap(
  raw: Record<string, unknown> | undefined,
): Record<string, AttendanceStatus> {
  const out: Record<string, AttendanceStatus> = {};
  if (!raw) return out;
  for (const [sid, mark] of Object.entries(raw)) {
    if (UNSAFE_KEYS.has(sid)) continue;
    if (mark === 'P' || mark === 'present') out[sid] = 'present';
    else if (mark === 'A' || mark === 'absent') out[sid] = 'absent';
  }
  return out;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateSnapshot(raw: unknown): DbSnapshot {
  if (!isObject(raw)) {
    throw new Error('Backup must be a JSON object.');
  }
  if (!Array.isArray(raw.batches) || !Array.isArray(raw.students) || !Array.isArray(raw.records)) {
    throw new Error('Backup is missing batches, students, or records.');
  }

  const batches: Batch[] = raw.batches.map((item, idx) => {
    if (
      !isObject(item) ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.name !== 'string' ||
      !item.name.trim()
    ) {
      throw new Error(`Invalid batch at index ${idx}.`);
    }
    const days = Array.isArray(item.days)
      ? item.days.filter((d): d is Weekday => typeof d === 'string' && VALID_DAYS.has(d as Weekday))
      : [];
    return {
      id: item.id,
      name: item.name.trim(),
      timing: typeof item.timing === 'string' ? item.timing : '',
      days,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    };
  });

  const students: Student[] = raw.students.map((item, idx) => {
    if (
      !isObject(item) ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.name !== 'string' ||
      !item.name.trim() ||
      typeof item.batchId !== 'string' ||
      !item.batchId.trim()
    ) {
      throw new Error(`Invalid student at index ${idx}.`);
    }
    return {
      id: item.id,
      name: item.name.trim(),
      phone: typeof item.phone === 'string' ? item.phone : '',
      parentPhone: typeof item.parentPhone === 'string' ? item.parentPhone : '',
      batchId: item.batchId,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    };
  });

  const records: AttendanceRecord[] = raw.records.map((item, idx) => {
    if (
      !isObject(item) ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.date !== 'string' ||
      !ISO_DATE_RE.test(item.date) ||
      typeof item.batchId !== 'string' ||
      !item.batchId.trim() ||
      !isObject(item.entries)
    ) {
      throw new Error(`Invalid attendance record at index ${idx}.`);
    }
    const entries: Record<string, AttendanceStatus> = {};
    for (const [sid, status] of Object.entries(item.entries)) {
      if (!UNSAFE_KEYS.has(sid) && (status === 'present' || status === 'absent')) {
        entries[sid] = status;
      }
    }
    return {
      id: item.id,
      date: item.date,
      batchId: item.batchId,
      entries,
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    };
  });

  return {
    version: typeof raw.version === 'number' ? raw.version : SCHEMA_VERSION,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
    batches,
    students,
    records,
  };
}

// --- Batch CRUD ---

export async function getBatches(): Promise<Batch[]> {
  const { uid } = requireFirebase();
  const snap = await getDocs(batchesCol(uid));
  return snap.docs.map((d) => ({ ...(d.data() as Omit<Batch, 'id'>), id: d.id }));
}

export async function createBatch(input: {
  name: string;
  timing: string;
  days: Weekday[];
}): Promise<Batch> {
  const { uid } = requireFirebase();
  const id = generateId('batch');
  const batch: Batch = {
    id,
    name: input.name.trim(),
    timing: input.timing.trim(),
    days: [...input.days],
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(batchesCol(uid), id), batch);
  return batch;
}

export async function updateBatch(
  id: string,
  input: { name: string; timing: string; days: Weekday[] },
): Promise<Batch> {
  const { uid } = requireFirebase();
  const payload = {
    name: input.name.trim(),
    timing: input.timing.trim(),
    days: [...input.days],
  };
  await updateDoc(doc(batchesCol(uid), id), payload);
  return { id, ...payload, createdAt: new Date().toISOString() };
}

export async function deleteBatch(id: string): Promise<void> {
  const { uid } = requireFirebase();
  const assigned = await getDocs(query(studentsCol(uid), where('batchId', '==', id)));
  if (!assigned.empty) {
    const count = assigned.size;
    throw new Error(
      `Cannot delete this batch because ${count} student${count === 1 ? ' is' : 's are'} still assigned to it. Move or delete those students first.`,
    );
  }
  await deleteDoc(doc(batchesCol(uid), id));
}

// --- Student CRUD ---

export async function getStudents(): Promise<Student[]> {
  const { uid } = requireFirebase();
  const snap = await getDocs(studentsCol(uid));
  return snap.docs.map((d) => ({ ...(d.data() as Omit<Student, 'id'>), id: d.id }));
}

export async function createStudent(input: {
  name: string;
  phone: string;
  parentPhone: string;
  batchId: string;
}): Promise<Student> {
  const { uid } = requireFirebase();
  const id = generateId('stu');
  const student: Student = {
    id,
    name: input.name.trim(),
    phone: input.phone.trim(),
    parentPhone: input.parentPhone.trim(),
    batchId: input.batchId,
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(studentsCol(uid), id), student);
  return student;
}

export async function updateStudent(
  id: string,
  input: { name: string; phone: string; parentPhone: string; batchId: string },
): Promise<Student> {
  const { uid } = requireFirebase();
  const payload = {
    name: input.name.trim(),
    phone: input.phone.trim(),
    parentPhone: input.parentPhone.trim(),
    batchId: input.batchId,
  };
  await updateDoc(doc(studentsCol(uid), id), payload);
  return { id, ...payload, createdAt: new Date().toISOString() };
}

export async function deleteStudent(id: string): Promise<void> {
  const { uid } = requireFirebase();
  await deleteDoc(doc(studentsCol(uid), id));
}

// --- Attendance Record CRUD ---

export async function getAttendanceRecords(): Promise<AttendanceRecord[]> {
  const { uid } = requireFirebase();
  const snap = await getDocs(attendanceCol(uid));
  return snap.docs.map((d) => {
    const data = d.data() as {
      batchId: string;
      date: string;
      records?: Record<string, unknown>;
      updatedAt?: string;
    };
    return {
      id: d.id,
      batchId: data.batchId,
      date: data.date,
      entries: fromFirestoreAttendanceMap(data.records),
      updatedAt: data.updatedAt ?? new Date().toISOString(),
    };
  });
}

export async function saveAttendanceRecord(
  date: string,
  batchId: string,
  entries: Record<string, AttendanceStatus>,
): Promise<AttendanceRecord> {
  const { uid } = requireFirebase();
  const docId = getAttendanceDocId(batchId, date);
  const updatedAt = new Date().toISOString();

  await setDoc(doc(attendanceCol(uid), docId), {
    batchId,
    date,
    records: toFirestoreAttendanceMap(entries),
    updatedAt,
  });

  return {
    id: docId,
    date,
    batchId,
    entries: { ...entries },
    updatedAt,
  };
}

export async function deleteAttendanceRecord(id: string): Promise<void> {
  const { uid } = requireFirebase();
  await deleteDoc(doc(attendanceCol(uid), id));
}

// --- Backup & Migration ---

export async function exportAll(): Promise<string> {
  const [batches, students, records] = await Promise.all([
    getBatches(),
    getStudents(),
    getAttendanceRecords(),
  ]);
  const snapshot: DbSnapshot = {
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    batches,
    students,
    records,
  };
  return JSON.stringify(snapshot, null, 2);
}

export async function importAll(rawJson: string): Promise<DbSnapshot> {
  const { uid, db } = requireFirebase();
  const parsed: unknown = JSON.parse(rawJson);
  const validated = validateSnapshot(parsed);

  // Batch writes in chunks of 400 (Firestore limit is 500 per batch)
  const ops: Array<() => { ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [
    ...validated.batches.map((b) => () => ({
      ref: doc(batchesCol(uid), b.id),
      data: b as unknown as Record<string, unknown>,
    })),
    ...validated.students.map((s) => () => ({
      ref: doc(studentsCol(uid), s.id),
      data: s as unknown as Record<string, unknown>,
    })),
    ...validated.records.map((r) => () => ({
      ref: doc(attendanceCol(uid), getAttendanceDocId(r.batchId, r.date)),
      data: {
        batchId: r.batchId,
        date: r.date,
        records: toFirestoreAttendanceMap(r.entries),
        updatedAt: r.updatedAt,
      },
    })),
  ];

  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    const chunk = ops.slice(i, i + 400);
    for (const makeOp of chunk) {
      const { ref, data } = makeOp();
      batch.set(ref, data);
    }
    await batch.commit();
  }

  return validated;
}

// --- Local UI Preferences (theme & threshold) ---

export function getTheme(): ThemeMode {
  const raw = window.localStorage.getItem(THEME_KEY);
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
}

export function setTheme(theme: ThemeMode): void {
  window.localStorage.setItem(THEME_KEY, theme);
}

export function getThreshold(): number {
  const raw = Number(window.localStorage.getItem(THRESHOLD_KEY));
  return Number.isFinite(raw) && raw >= 1 && raw <= 100 ? raw : 75;
}

export function setThreshold(threshold: number): void {
  const clamped = Math.min(100, Math.max(1, Math.round(threshold)));
  window.localStorage.setItem(THRESHOLD_KEY, String(clamped));
}

export function getCombineExport(): boolean {
  const raw = window.localStorage.getItem(COMBINE_EXPORT_KEY);
  return raw === null ? true : raw === 'true';
}

export function setCombineExport(combine: boolean): void {
  window.localStorage.setItem(COMBINE_EXPORT_KEY, String(combine));
}
