import type { CustomGoal, Plan, ReviewItem, Settings, StudySession } from './types';

export interface MergeableState {
  profile: { name: string; timezone: string; updatedAt: number };
  settings: Settings;
  plan: Plan | null;
  settingsUpdatedAt: number;
  planUpdatedAt: number;
}

export function mergeSessionsById(
  serverSessions: StudySession[],
  clientSessions: StudySession[]
): StudySession[] {
  const byId = new Map<string, StudySession>();
  for (const s of serverSessions) {
    byId.set(s.id, s);
  }
  for (const s of clientSessions) {
    if (!byId.has(s.id)) {
      byId.set(s.id, s);
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.startedAt - b.startedAt);
}

export function mergeReviewsByUpdatedAt(
  serverReviews: ReviewItem[],
  clientReviews: ReviewItem[]
): ReviewItem[] {
  const byId = new Map<string, ReviewItem>();
  for (const r of serverReviews) {
    byId.set(r.id, r);
  }
  for (const r of clientReviews) {
    const existing = byId.get(r.id);
    if (!existing || r.updatedAt > existing.updatedAt) {
      byId.set(r.id, r);
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function mergeCustomGoalsByUpdatedAt(
  serverGoals: CustomGoal[],
  clientGoals: CustomGoal[]
): CustomGoal[] {
  const byId = new Map<string, CustomGoal>();
  for (const g of serverGoals) {
    byId.set(g.id, g);
  }
  for (const g of clientGoals) {
    const existing = byId.get(g.id);
    if (!existing || g.updatedAt > existing.updatedAt) {
      byId.set(g.id, g);
    }
  }
  return Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

export function pickWinner<T extends { updatedAt: number }>(
  serverCopy: T | null,
  clientCopy: T | null,
  isFirstSync: boolean,
  serverUpdatedAt?: number
): T | null {
  if (!serverCopy && !clientCopy) return null;
  if (serverCopy && !clientCopy) return serverCopy;
  if (!serverCopy && clientCopy) return clientCopy;
  if (isFirstSync) {
    return serverCopy;
  }
  const sTime = serverUpdatedAt ?? serverCopy!.updatedAt;
  const cTime = clientCopy!.updatedAt;
  return cTime > sTime ? clientCopy : serverCopy;
}
