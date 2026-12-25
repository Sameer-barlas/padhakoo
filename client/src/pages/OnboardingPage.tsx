import { useState, type FormEvent } from 'react';
import { Check, Copy, Loader2 } from 'lucide-react';
import { getDefaultTimezone } from '@shared/constants';
import type { AuthUser } from '@shared/types';
import { SproutMark } from '@/components/SproutMark';
import { useApp } from '@/context/AppContext';
import { apiRequest } from '@/lib/api';

type OnboardingTab = 'login' | 'signup' | 'guest';

export function OnboardingPage() {
  const { health, setProfileName, applyAuthenticatedSession, showToast } = useApp();
  const [tab, setTab] = useState<OnboardingTab>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [guestName, setGuestName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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

  const handleAccountSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUser = username.trim().toLowerCase();
    if (cleanUser.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }

    setBusy(true);
    try {
      if (tab === 'login') {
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
        showToast(`Welcome back, @${res.data.user.username}!`);
      } else {
        const res = await apiRequest<{ user: AuthUser; recoveryCode: string }>('/api/auth/register', {
          method: 'POST',
          timeoutMs: 75_000,
          body: JSON.stringify({
            username: cleanUser,
            password,
            name: (displayName.trim() || cleanUser).slice(0, 30),
            timezone: getDefaultTimezone(),
          }),
        });
        if (!res.ok || !res.data) {
          setError(res.error || 'Could not create account.');
          return;
        }
        setIssuedCode(res.data.recoveryCode);
        showToast('Account created! Save your recovery code.');
        // Store pending user so after user acknowledges recovery code we enter the app
        pendingUserRef(res.data.user);
      }
    } finally {
      setBusy(false);
    }
  };

  const [pendingUser, setPendingUser] = useState<AuthUser | null>(null);
  const pendingUserRef = (u: AuthUser) => setPendingUser(u);

  const handleFinishRecovery = async () => {
    if (pendingUser) {
      await applyAuthenticatedSession(pendingUser);
    }
    setIssuedCode(null);
  };

  const handleGuestSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = guestName.trim();
    if (trimmed.length < 1 || trimmed.length > 30) {
      setError('Please enter a name between 1 and 30 characters.');
      return;
    }
    setError(null);
    setProfileName(trimmed);
  };

  return (
    <div className="min-h-screen bg-[#FAFBF7] flex items-center justify-center px-4 py-10">
      <div className="card-surface w-full max-w-md p-7 md:p-9 animate-gentle-in">
        <div className="flex flex-col items-center text-center">
          <SproutMark size={84} variant={issuedCode ? 'cheer' : 'logo'} />
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#1F2A24]">
            Padhakoo
          </h1>
          <p className="mt-1.5 text-sm md:text-[15px] text-[#5F6B63] max-w-xs leading-relaxed">
            Your calm study timer with Padhakoo daily coaching. Use the same username &amp; password on phone and laptop.
          </p>
        </div>

        {issuedCode ? (
          <div className="mt-6 space-y-4">
            <div className="text-center">
              <h2 className="text-lg font-extrabold text-[#1F2A24]">Save your recovery code</h2>
              <p className="mt-1 text-xs text-[#5F6B63] leading-relaxed">
                Padhakoo does not require email. Keep this code safe to reset your password if you ever forget it.
              </p>
            </div>
            <div className="rounded-xl bg-[#E6F4EC] p-4 flex items-center justify-between gap-3">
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
              onClick={() => void handleFinishRecovery()}
              className="w-full min-h-[48px] rounded-xl bg-[#227A52] text-white text-base font-extrabold hover:bg-[#1B6443] transition-colors cursor-pointer"
            >
              I saved my code — let&apos;s study
            </button>
          </div>
        ) : (
          <>
            <div className="mt-6 flex items-center gap-1 p-1 bg-[#F1F5F2] rounded-xl" role="tablist" aria-label="Account options">
              {([
                { id: 'login', label: 'Sign in' },
                { id: 'signup', label: 'Create account' },
                { id: 'guest', label: 'Guest' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  onClick={() => {
                    setTab(item.id);
                    setError(null);
                  }}
                  className={`flex-1 min-h-[40px] rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap px-2 ${
                    tab === item.id
                      ? 'bg-white text-[#1F2A24] shadow-xs'
                      : 'text-[#5F6B63] hover:text-[#1F2A24]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab !== 'guest' ? (
              <form onSubmit={(e) => void handleAccountSubmit(e)} className="mt-5 space-y-3.5">
                {authNotSetUp ? (
                  <div className="rounded-xl bg-[#FEF5E4] p-3.5 text-xs font-semibold text-[#6E490A] leading-relaxed">
                    Cloud accounts need <strong>MONGODB_URI</strong> connected on the server (no other secret keys needed). Tap{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setTab('guest');
                        setError(null);
                      }}
                      className="underline font-extrabold cursor-pointer"
                    >
                      Guest
                    </button>{' '}
                    to start right away on this device.
                  </div>
                ) : null}

                <div>
                  <label htmlFor="onb-username" className="block text-sm font-bold text-[#1F2A24] mb-1">
                    Username
                  </label>
                  <input
                    id="onb-username"
                    type="text"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={30}
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. aisha.studies"
                    className="w-full min-h-[46px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm font-semibold text-[#1F2A24] placeholder:text-[#89958D]"
                  />
                </div>

                {tab === 'signup' ? (
                  <div>
                    <label htmlFor="onb-displayname" className="block text-sm font-bold text-[#1F2A24] mb-1">
                      Display name <span className="font-normal text-[#5F6B63]">(optional)</span>
                    </label>
                    <input
                      id="onb-displayname"
                      type="text"
                      maxLength={30}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Defaults to your username"
                      className="w-full min-h-[46px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm font-semibold text-[#1F2A24] placeholder:text-[#89958D]"
                    />
                  </div>
                ) : null}

                <div>
                  <label htmlFor="onb-password" className="block text-sm font-bold text-[#1F2A24] mb-1">
                    Password
                  </label>
                  <input
                    id="onb-password"
                    type="password"
                    autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                    required
                    minLength={tab === 'login' ? 1 : 8}
                    maxLength={128}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={tab === 'login' ? 'Your password' : 'At least 8 characters'}
                    className="w-full min-h-[46px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm font-semibold text-[#1F2A24] placeholder:text-[#89958D]"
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
                    <span>Connecting to server...</span>
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={busy || authNotSetUp}
                  className="w-full min-h-[48px] rounded-xl bg-[#227A52] text-white text-base font-extrabold hover:bg-[#1B6443] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {busy
                    ? 'Connecting...'
                    : tab === 'login'
                      ? 'Sign in & sync'
                      : 'Create Padhakoo account'}
                </button>

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('guest');
                      setError(null);
                    }}
                    className="text-xs font-semibold text-[#5F6B63] hover:text-[#227A52] underline underline-offset-4 cursor-pointer min-h-[36px]"
                  >
                    Continue on this device without an account
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleGuestSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="onboarding-name" className="block text-sm font-bold text-[#1F2A24] mb-1.5">
                    What should Padhakoo call you?
                  </label>
                  <input
                    id="onboarding-name"
                    type="text"
                    autoFocus
                    required
                    minLength={1}
                    maxLength={30}
                    value={guestName}
                    onChange={(e) => {
                      setGuestName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Your name"
                    className="w-full min-h-[48px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-4 text-base font-semibold text-[#1F2A24] placeholder:text-[#89958D]"
                  />
                  <p className="mt-1.5 text-xs text-[#5F6B63]">
                    Saves on this device. You can link a username &amp; password anytime in Settings.
                  </p>
                  {error ? (
                    <p role="alert" className="mt-1.5 text-sm font-semibold text-[#B43D2C]">
                      {error}
                    </p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-[#227A52] text-white text-base font-extrabold hover:bg-[#1B6443] transition-colors cursor-pointer"
                >
                  Start studying
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
