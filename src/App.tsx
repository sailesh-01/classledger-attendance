import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AlertCircle, RefreshCw, WifiOff, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BottomNav, type AppRoute } from './components/BottomNav';
import { ExportModal } from './components/ExportModal';
import { Header } from './components/Header';
import { SettingsModal } from './components/SettingsModal';
import { StudyBackground } from './components/StudyBackground';
import { auth } from './firebase';
import { useAttendanceMarking } from './hooks/useAttendanceMarking';
import { usePwaStatus } from './hooks/usePwaStatus';
import { useTheme } from './hooks/useTheme';
import { AttendancePage } from './pages/AttendancePage';
import { BatchesPage } from './pages/BatchesPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { RecordsPage } from './pages/RecordsPage';
import { StudentsPage } from './pages/StudentsPage';
import {
  createBatch,
  createStudent,
  deleteBatch,
  deleteStudent,
  getBatches,
  getStudents,
  getTheme,
  getThreshold,
  setTheme as persistTheme,
  setThreshold as persistThreshold,
  updateBatch,
  updateStudent,
} from './storage/db';
import type { Batch, Student, ThemeMode, Weekday } from './types/attendance';

const THEME_CYCLE: ThemeMode[] = ['system', 'light', 'dark'];
const VALID_ROUTES = new Set<AppRoute>(['dashboard', 'students', 'batches', 'attendance', 'records']);

function readRouteFromHash(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase() as AppRoute;
  return VALID_ROUTES.has(hash) ? hash : 'dashboard';
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(auth));

  const [route, setRoute] = useState<AppRoute>(() => readRouteFromHash());
  const [batches, setBatches] = useState<Batch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => getTheme());
  const [threshold, setThresholdState] = useState<number>(() => getThreshold());
  const [pendingRoute, setPendingRoute] = useState<AppRoute | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);

  useTheme(theme);

  const { isOnline, needRefresh, refreshApp, dismissRefresh } = usePwaStatus();
  const attendance = useAttendanceMarking(batches, students);
  const { reloadRecords } = attendance;

  const loadAllData = useCallback(async () => {
    setDataLoading(true);
    setNetworkError(null);
    try {
      const [nextBatches, nextStudents] = await Promise.all([
        getBatches(),
        getStudents(),
        reloadRecords(),
      ]);
      setBatches(nextBatches);
      setStudents(nextStudents);
    } catch (err) {
      setNetworkError(
        err instanceof Error ? err.message : 'Failed to load data from Firestore.',
      );
    } finally {
      setDataLoading(false);
    }
  }, [reloadRecords]);

  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      if (nextUser) {
        void loadAllData();
      } else {
        setBatches([]);
        setStudents([]);
        setIsSettingsOpen(false);
      }
    });
    return () => unsubscribe();
  }, [loadAllData]);

  useEffect(() => {
    const onHashChange = () => setRoute(readRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const commitNavigation = (next: AppRoute) => {
    window.location.hash = `#/${next}`;
    setRoute(next);
  };

  const navigate = (next: AppRoute) => {
    if (next === route) return;
    if (route === 'attendance' && attendance.isDirty) {
      setPendingRoute(next);
      return;
    }
    commitNavigation(next);
  };

  const cycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(theme);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    setTheme(next);
    persistTheme(next);
  };

  const refreshBatchesAndStudents = async () => {
    const [nextBatches, nextStudents] = await Promise.all([getBatches(), getStudents()]);
    setBatches(nextBatches);
    setStudents(nextStudents);
  };

  const runMutation = async (fn: () => Promise<void>) => {
    setNetworkError(null);
    try {
      await fn();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Network error.';
      setNetworkError(message);
      throw err;
    }
  };

  const handleAddBatch = (input: { name: string; timing: string; days: Weekday[] }) =>
    runMutation(async () => {
      await createBatch(input);
      await refreshBatchesAndStudents();
    });

  const handleUpdateBatch = (
    id: string,
    input: { name: string; timing: string; days: Weekday[] },
  ) =>
    runMutation(async () => {
      await updateBatch(id, input);
      await refreshBatchesAndStudents();
    });

  const handleDeleteBatch = (id: string) =>
    runMutation(async () => {
      await deleteBatch(id);
      await refreshBatchesAndStudents();
    });

  const handleAddStudent = (input: {
    name: string;
    phone: string;
    parentPhone: string;
    batchId: string;
  }) =>
    runMutation(async () => {
      await createStudent(input);
      await refreshBatchesAndStudents();
    });

  const handleUpdateStudent = (
    id: string,
    input: { name: string; phone: string; parentPhone: string; batchId: string },
  ) =>
    runMutation(async () => {
      await updateStudent(id, input);
      await refreshBatchesAndStudents();
    });

  const handleDeleteStudent = (id: string) =>
    runMutation(async () => {
      await deleteStudent(id);
      await refreshBatchesAndStudents();
    });

  const handleTakeAttendanceFromDashboard = (batchId: string) => {
    attendance.changeBatch(batchId);
    commitNavigation('attendance');
  };

  const handleThresholdChange = (next: number) => {
    setThresholdState(next);
    persistThreshold(next);
  };

  const handleSignOut = async () => {
    setIsSettingsOpen(false);
    if (auth) await signOut(auth);
  };

  if (authLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-secondary)]">
        Checking session…
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="relative min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StudyBackground />
      <Header
        theme={theme}
        onCycleTheme={cycleTheme}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <main className="relative mx-auto max-w-2xl px-4 pb-24 pt-5">
        {!isOnline && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>Offline – changes will sync later</span>
          </div>
        )}

        {networkError && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{networkError}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void loadAllData()}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Retry</span>
              </button>
              <button
                type="button"
                onClick={() => setNetworkError(null)}
                aria-label="Dismiss error"
                className="p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {dataLoading ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
            Loading your classes and attendance…
          </div>
        ) : (
          <div key={route} className="page-enter">
            {route === 'dashboard' && (
              <DashboardPage
                batches={batches}
                students={students}
                records={attendance.records}
                threshold={threshold}
                onTakeAttendance={handleTakeAttendanceFromDashboard}
                onGoToBatches={() => navigate('batches')}
                onGoToRecords={() => navigate('records')}
                onGoToAttendance={() => navigate('attendance')}
                onGoToStudents={() => navigate('students')}
                onOpenExport={() => setIsExportOpen(true)}
              />
            )}

            {route === 'attendance' && (
              <AttendancePage
                batches={batches}
                selectedDate={attendance.selectedDate}
                onChangeDate={attendance.changeDate}
                effectiveBatchId={attendance.effectiveBatchId}
                onChangeBatch={attendance.changeBatch}
                showAllBatches={attendance.showAllBatches}
                onToggleShowAllBatches={attendance.setShowAllBatches}
                scheduledBatches={attendance.scheduledBatches}
                otherBatches={attendance.otherBatches}
                availableBatches={attendance.availableBatches}
                batchStudents={attendance.batchStudents}
                existingRecord={attendance.existingRecord}
                isAlreadyMarked={attendance.isAlreadyMarked}
                draftEntries={attendance.draftEntries}
                summary={attendance.summary}
                isDirty={attendance.isDirty}
                isFutureDate={attendance.isFutureDate}
                savedNotice={attendance.savedNotice}
                saving={attendance.saving}
                saveError={attendance.saveError}
                onToggleStudent={attendance.toggleStudent}
                onMarkAllPresent={attendance.markAllPresent}
                onMarkAllAbsent={attendance.markAllAbsent}
                onSave={attendance.save}
                onGoToStudents={() => navigate('students')}
                onGoToBatches={() => navigate('batches')}
              />
            )}

            {route === 'records' && (
              <RecordsPage
                batches={batches}
                students={students}
                records={attendance.records}
                threshold={threshold}
                onChangeThreshold={handleThresholdChange}
                onGoToAttendance={() => navigate('attendance')}
                onGoToBatches={() => navigate('batches')}
                onOpenExport={() => setIsExportOpen(true)}
              />
            )}

            {route === 'batches' && (
              <BatchesPage
                batches={batches}
                students={students}
                onAddBatch={handleAddBatch}
                onUpdateBatch={handleUpdateBatch}
                onDeleteBatch={handleDeleteBatch}
                onSwitchToStudents={() => navigate('students')}
              />
            )}

            {route === 'students' && (
              <StudentsPage
                batches={batches}
                students={students}
                onAddStudent={handleAddStudent}
                onUpdateStudent={handleUpdateStudent}
                onDeleteStudent={handleDeleteStudent}
                onSwitchToBatches={() => navigate('batches')}
              />
            )}
          </div>
        )}
      </main>

      <BottomNav activeRoute={route} onNavigate={navigate} />

      <SettingsModal
        isOpen={isSettingsOpen}
        userEmail={user.email}
        onClose={() => setIsSettingsOpen(false)}
        onOpenExport={() => setIsExportOpen(true)}
        onDataRestored={loadAllData}
        onSignOut={handleSignOut}
      />

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        batches={batches}
        students={students}
        records={attendance.records}
      />

      {needRefresh && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-[calc(70px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center justify-between gap-2 rounded-xl border border-blue-600/40 bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-lg"
        >
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            New version available – Refresh
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void refreshApp()}
              className="h-8 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white dark:bg-blue-600"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={dismissRefresh}
              aria-label="Dismiss update notice"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {pendingRoute && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-dialog-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <h3 id="unsaved-dialog-title" className="text-base font-semibold text-[var(--text-primary)]">
              Unsaved attendance changes
            </h3>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              You have unsaved changes on this attendance sheet. Leave without saving?
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPendingRoute(null)}
                className="h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--text-primary)]"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingRoute;
                  attendance.discardUnsavedChanges();
                  setPendingRoute(null);
                  commitNavigation(target);
                }}
                className="h-11 rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-700"
              >
                Discard & leave
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
