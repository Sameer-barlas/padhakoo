# Padhakoo: Progress

Check off each item only after its verification test passes.

## Part 1: Full app without a database (Guest Mode)
- [x] **1. Setup:** single-repo `client/`, `server/`, `shared/`, theme, navigation, onboarding
  - Verified: local state persists across reloads; desktop sidebar and mobile bottom tab bar render cleanly
- [x] **2. Timer:** all 8 techniques, Custom, Flowtime, audio chime, Wake Lock, session save
  - Verified: `timerEngine.test.ts` (5/5 passed), timestamp-based accuracy, 25-min daily minimum guidance
- [x] **3. Dashboard (Home):** today/week/month/all-time, Recharts chart, streak, plant stage, XP, 8 badges
  - Verified: `stats.test.ts` (15/15 passed), balanced 4×2 Milestones grid with **Bonus Flyer** badge
- [x] **4. Plan + Guide + Revisions:** custom-duration plans, spaced repetition, 3-question picker
  - Verified: responsive at `1280px` and `360px` with zero horizontal overflow

## Part 2: Padhakoo Rebrand & Feature Upgrades
- [x] **5. 3D Padhakoo mascot & branding:** logo, cheering artwork, PWA icons, HTML meta, manifest, service worker (`padhakoo-v2`)
  - Verified: `padhakoo-logo.jpg` and `padhakoo-cheer.jpg` load (`naturalWidth > 0`) on Onboarding, sidebar, and Home coach card
- [x] **6. Login-first account screen + Guest fallback:** username & password sign-in/signup right on open, optional display name (defaults to username), recovery code flow, Guest tab
  - Verified: Onboarding UI renders cleanly at `1280px` and falls back smoothly when `MONGODB_URI` is unset
- [x] **7. Customizable goals (1–365 days), extra goals & Bonus XP:** presets (`7d`–`90d`), custom input, `CustomGoal` manager, amber bonus ring, `+Xm bonus` grid cells, `xp = baseXp + bonusXp`
  - Verified: seeded `14-day` plan (`60m` target, `90m` focused) displays `Bonus mode!`, `+30m bonus`, `210 XP (165 + 45 bonus)`, amber `D2 +30m` cell, and active `Daily math sprint` custom goal bar
- [x] **8. 4× daily Padhakoo reminders (`12:00 AM`, `6:00 AM`, `9:00 AM`, `11:00 AM`):** toggleable slots in Settings, goal-set / 25m-min / goal / bonus notifications, foreground checker, **Send test notification** button
  - Verified: Settings renders all 4 toggleable slots and test notification button; foreground checker and SW push handler include `slot` tag
- [x] **9. Single-secret backend (`MONGODB_URI` only):** `ServerConfig` model auto-generates & persists `jwtSecret` and VAPID keys inside MongoDB; `CRON_SECRET` is optional; `ReminderLog` unique index `{ userId, localDate, slot }`
  - Verified: `npm run typecheck`, `npm test` (20/20), `npm run build:server`, and unconfigured API smoke checks (`/api/health` → `200`, unconfigured DB/auth/push/cron → clean `503` without crashing)

## Part 3: Local testing with your MongoDB (After downloading code)
- [ ] Download code and open locally
- [ ] Install MongoDB Community (or use an Atlas free cluster)
- [ ] Create `.env` with **only** `MONGODB_URI` (no manual `JWT_SECRET`, `VAPID_*`, or `CRON_SECRET` required)
- [ ] Confirm `/api/health/db` returns `{ ok: true }` and auto-created keys appear in `serverconfigs` collection
- [ ] Test register/login across two browsers/devices (laptop + phone), offline-to-online sync, and logout isolation
- [ ] Test `Send test notification` and real Web Push reminder delivery

## Part 4: Hosting (When local DB testing passes)
- [ ] Push to GitHub (`.env` stays gitignored)
- [ ] Create Atlas free cluster & copy `MONGODB_URI`
- [ ] Deploy backend on Render with `MONGODB_URI`; verify `/api/health/db`
- [ ] Set Render URL in `vercel.json` and deploy frontend on Vercel
- [ ] Configure cron-job.org (`GET /api/health` at min `28,58` and `POST /api/cron/reminders` at min `0,30`)
- [ ] Install PWA on phone (iPhone: Add to Home Screen) and test closed-app notification

## Bugs Log
| Date | Bug | Cause / Symptom | Status |
|---|---|---|---|
| 2026-12-23 | `web-push` ESM import crash on server boot | Default import instead of namespace import (`import * as webpush from 'web-push'`) | Fixed |
| 2026-12-23 | `express-rate-limit` IPv6 key generator warning | Missing `ipKeyGenerator` wrapper on `req.ip` | Fixed |
| 2026-12-23 | Desktop Timer chips clipped `"Active Recall"` | Horizontal scroll container stayed single-line on desktop | Fixed |
| 2026-12-23 | Badges grid had orphan slot (7 badges) | Added 8th badge (`Bonus Flyer`) and switched to even 4×2 grid | Fixed |
| 2026-12-23 | `server/routes/sync.ts` TS2783 error | `durationDays` specified before spreading `user.plan` | Fixed |
| 2026-12-23 | `PlanPage` showed `Week 4 (d22–14)` on 14-day plan | Hardcoded start day `22` when `durationDays <= 30`; updated to compute exact ranges & label unused weeks `(optional)` | Fixed |
| 2026-12-23 | Leftover `studysprout-timer` notification tag in `pwa.ts` | Renamed to `padhakoo-alert` | Fixed |
