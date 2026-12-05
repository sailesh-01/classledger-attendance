import type { Student } from '../types/attendance';
import { compareClasses, compareStudentNames } from './classOrder';

export interface SearchStudentResult {
  student: Student;
  batchName: string;
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

export function searchStudentsClient(
  students: Student[],
  batchMap: Map<string, string>,
  query: string,
  options: { includeArchived?: boolean; limit?: number } = {},
): SearchStudentResult[] {
  const { includeArchived = false, limit = 20 } = options;
  const q = query.trim().toLowerCase();

  const filtered = students.filter((student) => {
    if (!includeArchived && student.archived) return false;
    if (!q) return true;
    const batchName = batchMap.get(student.batchId) ?? '';
    return (
      student.name.toLowerCase().includes(q) ||
      batchName.toLowerCase().includes(q) ||
      student.phone.toLowerCase().includes(q) ||
      student.parentPhone.toLowerCase().includes(q)
    );
  });

  return filtered
    .sort((a, b) => {
      const classDiff = compareClasses(
        { name: batchMap.get(a.batchId) ?? '' },
        { name: batchMap.get(b.batchId) ?? '' },
      );
      if (classDiff !== 0) return classDiff;
      return compareStudentNames(a.name, b.name);
    })
    .slice(0, limit)
    .map((student) => ({
      student,
      batchName: batchMap.get(student.batchId) ?? 'Unassigned',
    }));
}

export function splitHighlightSegments(text: string, query: string): HighlightSegment[] {
  const q = query.trim();
  if (!q || !text) {
    return [{ text, match: false }];
  }

  const lowerText = text.toLowerCase();
  const lowerQuery = q.toLowerCase();
  const segments: HighlightSegment[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const idx = lowerText.indexOf(lowerQuery, cursor);
    if (idx === -1) {
      segments.push({ text: text.slice(cursor), match: false });
      break;
    }
    if (idx > cursor) {
      segments.push({ text: text.slice(cursor, idx), match: false });
    }
    segments.push({ text: text.slice(idx, idx + q.length), match: true });
    cursor = idx + q.length;
  }

  return segments.length > 0 ? segments : [{ text, match: false }];
}
