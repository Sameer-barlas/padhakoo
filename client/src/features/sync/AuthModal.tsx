import { useState, type FormEvent } from 'react';
import { Check, Copy, Loader2, X } from 'lucide-react';
import { getDefaultTimezone } from '@shared/constants';
import type { AuthUser } from '@shared/types';
import { apiRequest } from '@/lib/api';
import { useApp } from '@/context/AppContext';

type AuthMode = 'login' | 'signup' | 'reset';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onSuccess?: () => void;
}

export function AuthModal({ open, initialMode = 'login', onClose, onSuccess }: AuthModalProps) {
  const { data, health, applyAuthenticatedSession, showToast } = useApp();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(data.profile?.name || '');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const authNotSetUp = health !== null && (!health.dbConfigured || !health.authConfigured);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const cleanUser = username.trim().toLowerCase();
      if (mode === 'login') {
        const res = await apiRequest<{ user: AuthUser }>('/api/auth/login', {
          method: 'POST',
          timeoutMs: 75_000,
          body: JSON.stringify({ username: cleanUser, password }),
        });
        if (!res.ok || !res.data) {
          setError(res.error || 'Could not sign in.');
          return;
        }
        await applyAuthenticatedSession(res.data.user);
        showToast(`Signed in as @${res.data.user.username}.`);
        onSuccess?.();
        onClose();
      } else if (mode === 'signup') {
        const res = await apiRequest<{ user: AuthUser; recoveryCode: string }>('/api/auth/register', {
          method: 'POST',
          timeoutMs: 75_000,
          body: JSON.stringify({
            username: cleanUser,
            password,
            name: (name.trim() || cleanUser).slice(0, 30),
            timezone: data.profile?.timezone || getDefaultTimezone(),
          }),
        });
        if (!res.ok || !res.data) {
          setError(res.error || 'Could not create account.');
          return;
        }
        await applyAuthenticatedSession(res.data.user);
        setIssuedCode(res.data.recoveryCode);
        showToast('Account created. Please save your recovery code.');
      } else {
        const res = await apiRequest<{ ok: boolean; recoveryCode: string }>('/api/auth/reset-password', {
          method: 'POST',
          timeoutMs: 75_000,
          body: JSON.stringify({
            username: cleanUser,
            recoveryCode: recoveryCode.trim(),
            newPassword: password,
          }),
        });
        if (!res.ok || !res.data) {
          setError(res.error || 'Could not reset password.');
          return;
        }
        setIssuedCode(res.data.recoveryCode);
        showToast('Password updated. Save your new recovery code.');
      }
    } finally {
      setBusy(false);
    }
  };

  const closeAfterCode = () => {
    setIssuedCode(null);
    onSuccess?.();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="card-surface w-full max-w-md p-6 relative animate-gentle-in max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={issuedCode ? closeAfterCode : onClose}
          aria-label="Close account dialog"
          className="absolute right-4 top-4 w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#5F6B63] hover:bg-[#E6F4EC] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {issuedCode ? (
          <div>
            <h2 id="auth-modal-title" className="text-xl font-extrabold text-[#1F2A24]">
              Save your recovery code
            </h2>
            <p className="mt-2 text-sm text-[#5F6B63] leading-relaxed">
              Padhakoo does not use email. Keep this one-time code somewhere safe — it is the only way to reset your password if you forget it.
            </p>
            <div className="mt-4 rounded-xl bg-[#E6F4EC] p-4 flex items-center justify-between gap-3">
              <code className="text-base font-bold tracking-wider text-[#227A52] tabular-nums select-all">
                {issuedCode}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy(issuedCode)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#227A52] hover:bg-[#FAFBF7] cursor-pointer min-h-[36px]"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={closeAfterCode}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#227A52] text-white font-bold text-sm hover:bg-[#1B6443] transition-colors cursor-pointer"
            >
              I saved my code
            </button>
          </div>
        ) : (
          <div>
            <h2 id="auth-modal-title" className="text-xl font-extrabold text-[#1F2A24]">
              {mode === 'login' && 'Sign in to sync'}
              {mode === 'signup' && 'Create a sync account'}
              {mode === 'reset' && 'Reset password'}
            </h2>
            <p className="mt-1 text-sm text-[#5F6B63]">
              {mode === 'login' && 'Keep your sessions, plan, and revisions across devices.'}
              {mode === 'signup' && 'Optional username and password. No email needed.'}
              {mode === 'reset' && 'Use your one-time recovery code to set a new password.'}
            </p>

            {authNotSetUp ? (
              <div className="mt-4 rounded-xl bg-[#FEF5E4] p-3.5 text-sm text-[#6E490A] leading-relaxed">
                Accounts need <strong>MONGODB_URI</strong> set on the server (no other secret keys required). You can keep using Padhakoo freely on this device in guest mode.
              </div>
            ) : null}

            <div className="mt-4 flex items-center gap-1 p-1 bg-[#F1F5F2] rounded-xl">
              {([
                { id: 'login', label: 'Sign in' },
                { id: 'signup', label: 'Create' },
                { id: 'reset', label: 'Reset' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMode(tab.id);
                    setError(null);
                  }}
                  className={`flex-1 min-h-[38px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                    mode === tab.id
                      ? 'bg-white text-[#1F2A24] shadow-sm'
                      : 'text-[#5F6B63] hover:text-[#1F2A24]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="auth-username" className="block text-sm font-bold text-[#1F2A24] mb-1">
                  Username
                </label>
                <input
                  id="auth-username"
                  type="text"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={30}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. aisha.studies"
                  className="w-full min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm text-[#1F2A24] placeholder:text-[#89958D]"
                />
              </div>

              {mode === 'signup' ? (
                <div>
                  <label htmlFor="auth-name" className="block text-sm font-bold text-[#1F2A24] mb-1">
                    Display name <span className="font-normal text-[#5F6B63]">(optional)</span>
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    maxLength={30}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Defaults to your username"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm text-[#1F2A24] placeholder:text-[#89958D]"
                  />
                </div>
              ) : null}

              {mode === 'reset' ? (
                <div>
                  <label htmlFor="auth-recovery" className="block text-sm font-bold text-[#1F2A24] mb-1">
                    Recovery code
                  </label>
                  <input
                    id="auth-recovery"
                    type="text"
                    required
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="XXXX-XXXX-XXXX-XXXX"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm text-[#1F2A24] placeholder:text-[#89958D] tabular-nums"
                  />
                </div>
              ) : null}

              <div>
                <label htmlFor="auth-password" className="block text-sm font-bold text-[#1F2A24] mb-1">
                  {mode === 'reset' ? 'New password' : 'Password'}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'login' ? 1 : 8}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm text-[#1F2A24] placeholder:text-[#89958D]"
                />
              </div>

              {error ? (
                <p role="alert" className="text-sm font-semibold text-[#B43D2C]">
                  {error}
                </p>
              ) : null}

              {busy ? (
                <p className="text-xs text-[#5F6B63] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Connecting to server... free hosting may take a minute to wake.</span>
                </p>
              ) : null}

              <button
                type="submit"
                disabled={busy || authNotSetUp}
                className="w-full min-h-[46px] rounded-xl bg-[#227A52] text-white font-bold text-sm hover:bg-[#1B6443] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {busy
                  ? 'Connecting to server...'
                  : mode === 'login'
                    ? 'Sign in'
                    : mode === 'signup'
                      ? 'Create account'
                      : 'Reset password'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
