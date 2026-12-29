# To-Do List App (React + TypeScript + Redux Toolkit + MUI + Framer Motion)

This repository is a local prototype for a modern To-Do list app.

Features
- Vite + React + TypeScript
- Redux Toolkit for state management (tasks + productivity settings)
- Material UI for UI components
- Framer Motion for animations
- Responsive workspace navigation with light and dark appearance
- Quick task search with `/` to focus and `Esc` to clear
- Keyboard-first Command Center with `Ctrl/⌘ K`
- Daily completion streaks with a softly animated header flame
- Focus mode and Pip, a five-tier progress companion with late-day time-pressure moods
- Bulk-select and confirm deletion of visible tasks
- Calendar, scheduling, priority matrix, analytics, history, and reusable task bucket
- Day flow timeline with editable task time ranges, one-tap activity logs, idle-time estimates, and day history
- Reusable leisure ideas with hover reminders
- Separate New Year resolution check-ins, backdated check-ins, and per-resolution streak records
- Per-account LocalStorage recovery while Firestore syncs
- Cross-device Firestore sync for tasks, completion history, tracker data, leisure ideas, resolutions, categories, and deletions

Quick start

1. Install dependencies

```powershell
npm install
```

2. Run dev server

```powershell
npm run dev
```

Open http://localhost:5173 in your browser.

Notes
- The workspace honors the system reduced-motion preference for transitions.
 
Firebase
- This project now uses Firebase for authentication (anonymous) and Firestore for persisting tasks and productivity settings.
- Firestore sync tracks each device’s last server snapshot and locally changed tasks, then merges in transactions so stale caches or device clock differences do not overwrite newer task edits.
- Create a `.env` file with the following variables (or set them in your environment):

```
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

After setting the vars, run `npm install` and `npm run dev` as above.
