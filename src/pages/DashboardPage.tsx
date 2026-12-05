import {
  AlertTriangle,
  ArrowRight,
  BarChart2,
  CalendarOff,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileSpreadsheet,
  Phone,
  Receipt,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { exportAll } from '../storage/db';
import type { AttendanceRecord, Batch, Holiday, MonthlyFeeDoc, Student } from '../types/attendance';
import { getLowAttendanceStudents } from '../utils/attendanceStats';
import {
  getAbsentTodayGrouped,
  getConsecutiveAbsences,
  getDaysSinceBackup,
  getLastBackupIso,
  getMonthAtAGlance,
  getTodaySummaryCounts,
  recordLastBackupIso,
} from '../utils/dashboardStats';
import { getTodayIsoDate } from '../utils/dateUtils';
import { getFeeTotals, resolveMonthFeeRows } from '../utils/feeUtils';
import { triggerBlobDownload } from '../utils/registerExcel';
import { getHolidayForBatchDate, isStudentActiveOnDate } from '../utils/studentFilters';

interface DashboardPageProps {
  batches: Batch[];
  students: Student[];
  records: AttendanceRecord[];
  holidays?: Holiday[];
  currentMonthFees?: MonthlyFeeDoc;
  threshold: number;
  onTakeAttendance: (batchId: string) => void;
  onGoToBatches: () => void;
  onGoToRecords: () => void;
  onGoToAttendance: () => void;
  onGoToStudents: () => void;
  onOpenFees: () => void;
  onOpenExport: () => void;
}

export function DashboardPage({
  batches,
  students,
  records,
  holidays = [],
  currentMonthFees,
  threshold,
  onTakeAttendance,
  onGoToBatches,
  onGoToRecords,
  onGoToAttendance,
  onGoToStudents,
  onOpenFees,
  onOpenExport,
}: DashboardPageProps) {
  const today = getTodayIsoDate();
  const [todayYear, todayMonth] = today.split('-').map(Number);
  const monthPrefix = today.slice(0, 7);

  const [showAllAbsent, setShowAllAbsent] = useState(false);
  const [showAllStreaks, setShowAllStreaks] = useState(false);
  const [lastBackupIso, setLastBackupIso] = useState<string | null>(() => getLastBackupIso());
  const [backingUp, setBackingUp] = useState(false);

  const todayRecords = records.filter((r) => r.date === today);
  const markedBatchIds = new Set(todayRecords.map((r) => r.batchId));
  const topLowAttendance = getLowAttendanceStudents(
    students,
    records,
    threshold,
    undefined,
    holidays,
    batches,
  ).slice(0, 3);
  const batchMap = new Map(batches.map((b) => [b.id, b.name]));

  const summaryCounts = useMemo(
    () => getTodaySummaryCounts(students, records, today, holidays),
    [students, records, today, holidays],
  );

  const absentGroups = useMemo(
    () => getAbsentTodayGrouped(batches, students, records, today, holidays),
    [batches, students, records, today, holidays],
  );

  const consecutiveAbsences = useMemo(
    () => getConsecutiveAbsences(batches, students, records, monthPrefix, holidays),
    [batches, students, records, monthPrefix, holidays],
  );

  const monthGlance = useMemo(
    () => getMonthAtAGlance(students, records, todayYear, todayMonth, holidays),
    [students, records, todayYear, todayMonth, holidays],
  );

  const feeTotals = useMemo(
    () => getFeeTotals(resolveMonthFeeRows(batches, students, currentMonthFees, monthPrefix)),
    [batches, students, currentMonthFees, monthPrefix],
  );

  const backupStatus = getDaysSinceBackup(lastBackupIso);

  const totalAbsentToday = absentGroups.reduce((sum, g) => sum + g.students.length, 0);
  const visibleAbsentGroups = useMemo(() => {
    if (showAllAbsent || totalAbsentToday <= 5) return absentGroups;
    const limited: typeof absentGroups = [];
    let count = 0;
    for (const group of absentGroups) {
      if (count >= 5) break;
      const take = group.students.slice(0, 5 - count);
      limited.push({ batch: group.batch, students: take });
      count += take.length;
    }
    return limited;
  }, [absentGroups, showAllAbsent, totalAbsentToday]);

  const visibleStreaks = showAllStreaks ? consecutiveAbsences : consecutiveAbsences.slice(0, 5);

  const handleBackupNow = async () => {
    setBackingUp(true);
    try {
      const json = await exportAll();
      const filename = `ClassLedger_Backup_${today}.json`;
      const blob = new Blob([json], { type: 'application/json' });
      triggerBlobDownload(filename, blob);
      const nowIso = new Date().toISOString();
      recordLastBackupIso(nowIso);
      setLastBackupIso(nowIso);
    } finally {
      setBackingUp(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">Dashboard</h2>
        <span className="text-xs text-[var(--text-secondary)] tabular-nums">{today}</span>
      </div>

      <div className="space-y-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0">
        <div className="space-y-5 lg:col-span-6">
          {/* 1. Today's Summary */}
      <section aria-label="Today's summary" className="grid grid-cols-3 gap-2">
        <div className="glass rounded-2xl p-3">
          <p className="text-[11px] font-medium text-[var(--text-secondary)]">Present</p>
          <p className="mt-1 text-lg font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {summaryCounts.present}
          </p>
        </div>
        <div className="glass rounded-2xl p-3">
          <p className="text-[11px] font-medium text-[var(--text-secondary)]">Absent</p>
          <p className="mt-1 text-lg font-semibold text-red-600 dark:text-red-400 tabular-nums">
            {summaryCounts.absent}
          </p>
        </div>
        <div className="glass rounded-2xl p-3">
          <p className="text-[11px] font-medium text-[var(--text-secondary)]">Not marked</p>
          <p className="mt-1 text-lg font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
            {summaryCounts.notMarked}
          </p>
        </div>
      </section>

      {/* 2. Quick Actions */}
      <section aria-label="Quick actions" className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onGoToAttendance}
          className="glass tap-toggle flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-center text-[11px] font-semibold text-[var(--text-primary)]"
        >
          <UserCheck className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          <span>Take attendance</span>
        </button>
        <button
          type="button"
          onClick={onGoToStudents}
          className="glass tap-toggle flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-center text-[11px] font-semibold text-[var(--text-primary)]"
        >
          <UserPlus className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          <span>Add student</span>
        </button>
        <button
          type="button"
          onClick={onOpenExport}
          className="glass tap-toggle flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-center text-[11px] font-semibold text-[var(--text-primary)]"
        >
          <FileSpreadsheet className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          <span>Export register</span>
        </button>
      </section>

      {/* Dues This Month */}
      <button
        type="button"
        onClick={onOpenFees}
        className="glass tap-toggle flex w-full items-center justify-between gap-3 rounded-2xl p-4 text-left"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400">
            <Receipt className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--text-primary)]">Dues this month</p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)] tabular-nums">
              {feeTotals.unpaidCount} {feeTotals.unpaidCount === 1 ? 'student' : 'students'} unpaid · ₹
              {feeTotals.pending} pending
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400">
          <span>Fees</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </button>

      {/* 3. Existing Class Cards (unchanged look & behavior) */}
      <section className="space-y-3">
        {batches.length === 0 ? (
          <div className="glass rounded-2xl p-6 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">No batches set up yet</p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Create your first tuition batch to add students and take daily attendance.
            </p>
            <button
              type="button"
              onClick={onGoToBatches}
              className="tap-toggle mt-4 inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Create first batch
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {batches.map((batch) => {
              const isMarked = markedBatchIds.has(batch.id);
              const todayHoliday = getHolidayForBatchDate(holidays, today, batch.id);
              const studentCount = students.filter(
                (s) => s.batchId === batch.id && isStudentActiveOnDate(s, today),
              ).length;

              return (
                <div
                  key={batch.id}
                  className="glass flex items-center justify-between gap-3 rounded-2xl p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {batch.name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-secondary)] tabular-nums">
                      <span>{batch.timing}</span>
                      <span>
                        · {studentCount} {studentCount === 1 ? 'student' : 'students'}
                      </span>
                      {todayHoliday ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)]">
                          <CalendarOff className="h-3.5 w-3.5" />
                          No class today
                        </span>
                      ) : isMarked ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Marked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                          <Clock className="h-3.5 w-3.5" />
                          Not marked yet
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onTakeAttendance(batch.id)}
                    className={`tap-toggle inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold ${
                      isMarked || todayHoliday
                        ? 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    <span>
                      {todayHoliday ? 'View' : isMarked ? 'Edit' : 'Take attendance'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
        </div>

        <div className="space-y-5 lg:col-span-6">
      {/* 4. Absent Today */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <UserX className="h-4 w-4 text-red-600 dark:text-red-400" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Absent today</h2>
          </div>
          {totalAbsentToday > 5 && (
            <button
              type="button"
              onClick={() => setShowAllAbsent((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400"
            >
              <span>{showAllAbsent ? 'Show less' : `Show all (${totalAbsentToday})`}</span>
              {showAllAbsent ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {absentGroups.length === 0 ? (
          <div className="glass rounded-2xl p-4 text-sm text-[var(--text-secondary)]">
            No absences today.
          </div>
        ) : (
          <div className="space-y-2">
            {visibleAbsentGroups.map(({ batch, students: groupStudents }) => (
              <div
                key={batch.id}
                className="glass overflow-hidden rounded-2xl"
              >
                <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)]">
                  {batch.name}
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {groupStudents.map((student) => (
                    <div
                      key={student.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {student.name}
                      </span>
                      {student.parentPhone && (
                        <a
                          href={`tel:${student.parentPhone}`}
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          <span>Call parent</span>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Consecutive Absences */}
      {consecutiveAbsences.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Consecutive absences
            </h2>
            {consecutiveAbsences.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllStreaks((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400"
              >
                <span>
                  {showAllStreaks ? 'Show less' : `Show all (${consecutiveAbsences.length})`}
                </span>
                {showAllStreaks ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>

          <div className="glass divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl">
            {visibleStreaks.map(({ student, batchName, streakDays }) => (
              <div key={student.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {student.name}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">{batchName}</p>
                </div>
                <span className="shrink-0 rounded-lg bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800 tabular-nums dark:bg-red-950/60 dark:text-red-300">
                  {streakDays} days in a row
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. Existing Low Attendance Section (unchanged) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Low attendance (&lt; {threshold}%)
            </h2>
          </div>
          {topLowAttendance.length > 0 && (
            <button
              type="button"
              onClick={onGoToRecords}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400"
            >
              View all
            </button>
          )}
        </div>

        {topLowAttendance.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-sm text-[var(--text-secondary)]">
            No students below {threshold}% attendance.
          </div>
        ) : (
          <div className="glass divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl">
            {topLowAttendance.map(({ student, stats }) => (
              <div key={student.id} className="flex items-center justify-between gap-3 px-4 py-3">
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
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 7. This Month at a Glance */}
      <section className="glass space-y-2.5 rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <BarChart2 className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              This month at a glance
            </h2>
          </div>
          <span className="text-sm font-bold text-[var(--text-primary)] tabular-nums">
            {monthGlance.overallPercentage === null ? 'N/A' : `${monthGlance.overallPercentage}%`}
          </span>
        </div>

        {monthGlance.dailyBars.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No attendance marked this month yet.
          </p>
        ) : (
          <div className="grid grid-cols-7 gap-1.5 pt-1 sm:grid-cols-10">
            {monthGlance.dailyBars.map((bar) => (
              <div
                key={bar.date}
                title={`${bar.date}: ${bar.percentage}% (${bar.present}/${bar.total})`}
                className="flex flex-col items-center gap-1"
              >
                <div className="flex h-14 w-full items-end overflow-hidden rounded-md bg-[var(--bg-subtle)]">
                  <div
                    style={{ height: `${Math.max(8, bar.percentage)}%` }}
                    className={`w-full rounded-t-md ${
                      bar.percentage >= threshold
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-amber-500 dark:bg-amber-400'
                    }`}
                  />
                </div>
                <span className="text-[10px] font-medium text-[var(--text-secondary)] tabular-nums">
                  {bar.dayLabel}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 8. Backup Reminder */}
      <section
        className={`flex items-center justify-between gap-3 rounded-2xl p-4 ${
          backupStatus.isOverdue
            ? 'border border-amber-300 bg-amber-50/90 dark:border-amber-900/60 dark:bg-amber-950/55'
            : 'glass'
        }`}
      >
        <div className="min-w-0">
          <p
            className={`text-sm font-semibold ${
              backupStatus.isOverdue
                ? 'text-amber-900 dark:text-amber-200'
                : 'text-[var(--text-primary)]'
            }`}
          >
            {backupStatus.label}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Keep a local JSON copy of your classes and records.
          </p>
        </div>

        <button
          type="button"
          disabled={backingUp}
          onClick={() => void handleBackupNow()}
          className="tap-toggle inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{backingUp ? 'Saving…' : 'Back up now'}</span>
        </button>
      </section>
        </div>
      </div>
    </div>
  );
}
