# ClassLedger — Tuition Attendance Tracker

A fast, mobile-first, offline-ready attendance web app for solo tuition teachers, backed by Firebase Authentication and Cloud Firestore (free Spark plan).

## Firebase Setup (Free Spark Plan)

1. **Create a Firebase project** at [console.firebase.google.com](https://console.firebase.google.com/) (no billing / Blaze plan required).
2. **Enable Email/Password Auth**:
   - Go to **Build → Authentication → Sign-in method** and enable **Email/Password**.
   - Go to **Authentication → Users** and click **Add user** to create your personal login email and password.
3. **Create Firestore Database**:
   - Go to **Build → Firestore Database → Create database** (start in production mode).
   - Open the **Rules** tab, paste the contents of [firestore.rules](firestore.rules), and click **Publish**.
4. **Configure Environment Variables**:
   - Copy `.env.example` to `.env` and fill in your `VITE_FIREBASE_*` keys from **Project Settings → General → Your apps (Web app)**.
   - Never commit `.env` (it is ignored by `.gitignore`).

## Setup & Run

```bash
npm install
npm run dev
```

*(On Windows PowerShell, if script execution policy blocks `npm`, use `npm.cmd` or double-click `start.bat`.)*

Run unit tests, linter, and production build:

```bash
npm test
npm run lint
npm run build
```

## Features

- **Email/Password Login**: Protected routes with persistent login across refreshes and a **Log out** button in **Settings**.
- **Offline-Ready Firestore**: Uses IndexedDB local cache (`persistentLocalCache`) so marking works with a weak connection and syncs automatically; one document per batch per date (`users/{uid}/attendance/{batchId}_{YYYY-MM-DD}`).
- **Dashboard**: Shows today's batches with **Marked** / **Not marked yet** status, a one-tap **Take attendance** / **Edit** button, and the top 3 students below the low-attendance threshold.
- **Batches & Students**: Add, edit, and delete batches and students with phone validation and protected batch deletion.
- **Fast Attendance Marking**: Date picker with `<` / `>` arrows, weekday-first batch selector, **Mark all present** / **Mark all absent**, large `P · Present` / `A · Absent` / `Unmarked` tap rows, sticky Save bar, and unsaved-changes warnings.
- **Records & Notebook Register Export**: Monthly `P/A/-` grid with sticky student column, configurable low-attendance threshold, student detail modal, and styled **Excel (`.xlsx`)** / **CSV** register export.

## Install as a Mobile App (PWA)

Deploy the built app to any HTTPS host (e.g. **Vercel** using `vercel.json` or **Netlify** using `public/_redirects`), or open it over `localhost`:

- **Android (Chrome)**:
  1. Open the app URL in Chrome.
  2. Tap **Settings** in the app header → **Install app** (or Chrome's **⋮** menu → **Install app** / **Add to Home screen**).
- **iPhone / iPad (Safari)**:
  1. Open the app URL in **Safari**.
  2. Tap the **Share** button (square with upward arrow) at the bottom of Safari.
  3. Scroll down and tap **Add to Home Screen** → **Add**.

## Backup & Import (JSON)

1. Tap **Settings** in the top-right header.
2. **Backup**: Tap **Download JSON backup** to export all batches, students, and attendance records from Firestore as a `.json` file.
3. **Import from backup**: Tap **Choose JSON backup file**, select an existing Stage 5 or Stage 7 `.json` backup, review the validated summary (`X students, Y batches, Z records`), and tap **Confirm import** to write the data into Firestore.
