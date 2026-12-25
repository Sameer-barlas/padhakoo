import { describe, expect, it } from 'vitest';
import {
  BIRD_CUTOUT_IMAGES,
  FIRE_ICON_IMAGES,
  PADHAKOO_NOTIFICATIONS,
  pickCelebrationNotification,
  pickNotificationForSlot,
  resolveFireTier,
} from '@shared/notifications';

describe('Padhakoo 32 animated notifications & 3D fire tiers', () => {
  it('contains at least 30 distinct notifications with unique IDs', () => {
    expect(PADHAKOO_NOTIFICATIONS.length).toBeGreaterThanOrEqual(30);
    const ids = new Set(PADHAKOO_NOTIFICATIONS.map((n) => n.id));
    expect(ids.size).toBe(PADHAKOO_NOTIFICATIONS.length);
  });

  it('never references old mascot name anywhere in notification templates', () => {
    for (const n of PADHAKOO_NOTIFICATIONS) {
      const joined = `${n.title} ${n.body} ${n.shortLine} ${n.badgeLabel} ${n.ctaLabel}`.toLowerCase();
      expect(joined).not.toContain('hud');
      expect(BIRD_CUTOUT_IMAGES[n.bird]).toMatch(/\.png$/);
      expect(FIRE_ICON_IMAGES[n.fireTier]).toMatch(/\.png$/);
    }
  });

  it('covers all 6 categories with multiple witty variants', () => {
    const counts = new Map<string, number>();
    for (const n of PADHAKOO_NOTIFICATIONS) {
      counts.set(n.category, (counts.get(n.category) ?? 0) + 1);
    }
    expect(counts.get('midnight')).toBeGreaterThanOrEqual(5);
    expect(counts.get('morning')).toBeGreaterThanOrEqual(5);
    expect(counts.get('midmorning')).toBeGreaterThanOrEqual(5);
    expect(counts.get('prenoon')).toBeGreaterThanOrEqual(5);
    expect(counts.get('risk')).toBeGreaterThanOrEqual(5);
    expect(counts.get('celebrate')).toBeGreaterThanOrEqual(7);
  });

  it('interpolates user name, streak, and remaining minutes cleanly', () => {
    const picked = pickNotificationForSlot('11:00', 'Zain', {
      dateKey: '2026-12-26',
      isAtRisk: true,
      streak: 12,
      remainingMinutes: 15,
    });
    expect(picked.category).toBe('risk');
    expect(picked.fireTier).toBe('risk');
    expect(picked.title).not.toContain('{');
    expect(picked.body).toContain('Zain');
    expect(picked.body).not.toContain('{');
  });

  it('resolves 3D/4D fire tiers properly', () => {
    expect(resolveFireTier(0, 'none')).toBe('idle');
    expect(resolveFireTier(3, 'active')).toBe('lit');
    expect(resolveFireTier(3, 'done_today')).toBe('lit');
    expect(resolveFireTier(7, 'done_today')).toBe('super');
    expect(resolveFireTier(2, 'done_today', true)).toBe('super');
    expect(resolveFireTier(5, 'at_risk')).toBe('risk');
  });

  it('picks celebratory 4D Super Flame notification for 7+ day streaks', () => {
    const sup = pickCelebrationNotification('super', { name: 'Sara', streak: 7 });
    expect(sup.fireTier).toBe('super');
    expect(sup.comicEffect).toBe('confetti');
    expect(sup.bird).toBe('party');
  });
});
