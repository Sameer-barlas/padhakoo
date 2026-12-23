import type { PlanLevel, Settings, TechniqueId } from './types';

export const APP_STORAGE_KEY = 'padhakoo.v1';
export const LEGACY_STORAGE_KEY = 'studysprout.v1';
export const TIMER_STORAGE_KEY = 'padhakoo.timer.v1';
export const SENT_REMINDERS_KEY = 'padhakoo.reminders.sent.v1';

export const MIN_COUNTED_MINUTES = 15;
export const MIN_COUNTED_SECONDS = MIN_COUNTED_MINUTES * 60;
export const MIN_SIMPLE_DAILY_GOAL_MINUTES = 25;
export const MIN_SAVE_SESSION_SECONDS = 60;
export const MAX_SESSION_SECONDS = 14400; // 4 hours
export const DEFAULT_DAILY_GOAL_MINUTES = 25;

export const DEFAULT_REMINDER_SLOTS = ['00:00', '06:00', '09:00', '11:00'] as const;

export const REMINDER_SLOT_LABELS: Record<string, string> = {
  '00:00': '12:00 AM',
  '06:00': '6:00 AM',
  '09:00': '9:00 AM',
  '11:00': '11:00 AM',
};

export interface MascotReminderCopy {
  title: string;
  body: string;
  shortLine: string;
}

export function getHudHudReminderCopy(
  slot: string,
  userName: string,
  options: { isAtRisk?: boolean; streak?: number; remainingMinutes?: number } = {}
): MascotReminderCopy {
  const name = userName || 'champion';
  const rem = Math.max(1, options.remainingMinutes ?? MIN_SIMPLE_DAILY_GOAL_MINUTES);

  if (options.isAtRisk && (options.streak ?? 0) > 0) {
    return {
      title: `Hud Hud alert: Save your ${options.streak}-day streak!`,
      body: `Hey ${name}, just one 25-minute session keeps your streak flying high. Let's open Padhakoo now!`,
      shortLine: `Protect your ${options.streak}-day streak with one 25-min flight!`,
    };
  }

  switch (slot) {
    case '00:00':
      return {
        title: 'Midnight Owl Check-in — Padhakoo',
        body: `A new day just started, ${name}! Plan tomorrow's 25-min win or knock out a calm night session.`,
        shortLine: 'Fresh midnight start! One 25-min session sets tomorrow up for victory.',
      };
    case '06:00':
      return {
        title: 'Good Morning from Hud Hud!',
        body: `Rise and shine, ${name}! Early focus sticks best — lock in your 25-minute minimum before the day gets busy.`,
        shortLine: 'Fresh morning wings! Complete 25 min early and cruise the rest of the day.',
      };
    case '09:00':
      return {
        title: '9 AM Focus Boost — Padhakoo',
        body: `Still ${rem} min left to hit today's simple goal, ${name}. One calm Pomodoro puts you ahead!`,
        shortLine: `Mid-morning nudge: ${rem} min to unlock today's goal and aim for bonus XP.`,
      };
    case '11:00':
      return {
        title: '11 AM Streak Flight — Padhakoo',
        body: `Quick reminder, ${name}! Wrap up ${rem} min before noon and earn bonus minutes if you go past your target.`,
        shortLine: `Pre-noon check-in: ${rem} min left today. Beat your target for bonus XP!`,
      };
    default:
      return {
        title: 'Padhakoo — Time to Study!',
        body: `Hey ${name}, ready for one focused 25-minute session? Small steps build big streaks!`,
        shortLine: 'Ready for a calm 25-min session? Every minute counts.',
      };
  }
}

export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30] as const;

export const PLAN_DURATION_PRESETS = [7, 14, 21, 30, 45, 60, 90] as const;

export const PLAN_LEVEL_TARGETS: Record<PlanLevel, [number, number, number, number]> = {
  zero: [25, 30, 45, 60],
  beginner: [45, 60, 75, 90],
  regular: [90, 120, 150, 180],
  hero: [180, 210, 240, 240],
};

export const PLAN_LEVEL_LABELS: Record<PlanLevel, { title: string; subtitle: string; summary: string }> = {
  zero: {
    title: 'Zero',
    subtitle: 'Start with 25 min/day',
    summary: '25 → 30 → 45 → 60 min/day',
  },
  beginner: {
    title: 'Beginner',
    subtitle: 'Steady daily rhythm',
    summary: '45 → 60 → 75 → 90 min/day',
  },
  regular: {
    title: 'Regular',
    subtitle: 'Focused exam prep',
    summary: '90 → 120 → 150 → 180 min/day',
  },
  hero: {
    title: 'Hero',
    subtitle: 'Deep mastery sprint',
    summary: '180 → 210 → 240 → 240 min/day',
  },
};

export const PLAN_LEVEL_ORDER: PlanLevel[] = ['zero', 'beginner', 'regular', 'hero'];

export const PLAN_WEEK_RECOMMENDATIONS: Record<PlanLevel, [TechniqueId, TechniqueId, TechniqueId, TechniqueId]> = {
  zero: ['pomodoro', 'easy', 'pomodoro', 'pomodoro'],
  beginner: ['pomodoro', 'pomodoro', 'recall', '52-17'],
  regular: ['pomodoro', '52-17', 'recall', 'deep'],
  hero: ['52-17', 'deep', 'feynman', 'deep'],
};

export interface TechniqueDefinition {
  id: TechniqueId;
  name: string;
  shortLabel: string;
  focusMinutes: number | null;
  breakMinutes: number | null;
  longBreakMinutes?: number;
  rounds: number;
  bestFor: string;
  subjects: string;
  steps: [string, string, string];
  summary: string;
}

export const TECHNIQUES: TechniqueDefinition[] = [
  {
    id: 'easy',
    name: 'Easy Start',
    shortLabel: '15/3',
    focusMinutes: 15,
    breakMinutes: 3,
    rounds: 1,
    bestFor: 'Low energy, zero focus, procrastination',
    subjects: 'Starting any avoided task, quick reading, warm-ups',
    steps: [
      'Pick one tiny starting step, like opening a chapter or solving one problem.',
      'Work gently for 15 minutes with distractions tucked away.',
      'Take a 3-minute breather. Repeat or switch to a longer block once you feel momentum.',
    ],
    summary: 'Small 15-minute wins to break inertia.',
  },
  {
    id: 'pomodoro',
    name: 'Pomodoro',
    shortLabel: '25/5',
    focusMinutes: 25,
    breakMinutes: 5,
    longBreakMinutes: 15,
    rounds: 4,
    bestFor: 'Daily minimum goal, general study, keeping pace',
    subjects: 'Notes, lectures, math practice, languages, essays',
    steps: [
      'Choose a single clear task before starting the 25-minute timer.',
      'Study steadily until the chime, then step away for a 5-minute break.',
      'After 4 focus rounds, reward yourself with a full 15-minute long break.',
    ],
    summary: 'Classic 25/5 rhythm — completes your daily minimum in 1 session.',
  },
  {
    id: '52-17',
    name: '52/17',
    shortLabel: '52/17',
    focusMinutes: 52,
    breakMinutes: 17,
    rounds: 1,
    bestFor: 'Long reading sessions, assignments, sustained progress',
    subjects: 'History, literature, lab reports, problem sets, writing',
    steps: [
      'Set up your desk with water and all materials so you do not break flow.',
      'Stay immersed in one meaningful assignment for 52 focused minutes.',
      'Fully unplug for 17 minutes — stretch, walk, and rest your eyes from screens.',
    ],
    summary: 'Balanced 52-minute focus paired with real recovery.',
  },
  {
    id: 'deep',
    name: 'Deep Work',
    shortLabel: '90/20',
    focusMinutes: 90,
    breakMinutes: 20,
    rounds: 1,
    bestFor: 'Coding, projects, hard problems requiring deep thought',
    subjects: 'Computer science, engineering, calculus, thesis writing',
    steps: [
      'Silence notifications and define the exact hard problem you will solve.',
      'Commit to 90 uninterrupted minutes aligned with your natural focus cycle.',
      'Take a generous 20-minute reset away from your workspace before starting again.',
    ],
    summary: 'Extended 90-minute block for complex work and bonus XP.',
  },
  {
    id: 'flowtime',
    name: 'Flowtime',
    shortLabel: 'Up',
    focusMinutes: null,
    breakMinutes: null,
    rounds: 1,
    bestFor: 'When a fixed countdown interrupts your natural flow',
    subjects: 'Creative projects, essays, design, coding, research',
    steps: [
      'Start counting up when you begin a task — no countdown pressure.',
      'Stop naturally whenever your focus fades or you hit a clean checkpoint.',
      'Take a break equal to about one-fifth of your focus time (auto-stops at 4 hours).',
    ],
    summary: 'Counts up freely; suggested break is focus / 5.',
  },
  {
    id: 'recall',
    name: 'Active Recall',
    shortLabel: '30/5',
    focusMinutes: 30,
    breakMinutes: 5,
    rounds: 1,
    bestFor: 'Exams, memorizing facts, testing what actually stuck',
    subjects: 'Biology, medicine, chemistry, vocabulary, formulas, law',
    steps: [
      'Close your textbook and write or speak everything you remember about the topic.',
      'Open your notes to check accuracy and mark every gap honestly.',
      'Spend the remaining minutes quizzing yourself on the gaps, then take a 5-minute break.',
    ],
    summary: 'Close the book and retrieve answers from memory.',
  },
  {
    id: 'feynman',
    name: 'Feynman',
    shortLabel: '30/5',
    focusMinutes: 30,
    breakMinutes: 5,
    rounds: 1,
    bestFor: 'Understanding difficult concepts from first principles',
    subjects: 'Physics, biology, economics, math proofs, philosophy',
    steps: [
      'Write the concept at the top of a page and explain it in plain, simple words.',
      'Notice every spot where you hesitate, use jargon, or wave your hands.',
      'Return to the source to fill those exact gaps, simplify again, then rest for 5 minutes.',
    ],
    summary: 'Teach a concept simply to uncover real understanding.',
  },
  {
    id: 'custom',
    name: 'Custom',
    shortLabel: 'Custom',
    focusMinutes: 25,
    breakMinutes: 5,
    rounds: 4,
    bestFor: 'Your own preferred study rhythm and schedule',
    subjects: 'Any subject or exam format',
    steps: [
      'Adjust focus (1-180 min), break (0-60 min), and rounds (1-12) in Settings or right here.',
      'Stick to your single chosen topic during each focus block.',
      'Use the pause and stop buttons whenever life interrupts; blocks over 1 minute are saved.',
    ],
    summary: 'Tailor focus, break, and rounds to fit your day.',
  },
];

export const TECHNIQUE_MAP: Record<TechniqueId, TechniqueDefinition> = TECHNIQUES.reduce(
  (acc, tech) => {
    acc[tech.id] = tech;
    return acc;
  },
  {} as Record<TechniqueId, TechniqueDefinition>
);

// Full 24h in 30-minute steps (includes 00:00, 06:00, 09:00, 11:00)
export const VALID_REMINDER_TIMES: string[] = (() => {
  const times: string[] = [];
  for (let hour = 0; hour <= 23; hour++) {
    const hh = String(hour).padStart(2, '0');
    times.push(`${hh}:00`);
    times.push(`${hh}:30`);
  }
  return times;
})();

export function getDefaultTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function createDefaultSettings(now = Date.now()): Settings {
  return {
    custom: {
      focusMinutes: 40,
      breakMinutes: 10,
      rounds: 2,
    },
    soundEnabled: true,
    reminderEnabled: true,
    reminderTime: '09:00',
    reminderTimes: [...DEFAULT_REMINDER_SLOTS],
    updatedAt: now,
  };
}

export function isValidLocalDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function addLocalDays(dateStr: string, days: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return getLocalDateKey(dt);
}

export function diffLocalDays(laterDateStr: string, earlierDateStr: string): number {
  const a = parseLocalDate(laterDateStr);
  const b = parseLocalDate(earlierDateStr);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / 86_400_000);
}
