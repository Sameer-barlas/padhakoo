export type NotificationCategory =
  | 'midnight'
  | 'morning'
  | 'midmorning'
  | 'prenoon'
  | 'risk'
  | 'celebrate';

export type BirdCutoutId = 'wave' | 'dramatic' | 'party' | 'sleepy';

export type BirdAnimationStyle =
  | 'peek'
  | 'dramatic'
  | 'party'
  | 'cozy'
  | 'swoop'
  | 'wiggle'
  | 'flap'
  | 'bounce'
  | 'shake';

export type FireTier = 'idle' | 'lit' | 'super' | 'risk';

export type ComicEffect = 'sparks' | 'confetti' | 'sweat' | 'zzz' | 'hearts' | 'embers';

export interface NotificationTemplate {
  id: string;
  category: NotificationCategory;
  title: string; // Supports {name}, {streak}, {rem}, {bonus}
  body: string;
  shortLine: string;
  badgeLabel: string;
  ctaLabel: string;
  bird: BirdCutoutId;
  animation: BirdAnimationStyle;
  fireTier: FireTier;
  comicEffect: ComicEffect;
  pushImage: string;
  mood: 'logo' | 'cheer' | 'alert' | 'focus';
}

export interface RenderedNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  shortLine: string;
  badgeLabel: string;
  ctaLabel: string;
  bird: BirdCutoutId;
  animation: BirdAnimationStyle;
  fireTier: FireTier;
  comicEffect: ComicEffect;
  pushImage: string;
  mood: 'logo' | 'cheer' | 'alert' | 'focus';
}

export const BIRD_CUTOUT_IMAGES: Record<BirdCutoutId, string> = {
  wave: '/assets/padhakoo-cutout-wave.png',
  dramatic: '/assets/padhakoo-cutout-dramatic.png',
  party: '/assets/padhakoo-cutout-party.png',
  sleepy: '/assets/padhakoo-cutout-sleepy.png',
};

export const FIRE_ICON_IMAGES: Record<FireTier, string> = {
  idle: '/assets/fire-idle.png',
  lit: '/assets/fire-lit.png',
  super: '/assets/fire-super.png',
  risk: '/assets/fire-risk.png',
};

/**
 * 32 distinct, witty, motivational Padhakoo notifications with paired 3D bird
 * cartoon poses, animations, fire tiers, and comic floating effects.
 */
export const PADHAKOO_NOTIFICATIONS: NotificationTemplate[] = [
  // --- MIDNIGHT OWL (00:00) — 5 ---
  {
    id: 'midnight-chai',
    category: 'midnight',
    title: '12 AM? Chai + 1 chapter = legend.',
    body: 'Psst {name}, the world is asleep and your brain just turned on turbo mode. One cozy {rem}-min block lights up today’s flame early!',
    shortLine: 'Cozy midnight start: {rem} min lights up today’s flame early!',
    badgeLabel: 'MIDNIGHT OWL',
    ctaLabel: 'Start cozy session',
    bird: 'sleepy',
    animation: 'cozy',
    fireTier: 'lit',
    comicEffect: 'zzz',
    pushImage: '/assets/padhakoo-focus.jpg',
    mood: 'focus',
  },
  {
    id: 'midnight-hatched',
    category: 'midnight',
    title: 'A brand new day just dropped!',
    body: '{name}, zero distractions, fresh streak slate! Knock out {rem} quiet minutes now and wake up already winning.',
    shortLine: 'New day unlocked! {rem} calm min puts you ahead of tomorrow.',
    badgeLabel: 'FRESH START',
    ctaLabel: 'Claim my day',
    bird: 'wave',
    animation: 'peek',
    fireTier: 'lit',
    comicEffect: 'sparks',
    pushImage: '/assets/padhakoo-focus.jpg',
    mood: 'focus',
  },
  {
    id: 'midnight-scroll',
    category: 'midnight',
    title: 'Still scrolling reels at 12 AM?!',
    body: 'Busted, {name}! Padhakoo caught you wide awake. Trade just {rem} min of doomscrolling for a glowing study flame!',
    shortLine: 'Swap {rem} min of scrolling for a streak flame!',
    badgeLabel: 'CAUGHT IN 4K',
    ctaLabel: 'Okay fine, study',
    bird: 'dramatic',
    animation: 'wiggle',
    fireTier: 'risk',
    comicEffect: 'sweat',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },
  {
    id: 'midnight-flex',
    category: 'midnight',
    title: 'Night owls build silent empires.',
    body: 'No notifications, no noise, just you and {name}’s goals. Wrap {rem} focused min and sleep like a champion.',
    shortLine: 'Silent night focus: {rem} min before you crash.',
    badgeLabel: 'NIGHT FOCUS',
    ctaLabel: 'Start quiet timer',
    bird: 'sleepy',
    animation: 'cozy',
    fireTier: 'lit',
    comicEffect: 'sparks',
    pushImage: '/assets/padhakoo-focus.jpg',
    mood: 'focus',
  },
  {
    id: 'midnight-peace',
    category: 'midnight',
    title: 'Quick midnight check-in!',
    body: 'Going to sleep soon, {name}? Set tomorrow’s intention or sneak in {rem} gentle minutes — Padhakoo is right beside you.',
    shortLine: 'Sneak in {rem} gentle min or plan tomorrow’s win.',
    badgeLabel: 'COZY CHECK-IN',
    ctaLabel: 'Let’s do 25m',
    bird: 'sleepy',
    animation: 'bounce',
    fireTier: 'idle',
    comicEffect: 'hearts',
    pushImage: '/assets/padhakoo-focus.jpg',
    mood: 'focus',
  },

  // --- EARLY BIRD MORNING (06:00) — 5 ---
  {
    id: 'morning-wings',
    category: 'morning',
    title: 'Rise, shine, crush 25 min!',
    body: 'Good morning {name}! Morning focus hits 2x harder. Lock in {rem} min now and let your streak blaze all day!',
    shortLine: 'Morning power! {rem} min locks in your flame early.',
    badgeLabel: 'EARLY BIRD',
    ctaLabel: 'Start morning win',
    bird: 'wave',
    animation: 'bounce',
    fireTier: 'lit',
    comicEffect: 'sparks',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },
  {
    id: 'morning-topper',
    category: 'morning',
    title: 'Your classmates are still snoozing.',
    body: 'Quiet flex time, {name}! While everyone hits snooze, one {rem}-min morning session puts you way ahead of the syllabus.',
    shortLine: 'Early flex! {rem} min while the world sleeps.',
    badgeLabel: 'TOPPER HOUR',
    ctaLabel: 'Take the lead',
    bird: 'wave',
    animation: 'peek',
    fireTier: 'lit',
    comicEffect: 'sparks',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },
  {
    id: 'morning-chai',
    category: 'morning',
    title: 'Step 1: Chai. Step 2: 25 min.',
    body: 'Morning warmth unlocked, {name}! Grab your mug, open one topic, and coast through a calm {rem}-min study block.',
    shortLine: 'Warm mug + {rem} calm min = elite morning.',
    badgeLabel: 'CHAI & FOCUS',
    ctaLabel: 'Sip & start',
    bird: 'sleepy',
    animation: 'cozy',
    fireTier: 'lit',
    comicEffect: 'hearts',
    pushImage: '/assets/padhakoo-focus.jpg',
    mood: 'focus',
  },
  {
    id: 'morning-alarm',
    category: 'morning',
    title: 'Don’t snooze on your {streak}-day flame!',
    body: 'Beep beep {name}! Padhakoo set a feathered alarm for you. Knock out {rem} min before the day turns chaotic.',
    shortLine: 'Beat the chaos! {rem} min before your day fills up.',
    badgeLabel: '6 AM ALARM',
    ctaLabel: 'Start now',
    bird: 'dramatic',
    animation: 'shake',
    fireTier: 'risk',
    comicEffect: 'embers',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },
  {
    id: 'morning-cruise',
    category: 'morning',
    title: '25 min now = guilt-free day!',
    body: 'Future {name} will literally high-five you! Get your {rem}-min minimum done early and enjoy the rest of the day.',
    shortLine: 'Win the morning: {rem} min and you’re set!',
    badgeLabel: 'MORNING WIN',
    ctaLabel: 'Cruise mode ON',
    bird: 'party',
    animation: 'flap',
    fireTier: 'lit',
    comicEffect: 'sparks',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },

  // --- MID-MORNING FOCUS (09:00) — 5 ---
  {
    id: 'nine-sideeye',
    category: 'midmorning',
    title: 'Padhakoo is giving you side-eye.',
    body: 'Just saying, {name}… that textbook has been staring at you since breakfast. One {rem}-min Pomodoro and I’ll stop judging!',
    shortLine: '9 AM side-eye! {rem} min wins Padhakoo’s smile back.',
    badgeLabel: 'SIDE-EYE ALERT',
    ctaLabel: 'Okay, I’ll study!',
    bird: 'dramatic',
    animation: 'wiggle',
    fireTier: 'risk',
    comicEffect: 'sweat',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },
  {
    id: 'nine-clock',
    category: 'midmorning',
    title: 'Tick-tock! It’s focus o’clock!',
    body: 'My golden stopwatch says it’s prime study time, {name}. Just {rem} minutes unlocks today’s glowing flame!',
    shortLine: 'Focus o’clock! {rem} min lights up your streak.',
    badgeLabel: '9 AM CHECK-IN',
    ctaLabel: 'Start 25m timer',
    bird: 'dramatic',
    animation: 'shake',
    fireTier: 'lit',
    comicEffect: 'embers',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },
  {
    id: 'nine-reel',
    category: 'midmorning',
    title: 'That "5-min break" was 40 min ago.',
    body: 'No shame {name}, we’ve all been there! Swoop back in for {rem} focused minutes — future exam-day you says thanks.',
    shortLine: 'Break’s over, champ! Swoop back in for {rem} min.',
    badgeLabel: 'PLOT TWIST',
    ctaLabel: 'Back to work!',
    bird: 'dramatic',
    animation: 'swoop',
    fireTier: 'risk',
    comicEffect: 'sweat',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },
  {
    id: 'nine-tiny',
    category: 'midmorning',
    title: 'Just ONE tiny block. Deal?',
    body: 'Not 4 hours. Not the whole syllabus. Just {rem} calm minutes, {name}. Starting is 90% of the battle!',
    shortLine: 'Tiny win deal: just {rem} focused minutes today.',
    badgeLabel: 'LOW PRESSURE',
    ctaLabel: 'Deal — let’s go',
    bird: 'wave',
    animation: 'peek',
    fireTier: 'lit',
    comicEffect: 'hearts',
    pushImage: '/assets/padhakoo-logo.jpg',
    mood: 'focus',
  },
  {
    id: 'nine-xp',
    category: 'midmorning',
    title: 'Bonus XP is literally waving at you.',
    body: 'Go beyond your target today, {name}, and Padhakoo will shower you in double XP. Start with {rem} min right now!',
    shortLine: 'Aim for Bonus XP! Start with {rem} min now.',
    badgeLabel: 'XP HUNTER',
    ctaLabel: 'Hunt Bonus XP',
    bird: 'party',
    animation: 'bounce',
    fireTier: 'super',
    comicEffect: 'sparks',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },

  // --- PRE-NOON FLIGHT (11:00) — 5 ---
  {
    id: 'eleven-flap',
    category: 'prenoon',
    title: 'Don’t make me flap dramatically!',
    body: '11 AM already, {name}?! Finish {rem} quick minutes before noon or watch Padhakoo do a dramatic cartoon faint!',
    shortLine: '11 AM nudge: {rem} min before noon saves the drama!',
    badgeLabel: '11 AM FLIGHT',
    ctaLabel: 'Save Padhakoo',
    bird: 'dramatic',
    animation: 'flap',
    fireTier: 'risk',
    comicEffect: 'sweat',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },
  {
    id: 'eleven-lunch',
    category: 'prenoon',
    title: 'Earn your lunch break like a boss!',
    body: 'Imagine eating lunch knowing your {rem}-min streak is already LOCKED, {name}. Pure peace of mind!',
    shortLine: 'Pre-lunch sprint: {rem} min before you eat!',
    badgeLabel: 'PRE-LUNCH WIN',
    ctaLabel: 'Knock out 25m',
    bird: 'wave',
    animation: 'bounce',
    fireTier: 'lit',
    comicEffect: 'sparks',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },
  {
    id: 'eleven-warning',
    category: 'prenoon',
    title: 'Half the day is sneaking away!',
    body: 'No panic, just speed! Drop everything for {rem} focused minutes, {name}, and turn today into a total victory.',
    shortLine: 'Quick rescue: {rem} min turns today into a win.',
    badgeLabel: 'MIDDAY CHECK',
    ctaLabel: 'Turn it around',
    bird: 'dramatic',
    animation: 'shake',
    fireTier: 'risk',
    comicEffect: 'embers',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },
  {
    id: 'eleven-brag',
    category: 'prenoon',
    title: 'Flex that flame in the group chat.',
    body: 'Hit {rem} min before noon, {name}, and drop your glowing streak screenshot on your classmates!',
    shortLine: 'Group-chat flex waiting: {rem} min left today.',
    badgeLabel: 'CLASS FLEX',
    ctaLabel: 'Light my flame',
    bird: 'party',
    animation: 'party',
    fireTier: 'super',
    comicEffect: 'sparks',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },
  {
    id: 'eleven-boost',
    category: 'prenoon',
    title: 'One sprint. Massive momentum.',
    body: 'The hardest minute is minute 1. Tap start, do {rem} calm minutes, and watch the rest of the day click into place, {name}!',
    shortLine: 'Start minute 1 now — {rem} min left today!',
    badgeLabel: 'MOMENTUM BOOST',
    ctaLabel: 'Swoop into timer',
    bird: 'wave',
    animation: 'swoop',
    fireTier: 'lit',
    comicEffect: 'sparks',
    pushImage: '/assets/padhakoo-focus.jpg',
    mood: 'focus',
  },

  // --- STREAK-AT-RISK EMERGENCY — 5 ---
  {
    id: 'risk-melt',
    category: 'risk',
    title: 'EMERGENCY: Your {streak}-day flame is melting!',
    body: '{name}!! Sound the alarm! Your {streak}-day streak is holding on by a single feather. Just {rem} min saves it forever!',
    shortLine: 'EMERGENCY: {rem} min saves your {streak}-day flame!',
    badgeLabel: 'STREAK EMERGENCY',
    ctaLabel: 'Save my {streak}-day flame!',
    bird: 'dramatic',
    animation: 'shake',
    fireTier: 'risk',
    comicEffect: 'embers',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },
  {
    id: 'risk-dramatic',
    category: 'risk',
    title: 'I’m clutching my feathers right now.',
    body: 'Wait… after {streak} amazing days you’re really gonna skip?! Do NOT make Padhakoo cry tiny cartoon tears — just {rem} min, {name}!',
    shortLine: 'Don’t break {streak} days! Just {rem} min rescues it.',
    badgeLabel: 'DRAMA ALERT',
    ctaLabel: 'Rescue my streak',
    bird: 'dramatic',
    animation: 'wiggle',
    fireTier: 'risk',
    comicEffect: 'sweat',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },
  {
    id: 'risk-fifteen',
    category: 'risk',
    title: 'Bro… literally JUST {rem} minutes!',
    body: 'One sitcom episode is longer than saving your {streak}-day streak, {name}. Jump in right now and keep that fire blazing!',
    shortLine: 'Shorter than 1 episode: {rem} min saves {streak} days!',
    badgeLabel: 'LAST CHANCE',
    ctaLabel: 'Save it in {rem}m',
    bird: 'dramatic',
    animation: 'swoop',
    fireTier: 'risk',
    comicEffect: 'embers',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },
  {
    id: 'risk-ghost',
    category: 'risk',
    title: 'Did you just ghost your {streak}-day streak?',
    body: 'Ouch, {name}! Even your streak is checking "seen 2 days ago". Text it back with {rem} focused minutes right now!',
    shortLine: 'Your {streak}-day streak misses you! {rem} min fixes it.',
    badgeLabel: 'STREAK GHOSTED',
    ctaLabel: 'Reply with focus',
    bird: 'dramatic',
    animation: 'peek',
    fireTier: 'risk',
    comicEffect: 'sweat',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },
  {
    id: 'risk-hero',
    category: 'risk',
    title: 'Be the plot twist! Save Day {streak}!',
    body: 'Every hero almost loses once before coming back stronger. {name}, rescue your {streak}-day flame in {rem} quick minutes!',
    shortLine: 'Hero comeback! {rem} min keeps your {streak}-day chain.',
    badgeLabel: 'COMEBACK TIME',
    ctaLabel: 'Save my streak',
    bird: 'dramatic',
    animation: 'flap',
    fireTier: 'risk',
    comicEffect: 'embers',
    pushImage: '/assets/padhakoo-alert.jpg',
    mood: 'alert',
  },

  // --- CELEBRATIONS & MILESTONES — 7 ---
  {
    id: 'win-day1',
    category: 'celebrate',
    title: 'Ignition! Day 1 flame is ALIVE!',
    body: 'Look at that gorgeous spark, {name}! You officially started your streak. Come back tomorrow and watch this flame grow!',
    shortLine: 'Day 1 streak spark lit! Great start!',
    badgeLabel: 'SPARK IGNITED',
    ctaLabel: 'Keep going!',
    bird: 'party',
    animation: 'party',
    fireTier: 'lit',
    comicEffect: 'confetti',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },
  {
    id: 'win-streak',
    category: 'celebrate',
    title: '{streak}-day streak! Your flame grew!',
    body: 'Padhakoo is doing a full victory dance, {name}! Your {streak}-day flame is burning hotter than ever. Bonus XP awaits!',
    shortLine: '{streak}-day streak lit! Flame burning brighter!',
    badgeLabel: 'STREAK EXTENDED',
    ctaLabel: 'Earn bonus XP',
    bird: 'party',
    animation: 'bounce',
    fireTier: 'lit',
    comicEffect: 'confetti',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },
  {
    id: 'win-super',
    category: 'celebrate',
    title: '4D SUPER FLAME unlocked! ({streak} days!)',
    body: 'NO WAY, {name}!! You evolved into a mythic blue-violet cosmic flame! {streak} days straight is elite topper energy!',
    shortLine: '4D SUPER FLAME unlocked at {streak} days!',
    badgeLabel: '4D SUPER FLAME',
    ctaLabel: 'Keep the legend alive',
    bird: 'party',
    animation: 'party',
    fireTier: 'super',
    comicEffect: 'confetti',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },
  {
    id: 'win-legend',
    category: 'celebrate',
    title: 'MYTHIC PHOENIX! {streak}-day legend!',
    body: 'Bow down, classmates! {name} just proved unstoppable consistency with a {streak}-day streak. Absolute legend!',
    shortLine: 'LEGENDARY {streak}-day streak achieved!',
    badgeLabel: 'LEGEND STATUS',
    ctaLabel: 'Soar even higher',
    bird: 'party',
    animation: 'party',
    fireTier: 'super',
    comicEffect: 'confetti',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },
  {
    id: 'win-25min',
    category: 'celebrate',
    title: '25-min daily win LOCKED IN!',
    body: 'Boom, {name}! One solid Pomodoro done and your streak is bulletproof today. Keep flying if you want Bonus XP!',
    shortLine: '25-min minimum done! Streak bulletproof today.',
    badgeLabel: 'DAILY WIN',
    ctaLabel: 'Aim for Bonus XP',
    bird: 'wave',
    animation: 'flap',
    fireTier: 'lit',
    comicEffect: 'confetti',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },
  {
    id: 'win-goal',
    category: 'celebrate',
    title: 'Daily target SMASHED! Bonus mode ON.',
    body: 'Every extra minute from here rains DOUBLE XP, {name}! Padhakoo couldn’t be prouder of your focus today!',
    shortLine: 'Target crushed! Extra minutes = double XP!',
    badgeLabel: 'GOAL CRUSHED',
    ctaLabel: 'Enter Bonus Mode',
    bird: 'party',
    animation: 'bounce',
    fireTier: 'super',
    comicEffect: 'confetti',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },
  {
    id: 'win-bonus',
    category: 'celebrate',
    title: '+{bonus} min BONUS XP rain!',
    body: 'Stop everything and admire this, {name}! You went +{bonus} min PAST your target and earned +{bonus} bonus XP!',
    shortLine: '+{bonus} min bonus unlocked! (+{bonus} bonus XP)',
    badgeLabel: 'BONUS RAIN',
    ctaLabel: 'Keep flying!',
    bird: 'party',
    animation: 'party',
    fireTier: 'super',
    comicEffect: 'confetti',
    pushImage: '/assets/padhakoo-cheer.jpg',
    mood: 'cheer',
  },
];

export function resolveFireTier(
  streak: number,
  status: 'done_today' | 'active' | 'at_risk' | 'broken' | 'none',
  bonusActive = false
): FireTier {
  if (status === 'at_risk' && streak > 0) return 'risk';
  if (bonusActive || (status === 'done_today' && streak >= 7)) return 'super';
  if (status === 'done_today' || streak >= 1) return 'lit';
  return 'idle';
}

export function interpolateNotification(
  template: NotificationTemplate,
  vars: { name?: string; streak?: number; rem?: number; bonus?: number }
): RenderedNotification {
  const safeName = vars.name?.trim() || 'champion';
  const safeStreak = Math.max(0, Math.round(vars.streak ?? 0));
  const safeRem = Math.max(1, Math.round(vars.rem ?? 25));
  const safeBonus = Math.max(0, Math.round(vars.bonus ?? 0));

  const fill = (text: string) =>
    text
      .replaceAll('{name}', safeName)
      .replaceAll('{streak}', String(safeStreak))
      .replaceAll('{rem}', String(safeRem))
      .replaceAll('{bonus}', String(safeBonus));

  return {
    id: template.id,
    category: template.category,
    title: fill(template.title),
    body: fill(template.body),
    shortLine: fill(template.shortLine),
    badgeLabel: template.badgeLabel,
    ctaLabel: fill(template.ctaLabel),
    bird: template.bird,
    animation: template.animation,
    fireTier: template.fireTier,
    comicEffect: template.comicEffect,
    pushImage: template.pushImage,
    mood: template.mood,
  };
}

export function slotToNotificationCategory(slot: string): NotificationCategory {
  if (slot === '00:00' || slot < '05:00') return 'midnight';
  if (slot < '08:00') return 'morning';
  if (slot < '10:30') return 'midmorning';
  return 'prenoon';
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Picks a fresh, varied notification from the 32-card library deterministically
 * for a given date + slot so users see different witty lines every single day.
 */
export function pickNotificationForSlot(
  slot: string,
  userName: string,
  options: {
    dateKey?: string;
    isAtRisk?: boolean;
    streak?: number;
    remainingMinutes?: number;
    variantOffset?: number;
  } = {}
): RenderedNotification {
  const category: NotificationCategory =
    options.isAtRisk && (options.streak ?? 0) > 0
      ? 'risk'
      : slotToNotificationCategory(slot);

  const pool = PADHAKOO_NOTIFICATIONS.filter((n) => n.category === category);
  const seed = hashSeed(`${options.dateKey || 'today'}:${slot}:${options.streak ?? 0}`);
  const idx = (seed + (options.variantOffset ?? 0)) % pool.length;

  return interpolateNotification(pool[idx], {
    name: userName,
    streak: options.streak ?? 0,
    rem: options.remainingMinutes ?? 25,
  });
}

export function pickCelebrationNotification(
  kind: 'day1' | 'streak' | 'super' | 'legend' | 'min25' | 'goal' | 'bonus',
  vars: { name?: string; streak?: number; bonus?: number }
): RenderedNotification {
  const idMap: Record<typeof kind, string> = {
    day1: 'win-day1',
    streak: 'win-streak',
    super: 'win-super',
    legend: 'win-legend',
    min25: 'win-25min',
    goal: 'win-goal',
    bonus: 'win-bonus',
  };
  const found =
    PADHAKOO_NOTIFICATIONS.find((n) => n.id === idMap[kind]) ||
    PADHAKOO_NOTIFICATIONS[PADHAKOO_NOTIFICATIONS.length - 1];
  return interpolateNotification(found, vars);
}
