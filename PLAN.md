# Padhakoo: Plan

A calm, light, motivating study-timer web app with **Padhakoo** (3D hoopoe bird instructor mascot), built to run great on laptop and phone and install as a PWA.

## 1. User flow
1. Open the app → sign in or create an account with **username & password** (same account syncs across phone and laptop web).
2. If MongoDB is not connected (or you prefer local-only), tap **Guest** to start immediately on this device.
3. On **Home**, see Padhakoo's daily message, streak + plant stage, today's goal ring (with amber **Bonus mode!** when you exceed your target), XP (`base + bonus`), chart, today's plan task, extra custom goals, and due revisions.
4. Run a study session in **Timer** (1 Pomodoro of **25 minutes** completes today's simple daily minimum goal) → streak, XP, bonus minutes, and hours update automatically.
5. Customize any goal length (**1–365 days**) and add **Extra custom goals** in **Plan**.
6. Manage **Padhakoo daily reminders (12:00 AM, 6:00 AM, 9:00 AM, 11:00 AM)**, send a test notification, export/import backups, or manage your account in **Settings**.

## 2. Screens (5)
Bottom tab bar on phone (`<768px`), left sidebar on desktop.

| Screen | What's included |
|---|---|
| Onboarding | 3D Padhakoo logo, **Sign in / Create account** (username + password, optional display name, recovery code), plus **Guest** fallback |
| Home | Greeting, streak + plant stage, today's goal ring (amber bonus mode), `base + bonus` XP, Padhakoo daily coach card (`12 AM · 6 AM · 9 AM · 11 AM`), Start studying button, today/week/month/all-time totals, chart (Day/Week/Month), today's plan, extra custom goals preview, due revisions, 4×2 Milestones grid (8 badges including **Bonus Flyer**) |
| Timer | Technique chips, large countdown ring, Start/Pause/Resume/Stop, Skip break, optional topic, today's total, 25-min daily minimum note |
| Plan (Goals & Plan) | Level picker, **custom plan length (1–365 days, presets `7d`–`90d`)**, daily targets with accurate phase ranges, written goal, **Extra custom goals** (title, min/day, days, live bonus bar, delete), custom-length grid showing **done** and amber **bonus (`+Xm`)** cells, spaced repetition |
| Guide | 3-question method picker + cards for every study method with "Use this timer" + spaced repetition |
| Settings | Display name, custom timer durations, sound toggle, **4 toggleable Padhakoo reminder slots (`12:00 AM`, `6:00 AM`, `9:00 AM`, `11:00 AM`) + Send test notification**, account & sync, install app, JSON backup export/import (also accepts legacy `StudySprout` backups), reset data |

## 3. Study methods
| Method | Timer | Best for |
|---|---|---|
| Easy Start | 15 / 3 | Zero focus, procrastination |
| Pomodoro | 25 / 5 (long break 15 after 4 rounds) | **Simple daily minimum goal (1 session = 25 min)**, general study |
| 52/17 | 52 / 17 | Long reading, assignments |
| Deep Work 90 | 90 / 20 | Coding, projects, hard problems, bonus XP |
| Flowtime | Count up, break = focus ÷ 5 (auto-stop 4h) | When countdowns break flow |
| Active Recall | 30 / 5 | Exams, memorization |
| Feynman | 30 / 5 | Understanding tough concepts |
| Spaced Repetition | Review in 1, 3, 7, 14, 30 days | Long-term memory |
| Custom | 1–180 / 0–60 / 1–12 rounds | Anything |

## 4. Levels, customizable duration & Bonus system
| Level | Phase 1 | Phase 2 | Phase 3 | Phase 4 |
|---|---|---|---|---|
| Zero | 25 | 30 | 45 | 60 |
| Beginner | 45 | 60 | 75 | 90 |
| Regular | 90 | 120 | 150 | 180 |
| Hero | 180 | 210 | 240 | 240 |

- **Plan duration:** Any custom length from **1 to 365 days** (presets: `7, 14, 21, 30, 45, 60, 90`).
- **Extra custom goals:** Add separate goals with custom title, daily target (`15–480` min/day), and duration (`1–365` days).
- **Daily Bonus:** Every minute studied past your daily target counts as bonus (e.g., `60 min` target, `90 min` studied = **`+30 min bonus`**).
- **XP:** `baseXp = totalMinutes`, `bonusXp = totalBonusMinutes`, `xp = baseXp + bonusXp`.

## 5. Streak, Padhakoo mascot & notifications
- **Daily minimum goal:** 25 minutes (1 Pomodoro session).
- **Streak day counts:** 15+ minutes focused.
  - 1 missed day: streak protected with warning.
  - 2 consecutive missed days: streak resets to 0.
- **Plant growth:** 🌰 → 🌱 → 🌿 → 🌳
- **Badges (8 total, 4×2 grid):** First Step, 3-Day Spark, 7-Day Rhythm, 30-Day Habit, **Bonus Flyer (60 bonus min)**, 10 Hours, 50 Hours, 100 Hours.
- **3D Padhakoo mascot assets:**
  - `client/public/assets/padhakoo-logo.jpg` (standard coach avatar)
  - `client/public/assets/padhakoo-cheer.jpg` (celebration avatar for 25m min / goal / bonus unlocked)
  - PWA icons generated from mascot: `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`
- **Notification triggers:**
  - When a plan or extra custom goal is locked in
  - When the 25-minute daily minimum is completed
  - When the full daily target is reached / bonus minutes unlock
  - **4 daily check-in times:** **`12:00 AM` (`00:00`)**, **`6:00 AM` (`06:00`)**, **`9:00 AM` (`09:00`)**, **`11:00 AM` (`11:00`)** — each toggleable in Settings, skipped automatically once you hit 25 min that day
  - **Send test notification** button in Settings

## 6. Tech stack (MERN, free tools only)
| Layer | Tool | Hosting target |
|---|---|---|
| Frontend | React + Vite + TypeScript (strict) + Tailwind CSS + Recharts | Vercel |
| Backend | Node (>=22) + Express + TypeScript | Render (free) |
| Database | MongoDB + Mongoose | Local MongoDB or Atlas free |
| Reminders | Web Push (`web-push`) + in-app foreground checker + cron-job.org | Free |

- **Only `MONGODB_URI` is required.** `JWT_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, and `CRON_SECRET` are all **optional** — JWT signing and Web Push VAPID keys are auto-generated on first database connection and persisted in MongoDB (`ServerConfig` collection, `_id: 'padhakoo-secrets'`).
- **Guest mode:** Works completely without a database using `localStorage` (`padhakoo.v1`, with fallback read from legacy `studysprout.v1`).
- **Auth:** Username + password + one-time recovery code (bcrypt hashed, `HttpOnly` signed cookies). No email service required.
- **Single repo, single `package.json`:** `client/`, `server/`, `shared/`.

## 7. Hosting & Cron setup
1. **Local:** Install MongoDB Community, add `MONGODB_URI=mongodb://127.0.0.1:27017/padhakoo` to `.env`, run `npm run dev`.
2. **Atlas:** Create a free cluster and copy its connection string to `MONGODB_URI`.
3. **Render:** Build `npm install --include=dev && npm run build:server`, start `npm run start:server`, set **`MONGODB_URI`**.
4. **Vercel:** Set your Render URL in `vercel.json` (`/api/:path*` rewrite) and deploy (`npm run build:client`, output `client/dist`).
5. **cron-job.org (optional, for closed-app push & keeping Render awake):**
   - **Wake up:** `GET https://<render-url>/api/health` at minutes `28` and `58`.
   - **Reminders:** `POST https://<render-url>/api/cron/reminders` every 30 minutes (`0,30 * * * *`). Header `x-cron-secret` is only needed if you manually set `CRON_SECRET`.

### Notification note
- Foreground check-ins (while Padhakoo is open) and the **Send test notification** button work once browser permission is granted.
- Closed-app background Web Push requires `MONGODB_URI` + signed-in account + cron trigger (and on iPhone, adding Padhakoo to the Home Screen first).

## 8. Engineering rules
1. Timer runs from end timestamps, never raw `setInterval` ticks.
2. Streak, bonus minutes, XP, and stats are computed purely from sessions and goals.
3. Every session, custom goal, and review has a unique UUID to prevent duplicates during sync.
4. All dates use device local time (never `toISOString()`).
5. Server validates all auth, sync, and backup payloads strictly with Zod.

## 9. Later (v2)
Friends/leaderboard, optional dark mode, native Android wrapper.
