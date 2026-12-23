export {
  addLocalDays,
  diffLocalDays,
  getLocalDateKey,
  isValidLocalDate,
  parseLocalDate,
} from '@shared/constants';
import { getLocalDateKey, parseLocalDate } from '@shared/constants';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/** Returns the Monday (YYYY-MM-DD) of the week containing the given local date. */
export function getMondayOfWeek(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const offset = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + offset);
  return getLocalDateKey(dt);
}

/** Returns "YYYY-MM" key for the local date string. */
export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

/** Adds months (can be negative) to a YYYY-MM string. */
export function addMonths(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function formatShortWeekday(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return WEEKDAY_SHORT[dt.getDay()];
}

export function formatMonthDay(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return `${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [, m] = monthKey.split('-').map(Number);
  return MONTH_SHORT[m - 1] ?? monthKey;
}

export function formatFriendlyDate(dateStr: string, today: string): string {
  if (dateStr === today) return 'Today';
  const dt = parseLocalDate(dateStr);
  return `${WEEKDAY_SHORT[dt.getDay()]}, ${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}`;
}

export function formatMinutesAsHours(minutes: number): string {
  if (minutes <= 0) return '0m';
  const totalMins = Math.round(minutes);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatSecondsAsDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function getGreetingForHour(hour: number): string {
  if (hour < 5) return 'Quiet night study';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 21) return 'Good evening';
  return 'Late evening focus';
}
