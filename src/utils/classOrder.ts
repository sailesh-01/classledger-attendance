import type { Student } from '../types/attendance';

export interface ClassLike {
  name: string;
  timing?: string;
}

const UNKNOWN_CLASS_RANK = 100000;

const ROMAN_MAP: Record<string, number> = {
  i: 1,
  ii: 2,
  iii: 3,
  iv: 4,
  v: 5,
  vi: 6,
  vii: 7,
  viii: 8,
  ix: 9,
  x: 10,
  xi: 11,
  xii: 12,
};

/**
 * Returns a numeric school-level rank for a class/batch name:
 * Playgroup/Pre-KG = 0, Nursery = 1, LKG = 2, UKG = 3, Class 1..12 = 11..22, unknown = 100000.
 */
export function getClassRank(name: string): number {
  const normalized = name.replace(/\./g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!normalized) return UNKNOWN_CLASS_RANK;

  if (/^(?:play\s*group|play\s*school|pre\s*-?\s*kg)\b/.test(normalized)) return 0;
  if (/^nursery\b/.test(normalized)) return 1;
  if (/^(?:l\s*k\s*g|lower\s*kg)\b/.test(normalized)) return 2;
  if (/^(?:u\s*k\s*g|upper\s*kg)\b/.test(normalized)) return 3;

  const numMatch = normalized.match(
    /^(?:(?:class|std|standard|grade|year)\s*)?(\d{1,2})(?:st|nd|rd|th)?(?:\b|\s|$)/,
  );
  if (numMatch) {
    const n = Number(numMatch[1]);
    if (n >= 1 && n <= 12) return 10 + n;
  }

  const romanMatch = normalized.match(
    /^(?:(?:class|std|standard|grade|year)\s+)?(xii|xi|x|ix|viii|vii|vi|v|iv|iii|ii|i)(?:\b|\s|$)/,
  );
  if (romanMatch) {
    const n = ROMAN_MAP[romanMatch[1]];
    if (n) return 10 + n;
  }

  return UNKNOWN_CLASS_RANK;
}

function parseTimingMinutes(timing?: string): number {
  if (!timing) return Number.MAX_SAFE_INTEGER;
  const match = timing.trim().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!match) return Number.MAX_SAFE_INTEGER;

  let hours = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3]?.toLowerCase();

  if (meridiem === 'pm' && hours < 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;

  return hours * 60 + minutes;
}

export function compareClasses(a: ClassLike, b: ClassLike): number {
  const rankDiff = getClassRank(a.name) - getClassRank(b.name);
  if (rankDiff !== 0) return rankDiff;

  const timeA = parseTimingMinutes(a.timing);
  const timeB = parseTimingMinutes(b.timing);
  if (timeA !== timeB) return timeA - timeB;

  return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
}

function normalizeStudentName(name: string): string {
  return name.replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
}

export function compareStudentNames(aName: string, bName: string): number {
  return normalizeStudentName(aName).localeCompare(normalizeStudentName(bName), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export function compareStudents(
  a: Student,
  b: Student,
  batchMap: Map<string, ClassLike | string>,
): number {
  const rawA = batchMap.get(a.batchId);
  const rawB = batchMap.get(b.batchId);
  const classA: ClassLike = typeof rawA === 'string' ? { name: rawA } : (rawA ?? { name: '' });
  const classB: ClassLike = typeof rawB === 'string' ? { name: rawB } : (rawB ?? { name: '' });

  const classDiff = compareClasses(classA, classB);
  if (classDiff !== 0) return classDiff;

  return compareStudentNames(a.name, b.name);
}
