# Padhakoo

A calm, motivating study-timer web app & installable PWA featuring **Padhakoo**, a friendly 3D bird study coach with streak flames. Built with React, Vite, TypeScript, Tailwind CSS, Recharts, Express, and MongoDB/Mongoose.

## Key Features
- **3D Padhakoo Mascot Coach**: Friendly daily check-ins, celebrating when you light your streak flame (15 min), complete your 25-min daily minimum, hit your daily goal, or unlock Bonus XP.
- **Username & Password Accounts**: Sign in on both phone and laptop web to sync your sessions, custom goals, plan, and revisions across devices. Works fully in **Guest Mode** when no database is configured.
- **Single-Secret Setup (`MONGODB_URI` only)**: No manual `JWT_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, or `CRON_SECRET` required. Padhakoo automatically generates and stores its JWT signing key and Web Push VAPID keys inside MongoDB (`ServerConfig` collection) on first connection.
- **Customizable Goals & Bonus XP**:
  - Choose any plan duration (`1–365` days; presets: `7, 14, 21, 30, 45, 60, 90`).
  - Add **Extra Custom Goals** with custom daily targets and durations.
  - Simple daily minimum goal = **25 minutes (1 Pomodoro session)**.
  - Exceeding your daily target unlocks **Bonus Minutes & Bonus XP** (e.g. `60m` target, `90m` studied = `+30m bonus` and `+30 bonus XP`).
- **4x Daily Motivating Notifications**:
  - Scheduled for **12:00 AM**, **6:00 AM**, **9:00 AM**, and **11:00 AM** local time (each slot individually toggleable in Settings).
  - Also fires when a new goal is locked in, when your 25-min minimum finishes, when your full goal finishes, and when bonus minutes unlock.
  - Includes a **Send test notification** button in Settings.
- **8 Study Techniques**: Easy Start (15/3), Pomodoro (25/5, long break 15 after 4 rounds), 52/17, Deep Work (90/20), Flowtime (counts up, auto-stops at 4h), Active Recall (30/5), Feynman (30/5), and Custom.
- **Spaced Repetition**: Automatic review scheduling (`1, 3, 7, 14, 30` days).
- **Backup & Restore**: Export/import validated JSON backups (also imports legacy `StudySprout` backups cleanly).

## Local Development

```bash
npm install
npm run dev
```

App runs on `http://localhost:3000` (Express + Vite middleware in one process).

## Environment Variables

Only **one** secret is required for full cross-device sync and push notifications:

```env
MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/padhakoo
```

Optional overrides (if you want to supply your own instead of auto-generating them in MongoDB):
- `JWT_SECRET`
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT`
- `CRON_SECRET`

## Cron Setup (for background 4x daily Web Push)

Point a free scheduler (such as cron-job.org) at:
- **Method**: `POST`
- **URL**: `https://<your-render-app>.onrender.com/api/cron/reminders`
- **Schedule**: Every 30 minutes (`0,30 * * * *`)
- **Header**: Only needed if you manually set `CRON_SECRET` (`x-cron-secret: <your-secret>`). Without `CRON_SECRET`, the route is rate-limited and deduplicates sends per user/day/slot in MongoDB.

## Scripts

- `npm run dev` — Single-process dev server on port 3000
- `npm run typecheck` — Strict TypeScript check for client & server
- `npm test` — Vitest unit tests (streak, bonus XP, dates, timer, storage, merge)
- `npm run build` — Builds `client/dist` and `dist-server/index.js`
- `npm run start:server` — Starts production Express server

## Hosting Notes
- **Frontend (Vercel)**: `vercel.json` builds `client/dist` and rewrites `/api/:path*` to your Render backend URL. Update `YOUR-RENDER-APP.onrender.com` in `vercel.json` before deploying.
- **Backend (Render free)**: Build `npm install --include=dev && npm run build:server`, start `npm run start:server`, set `MONGODB_URI`.
