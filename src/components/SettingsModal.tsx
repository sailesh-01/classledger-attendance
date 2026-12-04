import { AlertTriangle, Download, FileSpreadsheet, LogOut, Smartphone, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { exportAll, importAll, validateSnapshot } from '../storage/db';
import { recordLastBackupIso } from '../utils/dashboardStats';
import { getTodayIsoDate } from '../utils/dateUtils';
import { triggerBlobDownload } from '../utils/registerExcel';

const MAX_BACKUP_BYTES = 10 * 1024 * 1024; // 10 MB safety limit

interface SettingsModalProps {
  isOpen: boolean;
  userEmail: string | null;
  reduceEffects: boolean;
  onToggleReduceEffects: (enabled: boolean) => void;
  onClose: () => void;
  onOpenExport: () => void;
  onDataRestored: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsModal({
  isOpen,
  userEmail,
  reduceEffects,
  onToggleReduceEffects,
  onClose,
  onOpenExport,
  onDataRestored,
  onSignOut,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<{
    rawJson: string;
    summary: { students: number; batches: number; records: number };
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const { canInstall, isIosSafari, promptInstall } = usePwaInstall();

  if (!isOpen) return null;

  const handleBackupDownload = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const json = await exportAll();
      const filename = `ClassLedger_Backup_${getTodayIsoDate()}.json`;
      const blob = new Blob([json], { type: 'application/json' });
      triggerBlobDownload(filename, blob);
      recordLastBackupIso();
      setStatus({ type: 'ok', text: `Downloaded backup: ${filename}` });
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to export backup.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setStatus(null);
    setPendingImport(null);

    try {
      if (file.size > MAX_BACKUP_BYTES) {
        throw new Error('Backup file is too large (max 10 MB).');
      }
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const validated = validateSnapshot(parsed);
      setPendingImport({
        rawJson: text,
        summary: {
          students: validated.students.length,
          batches: validated.batches.length,
          records: validated.records.length,
        },
      });
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Invalid JSON backup file.',
      });
    } finally {
      event.target.value = '';
    }
  };

  const confirmRestore = async () => {
    if (!pendingImport) return;
    setBusy(true);
    setStatus(null);
    try {
      await importAll(pendingImport.rawJson);
      setPendingImport(null);
      await onDataRestored();
      setStatus({ type: 'ok', text: 'Backup imported into Firestore successfully.' });
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to import backup.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 pb-[max(72px,env(safe-area-inset-bottom))] sm:p-4"
    >
      <div className="glass-strong max-h-[82dvh] w-full max-w-md overflow-y-auto rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 id="settings-modal-title" className="text-base font-semibold text-[var(--text-primary)]">
              Settings · Backup & Account
            </h2>
            {userEmail && (
              <p className="text-xs text-[var(--text-secondary)]">{userEmail}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Attendance Register Export
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenExport();
              }}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:opacity-90"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <span>Export Excel (.xlsx) or CSV</span>
            </button>
          </div>

          <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              JSON Backup
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleBackupDownload}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Download className="h-4 w-4" />
              <span>{busy ? 'Working…' : 'Download JSON backup'}</span>
            </button>
          </div>

          <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Import from backup
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)] disabled:opacity-40"
            >
              <Upload className="h-4 w-4" />
              <span>Choose JSON backup file</span>
            </button>
          </div>

          {pendingImport && (
            <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm dark:border-amber-900/60 dark:bg-amber-950/40">
              <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Import into Firestore?</p>
                  <p className="mt-0.5 text-xs tabular-nums">
                    Found {pendingImport.summary.students} students, {pendingImport.summary.batches}{' '}
                    batches, and {pendingImport.summary.records} attendance records. Matching IDs
                    will be overwritten.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPendingImport(null)}
                  className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={confirmRestore}
                  className="h-10 rounded-lg bg-red-600 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40"
                >
                  {busy ? 'Importing…' : 'Confirm import'}
                </button>
              </div>
            </div>
          )}

          {status && (
            <p
              className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                status.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-300'
              }`}
            >
              {status.text}
            </p>
          )}

          <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Display
            </p>
            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3.5 py-2">
              <div>
                <span className="block text-sm font-medium text-[var(--text-primary)]">
                  Reduce effects
                </span>
                <span className="block text-[11px] text-[var(--text-secondary)]">
                  Use solid surfaces instead of blur
                </span>
              </div>
              <input
                type="checkbox"
                checked={reduceEffects}
                onChange={(e) => onToggleReduceEffects(e.target.checked)}
                className="h-5 w-5 accent-blue-700"
              />
            </label>
          </div>

          {(canInstall || isIosSafari) && (
            <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Install App
              </p>
              {canInstall ? (
                <button
                  type="button"
                  onClick={() => void promptInstall()}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-blue-600/40 bg-blue-600/10 px-4 text-sm font-semibold text-blue-700 dark:text-blue-300"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Install app</span>
                </button>
              ) : (
                <p className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
                  To install on iPhone: tap <strong className="text-[var(--text-primary)]">Share</strong> →{' '}
                  <strong className="text-[var(--text-primary)]">Add to Home Screen</strong>.
                </p>
              )}
            </div>
          )}

          <div className="border-t border-[var(--border-hairline)] pt-4">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-sm font-semibold text-red-800 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <LogOut className="h-4 w-4" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
