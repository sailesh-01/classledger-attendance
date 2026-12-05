import { describe, expect, it } from 'vitest';
import type { Student } from '../types/attendance';
import { compareClasses, compareStudents, getClassRank } from './classOrder';

describe('classOrder', () => {
  it('assigns ranks for pre-primary, numbered 1..12, roman numerals, and unknown names', () => {
    expect(getClassRank('Playgroup')).toBe(0);
    expect(getClassRank('Play school')).toBe(0);
    expect(getClassRank('Pre-KG')).toBe(0);
    expect(getClassRank('Nursery')).toBe(1);
    expect(getClassRank('L.K.G')).toBe(2);
    expect(getClassRank('L. K. G.')).toBe(2);
    expect(getClassRank('U.K.G')).toBe(3);
    expect(getClassRank('Class 1')).toBe(11);
    expect(getClassRank('Std 5')).toBe(15);
    expect(getClassRank('Standard 5')).toBe(15);
    expect(getClassRank('Grade 5')).toBe(15);
    expect(getClassRank('5th')).toBe(15);
    expect(getClassRank('5')).toBe(15);
    expect(getClassRank('V')).toBe(15);
    expect(getClassRank('Class XII')).toBe(22);
    expect(getClassRank('Robotics Club')).toBeGreaterThan(100);
  });

  it('sorts Playgroup < LKG < UKG < Class 1 < Class 2 < Class 10 < Class 12 < unknown', () => {
    const input = [
      { name: 'Art Workshop', timing: '6 PM' },
      { name: 'Class 10', timing: '5 PM' },
      { name: 'Class 2', timing: '4 PM' },
      { name: 'UKG', timing: '10 AM' },
      { name: 'Class 12', timing: '6 PM' },
      { name: 'Playgroup', timing: '9 AM' },
      { name: 'Class 1', timing: '3 PM' },
      { name: 'L.K.G', timing: '9:30 AM' },
      { name: 'Abacus', timing: '5 PM' },
    ];

    expect(input.sort(compareClasses).map((c) => c.name)).toEqual([
      'Playgroup',
      'L.K.G',
      'UKG',
      'Class 1',
      'Class 2',
      'Class 10',
      'Class 12',
      'Abacus',
      'Art Workshop',
    ]);
  });

  it('breaks ties between batches of the same class by timing (earlier first)', () => {
    const batches = [
      { name: 'Class 5', timing: '5:30 PM' },
      { name: 'Class 5', timing: '9:00 AM' },
      { name: 'Class 5', timing: '4:00 PM' },
    ];

    expect(batches.sort(compareClasses).map((b) => b.timing)).toEqual([
      '9:00 AM',
      '4:00 PM',
      '5:30 PM',
    ]);
  });

  it('sorts students by class rank first and then normalized student name', () => {
    const batchMap = new Map([
      ['b10', { name: 'Class 10', timing: '5 PM' }],
      ['b2', { name: 'Class 2', timing: '4 PM' }],
      ['blkg', { name: 'LKG', timing: '9 AM' }],
    ]);

    const students: Student[] = [
      { id: '1', name: 'Zara', phone: '', parentPhone: '', batchId: 'b10', createdAt: '' },
      { id: '2', name: 'A. K. Bala', phone: '', parentPhone: '', batchId: 'b2', createdAt: '' },
      { id: '3', name: 'a k arun', phone: '', parentPhone: '', batchId: 'b2', createdAt: '' },
      { id: '4', name: 'Diya', phone: '', parentPhone: '', batchId: 'blkg', createdAt: '' },
    ];

    expect([...students].sort((a, b) => compareStudents(a, b, batchMap)).map((s) => s.id)).toEqual([
      '4',
      '3',
      '2',
      '1',
    ]);
  });
});
