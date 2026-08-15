# Pintaria — Client

Frontend (React + Vite + TypeScript) for **Pintaria**, an interactive
educational game platform for school students — starting with the **Math
Tug of War** game. The backend lives in a separate repo:
[pintaria-server](https://github.com/Handikaalfalaq/pintaria-server).

- [`docs/FRONTEND.md`](docs/FRONTEND.md) — frontend architecture, env vars, i18n, realtime sync (read this first)
- [`docs/pintaria-game-experience.html`](docs/pintaria-game-experience.html) — gameplay UI prototype (open directly in a browser)
- Product requirements, database schema, and the REST API contract live in the [pintaria-server](https://github.com/Handikaalfalaq/pintaria-server) repo's `docs/` folder

## Running

Prerequisites: Node.js 20+.

```bash
cp .env.example .env # fill in VITE_API_BASE_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

Open `http://localhost:5173`.

## Branch Flow

`init` → `dev` → `prod`. New changes land on `init`, get merged into `dev`
for staging, then `dev` gets merged into `prod` for release.

## Implementation Status

Verified clean with `npx tsc --noEmit` and `npm run build` — not yet run
end-to-end against a real Supabase project + deployed backend (needs real
credentials).

**Done:**
- Landing page, login (+ auto session refresh on reload), full student token-join flow with every state described in the server repo's `docs/PRD.md` §5.6
- Student-phone gameplay in personal mode (`components/games/tug-of-war/StudentGameplay.tsx`) and Sharing/Take-turns mode (`StudentGameplaySharing.tsx`), host TV screen (`pages/teacher/HostGameSessionPage.tsx`) with a rope visual (2 teams) & progress bars (>2 teams), live join/disconnect/reconnect notifications via Supabase Presence, manual team assignment in the lobby with a team-size fairness warning
- Realtime via Supabase Postgres Changes with a JWT token scoped to `game_session_id`
- Dashboard with a role-based menu, teacher/class-group/student/subject/question-bank/question-set CRUD, Excel import (teachers, students, question bank) with preview-before-commit, individual/team leaderboard, audit log, school management (Super Admin), create game session (random or from a question set) & game session history
- Login & join-token rate limiting handled server-side, surfaced in the UI
- Render cold-start loading state (`ColdStartBanner`)
- EN/ID language toggle (see `docs/FRONTEND.md` §5)

**Not yet done / known gaps:**
- Profile/student photo upload UI isn't wired up to the management pages yet
- Onboarding checklist
- Never tested live against a real Supabase Realtime project (needs real credentials) — local testing uses the local Supabase CLI stack
