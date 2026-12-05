import { AlertTriangle, Download, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DatePickerField } from '../components/DatePickerField';
import { ModalPortal } from '../components/ModalPortal';
import { MonthPickerField } from '../components/MonthPickerField';
import type { AttendanceRecord, Batch, Holiday, Student } from '../types/attendance';
import {
  type DateRange,
  getBatchStats,
  getLowAttendanceStudents,
  getMonthMatrix,
  getOverallStats,
  getStudentAbsentDates,
  getStudentStats,
} from '../utils/attendanceStats';
import { getCurrentMonthValue, getMonthDateRange } from '../utils/dateUtils';
import { compareStudents } from '../utils/classOrder';
import { isStudentActiveInRange } from '../utils/studentFilters';

interface RecordsPageProps {
  batches: Batch[];
  students: Student[];
  records: AttendanceRecord[];
  holidays?: Holiday[];
  threshold: number;
  onChangeThreshold: (threshold: number) => void;
  onGoToAttendance: () => void;
  onGoToBatches: () => void;
  onOpenExport: () => void;
}

export function RecordsPage({
  batches,
  students,
  records,
  holidays = [],
  threshold,
  onChangeThreshold,
  onGoToAttendance,
  onGoToBatches,
  onOpenExport,
}: RecordsPageProps) {
  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [studentFilter, setStudentFilter] = useState<string>('all');
  const [monthValue, setMonthValue] = useState<string>(() => getCurrentMonthValue());
  const [useCustomRange, setUseCustomRange] = useState(false);
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [detailStudentId, setDetailStudentId] = useState<string | null>(null);

  const { year, month, startDate: monthStart, endDate: monthEnd } = useMemo(
    () => getMonthDateRange(monthValue),
    [monthValue],
  );

  const activeRange: DateRange = useMemo(
    () =>
      useCustomRange
        ? { startDate: customStart || undefined, endDate: customEnd || undefined }
        : { startDate: monthStart, endDate: monthEnd },
    [useCustomRange, customStart, customEnd, monthStart, monthEnd],
  );

  const scopedRecords = useMemo(
    () => (batchFilter === 'all' ? records : records.filter((r) => r.batchId === batchFilter)),
    [records, batchFilter],
  );

  const batchObjMap = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);

  const scopedStudents = useMemo(() => {
    return students
      .filter((s) => (batchFilter === 'all' ? true : s.batchId === batchFilter))
      .filter((s) => (studentFilter === 'all' ? true : s.id === studentFilter))
      .filter((s) => isStudentActiveInRange(s, activeRange.startDate, activeRange.endDate))
      .sort((a, b) => compareStudents(a, b, batchObjMap));
  }, [students, batchFilter, studentFilter, activeRange.startDate, activeRange.endDate, batchObjMap]);

  const studentIds = useMemo(() => scopedStudents.map((s) => s.id), [scopedStudents]);

  const studentBatchMap = useMemo(
    () => new Map(students.map((s) => [s.id, s.batchId])),
    [students],
  );

  const overallStats = useMemo(
    () => getOverallStats(scopedRecords, studentIds, activeRange, holidays),
    [scopedRecords, studentIds, activeRange, holidays],
  );

  const lowAttendanceList = useMemo(
    () =>
      getLowAttendanceStudents(
        scopedStudents,
        scopedRecords,
        threshold,
        activeRange,
        holidays,
        batches,
      ),
    [scopedStudents, scopedRecords, threshold, activeRange, holidays, batches],
  );

  const selectedBatchStats = useMemo(
    () =>
      batchFilter === 'all'
        ? null
        : getBatchStats(batchFilter, scopedRecords, activeRange, holidays),
    [batchFilter, scopedRecords, activeRange, holidays],
  );

  const matrix = useMemo(
    () => getMonthMatrix(studentIds, scopedRecords, year, month, holidays, studentBatchMap),
    [studentIds, scopedRecords, year, month, holidays, studentBatchMap],
  );

  const detailStudent = useMemo(
    () => students.find((s) => s.id === detailStudentId) ?? null,
    [students, detailStudentId],
  );

  const detailStats = useMemo(
    () =>
      detailStudent
        ? getStudentStats(detailStudent.id, records, activeRange, holidays, detailStudent)
        : null,
    [detailStudent, records, activeRange, holidays],
  );

  const detailAbsentDates = useMemo(
    () =>
      detailStudent
        ? getStudentAbsentDates(detailStudent.id, records, activeRange, holidays)
        : [],
    [detailStudent, records, activeRange, holidays],
  );

  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b.name])), [batches]);

  if (batches.length === 0) {
    return (
      <section className="glass rounded-2xl p-6 text-center">
        <p className="text-sm font-medium text-[var(--text-primary)]">No batches yet</p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Create a batch and add students to start tracking attendance records.
        </p>
        <button
          type="button"
          onClick={onGoToBatches}
          className="tap-toggle mt-4 inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          Create first batch
        </button>
      </section>
    );
  }

  if (records.length === 0) {
    return (
      <section className="glass rounded-2xl p-6 text-center">
        <p className="text-sm font-medium text-[var(--text-primary)]">No attendance records yet</p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Mark your first class session to see percentages, monthly grids, and exports here.
        </p>
        <button
          type="button"
          onClick={onGoToAttendance}
          className="tap-toggle mt-4 inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          Take attendance
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Summary Cards */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="glass rounded-2xl p-3.5">
          <p className="text-xs text-[var(--text-secondary)]">Overall %</p>
          <p className="mt-1 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
            {overallStats.percentage === null ? 'N/A' : `${overallStats.percentage}%`}
          </p>
        </div>

        <div className="glass rounded-2xl p-3.5">
          <p className="text-xs text-[var(--text-secondary)]">Classes marked</p>
          <p className="mt-1 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
            {overallStats.totalClassesMarked}
          </p>
        </div>

        <div className="glass rounded-2xl p-3.5">
          <p className="text-xs text-[var(--text-secondary)]">Below {threshold}%</p>
          <p
            className={`mt-1 text-xl font-semibold tabular-nums ${
              lowAttendanceList.length > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-[var(--text-primary)]'
            }`}
          >
            {lowAttendanceList.length}
          </p>
        </div>
      </section>

      {/* Filters */}
      <section className="glass space-y-3 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Filters</h2>
          <button
            type="button"
            onClick={() => setUseCustomRange((v) => !v)}
            className="h-9 rounded-lg px-2 text-xs font-semibold text-blue-600 dark:text-blue-400"
          >
            {useCustomRange ? 'Use month picker' : 'Custom date range'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <select
            aria-label="Filter by batch"
            value={batchFilter}
            onChange={(e) => {
              setBatchFilter(e.target.value);
              setStudentFilter('all');
            }}
            className="h-12 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)]"
          >
            <option value="all">All batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by student"
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            className="h-12 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)]"
          >
            <option value="all">All students</option>
            {students
              .filter((s) => (batchFilter === 'all' ? true : s.batchId === batchFilter))
              .sort((a, b) => compareStudents(a, b, batchObjMap))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </div>

        {!useCustomRange ? (
          <div>
            <label htmlFor="month-picker" className="mb-1 block text-xs text-[var(--text-secondary)]">
              Month
            </label>
            <MonthPickerField
              id="month-picker"
              label="Month"
              value={monthValue}
              onChange={setMonthValue}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="custom-start" className="mb-1 block text-xs text-[var(--text-secondary)]">
                From
              </label>
              <DatePickerField
                id="custom-start"
                label="From date"
                value={customStart}
                onChange={setCustomStart}
                heightClass="h-12"
              />
            </div>
            <div>
              <label htmlFor="custom-end" className="mb-1 block text-xs text-[var(--text-secondary)]">
                To
              </label>
              <DatePickerField
                id="custom-end"
                label="To date"
                value={customEnd}
                onChange={setCustomEnd}
                heightClass="h-12"
              />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onOpenExport}
          className="tap-toggle inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Download className="h-4 w-4" />
          <span>Export Excel (.xlsx) or CSV</span>
        </button>

        {selectedBatchStats && (
          <p className="text-xs text-[var(--text-secondary)] tabular-nums">
            Batch average: <strong className="text-[var(--text-primary)]">{selectedBatchStats.percentage === null ? 'N/A' : `${selectedBatchStats.percentage}%`}</strong> ({selectedBatchStats.totalMarkedDays} classes)
          </p>
        )}
      </section>

      {/* Monthly Day-by-Day Grid */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Monthly Attendance Grid ({monthValue})
          </h2>
          <span className="text-xs text-[var(--text-secondary)]">Tap a student for details</span>
        </div>

        {scopedStudents.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-sm text-[var(--text-secondary)]">
            No students in this filter.
          </div>
        ) : (
          <div className="surface-row flex overflow-hidden rounded-2xl border text-xs">
            {/* Fixed Student Name Column (outside horizontal scroll so it never disappears on mobile) */}
            <div className="w-[128px] shrink-0 border-r border-[var(--border-hairline)] sm:w-[152px]">
              <div className="flex h-10 items-center border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 font-semibold text-[var(--text-primary)]">
                Student
              </div>
              {scopedStudents.map((student) => (
                <div
                  key={student.id}
                  className="flex h-10 items-center border-b border-[var(--border-hairline)] px-3 last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => setDetailStudentId(student.id)}
                    className="w-full truncate text-left font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {student.name}
                  </button>
                </div>
              ))}
            </div>

            {/* Horizontally Scrollable % and Day Grid */}
            <div className="themed-scroll flex-1 overflow-x-auto">
              <div className="w-max min-w-full">
                <div className="flex h-10 items-center border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                  <div className="w-14 shrink-0 px-2 text-right font-semibold text-[var(--text-secondary)]">
                    %
                  </div>
                  {matrix.days.map((day) => (
                    <div
                      key={day}
                      className="w-8 shrink-0 text-center font-medium text-[var(--text-secondary)] tabular-nums"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                {scopedStudents.map((student) => {
                  const stats = getStudentStats(
                    student.id,
                    scopedRecords,
                    activeRange,
                    holidays,
                    student,
                  );
                  const isLow = stats.percentage !== null && stats.percentage < threshold;
                  const row = matrix.rows[student.id] ?? {};
                  return (
                    <div
                      key={student.id}
                      className="flex h-10 items-center border-b border-[var(--border-hairline)] last:border-b-0"
                    >
                      <div
                        className={`w-14 shrink-0 px-2 text-right font-semibold tabular-nums ${
                          stats.percentage === null
                            ? 'text-[var(--text-secondary)]'
                            : isLow
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {stats.percentage === null ? 'N/A' : `${stats.percentage}%`}
                      </div>
                      {matrix.days.map((day) => {
                        const cell = row[day] ?? '-';
                        const cellClass =
                          cell === 'P'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            : cell === 'A'
                              ? 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300'
                              : cell === 'H'
                                ? 'bg-slate-200 text-slate-700 dark:bg-slate-700/70 dark:text-slate-300'
                                : 'text-[var(--text-secondary)]';
                        return (
                          <div key={day} className="flex w-8 shrink-0 justify-center tabular-nums">
                            <span
                              className={`inline-flex h-6 w-6 items-center justify-center rounded font-semibold ${cellClass}`}
                            >
                              {cell}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Low Attendance List & Threshold Setting */}
      <section className="glass space-y-3 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Low attendance</h2>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="threshold-setting" className="text-xs text-[var(--text-secondary)]">
              Threshold
            </label>
            <input
              id="threshold-setting"
              type="number"
              min={1}
              max={100}
              value={threshold}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (Number.isFinite(val) && val >= 1 && val <= 100) {
                  onChangeThreshold(val);
                }
              }}
              className="h-9 w-16 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 text-center text-xs font-semibold text-[var(--text-primary)] tabular-nums"
            />
            <span className="text-xs text-[var(--text-secondary)]">%</span>
          </div>
        </div>

        {lowAttendanceList.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            No students below {threshold}% in this range.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)]">
            {lowAttendanceList.map(({ student, stats }) => (
              <button
                key={student.id}
                type="button"
                onClick={() => setDetailStudentId(student.id)}
                className="flex w-full items-center justify-between gap-3 py-2.5 text-left"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {student.name}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                    {batchMap.get(student.batchId) ?? ''} · {stats.absentCount} absent
                  </p>
                </div>
                <span className="rounded-lg bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800 tabular-nums dark:bg-red-950/60 dark:text-red-300">
                  {stats.percentage}%
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Student Detail Modal */}
      {detailStudent && detailStats && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-detail-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 pb-[max(72px,env(safe-area-inset-bottom))] sm:p-4"
          >
            <div className="glass-strong w-full max-w-md rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 id="student-detail-title" className="text-base font-semibold text-[var(--text-primary)]">
                    {detailStudent.name}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {batchMap.get(detailStudent.batchId) ?? ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailStudentId(null)}
                  aria-label="Close student detail"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-[var(--bg-subtle)] p-3 text-center">
                  <p className="text-[11px] text-[var(--text-secondary)]">Attendance</p>
                  <p className="mt-0.5 text-base font-bold text-[var(--text-primary)] tabular-nums">
                    {detailStats.percentage === null ? 'N/A' : `${detailStats.percentage}%`}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--bg-subtle)] p-3 text-center">
                  <p className="text-[11px] text-[var(--text-secondary)]">Present</p>
                  <p className="mt-0.5 text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {detailStats.presentCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--bg-subtle)] p-3 text-center">
                  <p className="text-[11px] text-[var(--text-secondary)]">Absent</p>
                  <p className="mt-0.5 text-base font-bold text-red-600 dark:text-red-400 tabular-nums">
                    {detailStats.absentCount}
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">Absent dates</p>
                {detailAbsentDates.length === 0 ? (
                  <p className="mt-1.5 text-sm text-[var(--text-secondary)]">No absences in this range.</p>
                ) : (
                  <ul className="mt-2 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                    {detailAbsentDates.map((d) => (
                      <li
                        key={d}
                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-800 tabular-nums dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                      >
                        {d}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
