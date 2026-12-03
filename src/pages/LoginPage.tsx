import { signInWithEmailAndPassword } from 'firebase/auth';
import { Lock, LogIn } from 'lucide-react';
import { useState } from 'react';
import { StudyBackground } from '../components/StudyBackground';
import { auth, isFirebaseConfigured } from '../firebase';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    if (!auth) {
      setError('Firebase is not configured.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError('Invalid email or password.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many attempts. Please wait a moment and try again.');
      } else if (code === 'auth/network-request-failed') {
        setError('Network error. Check your internet connection and try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] px-4">
      <StudyBackground />
      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <div className="mb-5 flex items-center gap-2.5">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/10 text-blue-700 dark:bg-blue-400/15 dark:text-blue-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-[var(--text-primary)]">ClassLedger</h1>
            <p className="text-xs text-[var(--text-secondary)]">Sign in to your attendance register</p>
          </div>
        </div>

        {!isFirebaseConfigured && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
          >
            Firebase is not configured. Copy <code>.env.example</code> to <code>.env</code> and add
            your <code>VITE_FIREBASE_*</code> keys.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher@example.com"
              className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 dark:bg-red-950/60 dark:text-red-300"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !isFirebaseConfigured}
            className="tap-toggle inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <LogIn className="h-4 w-4" />
            <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
