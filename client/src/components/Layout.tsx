import { NavLink, Outlet } from 'react-router-dom';
import { BookOpen, CalendarDays, Home, RefreshCw, Settings, Timer, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { NotificationPermissionPrompt } from './NotificationPermissionPrompt';
import { PadhakooAlertModal } from './PadhakooAlertModal';
import { PadhakooFloatingWidget } from './PadhakooFloatingWidget';
import { SproutMark } from './SproutMark';
import { StreakBadge } from './StreakBadge';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/timer', label: 'Timer', icon: Timer, end: false },
  { to: '/plan', label: 'Plan', icon: CalendarDays, end: false },
  { to: '/guide', label: 'Guide', icon: BookOpen, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
] as const;

export function Layout() {
  const {
    data,
    syncStatus,
    isOnline,
    toast,
    clearToast,
    padhakooAlert,
    dismissPadhakooAlert,
    availableUpdate,
    installPendingUpdate,
  } = useApp();

  const syncLabel = (() => {
    if (!data.accountUsername) return null;
    if (!isOnline || syncStatus === 'offline') return 'Offline';
    if (syncStatus === 'syncing') return 'Syncing...';
    if (syncStatus === 'failed') return 'Sync failed';
    if (syncStatus === 'synced') return 'Synced';
    return 'Synced locally';
  })();

  return (
    <div className="min-h-screen bg-[#FAFBF7] text-[#1F2A24] flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside
        className="hidden md:flex md:flex-col md:w-60 md:shrink-0 md:sticky md:top-0 md:h-screen border-r border-[#E6ECE7] bg-[#FFFFFF] px-4 py-6"
        aria-label="Primary navigation"
      >
        <div className="flex items-center gap-2.5 px-2.5 mb-8">
          <SproutMark size={36} />
          <span className="text-xl font-extrabold tracking-tight text-[#1F2A24] whitespace-nowrap">
            Padhakoo
          </span>
        </div>

        <nav className="flex flex-col gap-1 flex-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[15px] font-semibold transition-colors whitespace-nowrap min-h-[44px] ${
                  isActive
                    ? 'bg-[#E6F4EC] text-[#227A52]'
                    : 'text-[#5F6B63] hover:bg-[#F3F6F3] hover:text-[#1F2A24]'
                }`
              }
            >
              <Icon className="w-[19px] h-[19px] shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto pt-4 border-t border-[#E9EFEA] px-2.5">
          {data.accountUsername ? (
            <div className="text-xs text-[#5F6B63] space-y-0.5">
              <p className="font-semibold text-[#1F2A24] truncate">
                @{data.accountUsername}
              </p>
              <p>{syncLabel}</p>
            </div>
          ) : (
            <p className="text-xs text-[#5F6B63]">
              Saved on this device
            </p>
          )}
        </div>
      </aside>

      {/* Mobile Top Header with Prominent Streak Fire Pill */}
      <header className="md:hidden sticky top-0 z-30 bg-[#FAFBF7]/95 backdrop-blur-sm border-b border-[#E6ECE7] safe-top">
        <div className="flex items-center justify-between gap-2 h-14 px-4">
          <div className="flex items-center gap-2 min-w-0">
            <SproutMark size={30} />
            <span className="text-[17px] font-extrabold tracking-tight text-[#1F2A24] truncate">
              Padhakoo
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {syncLabel ? (
              <span className="text-[11px] font-semibold text-[#5F6B63] whitespace-nowrap">
                {syncLabel}
              </span>
            ) : null}
            <StreakBadge compact />
          </div>
        </div>
      </header>

      {/* Right Column: Desktop Top Streak Bar + Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Sticky Top Header Bar */}
        <header className="hidden md:flex sticky top-0 z-20 items-center justify-between gap-4 h-16 px-8 bg-[#FAFBF7]/92 backdrop-blur-md border-b border-[#E6ECE7]">
          <div className="text-xs font-bold text-[#5F6B63] flex items-center gap-2">
            {syncLabel ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E6ECE7] px-3 py-1">
                <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-[#227A52]' : 'bg-[#F5A524]'}`} />
                <span>{syncLabel}</span>
              </span>
            ) : null}
          </div>
          <StreakBadge />
        </header>

        <main className="flex-1 min-w-0 w-full px-4 py-5 pb-24 md:px-8 md:py-7 md:pb-12">
          <div className="max-w-[1100px] mx-auto animate-gentle-in">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#E6ECE7] safe-bottom"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center min-h-[48px] min-w-[44px] rounded-xl transition-colors ${
                  isActive ? 'text-[#227A52]' : 'text-[#5F6B63]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className="w-5 h-5"
                    strokeWidth={isActive ? 2.4 : 1.9}
                  />
                  <span className={`text-[11px] leading-tight mt-0.5 ${isActive ? 'font-bold' : 'font-semibold'}`}>
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Instant Update Ready Banner (shown when a deploy lands mid-session) */}
      {availableUpdate ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 md:top-20 right-4 z-50 max-w-xs rounded-2xl bg-[#227A52] text-white px-4 py-3 shadow-lg flex items-center gap-3 text-sm font-bold animate-gentle-in"
        >
          <RefreshCw className="w-4 h-4 shrink-0" />
          <span className="leading-snug flex-1">New update ready!</span>
          <button
            type="button"
            onClick={() => void installPendingUpdate()}
            className="rounded-xl bg-white text-[#227A52] px-3 py-1.5 text-xs font-extrabold hover:bg-[#E6F4EC] transition-colors cursor-pointer whitespace-nowrap"
          >
            Update now
          </button>
        </div>
      ) : null}

      {/* Gentle Toast */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-[#1F2A24] text-white px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-sm font-semibold animate-gentle-in"
        >
          <span className="leading-snug">{toast}</span>
          <button
            type="button"
            onClick={clearToast}
            aria-label="Dismiss notification"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {/* Floating transparent Padhakoo bird mini-widget */}
      <PadhakooFloatingWidget />

      {/* Auto notification permission onboarding prompt */}
      <NotificationPermissionPrompt />

      {/* Duolingo-style Padhakoo Motivational & Streak Popup */}
      <PadhakooAlertModal alert={padhakooAlert} onClose={dismissPadhakooAlert} />
    </div>
  );
}
