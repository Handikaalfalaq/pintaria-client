# Frontend Architecture — Pintaria Client

React + Vite + TypeScript frontend for Pintaria. The backend (Spring Boot + Postgres/Supabase) lives in a separate repo: [pintaria-server](https://github.com/Handikaalfalaq/pintaria-server) — see that repo's `docs/API_CONTRACT.md` for the full REST contract and `docs/PRD.md` for product/gameplay rules.

## 1. Structure

```
pintaria-client/
├── docs/
│   ├── FRONTEND.md                       this file
│   └── pintaria-game-experience.html     gameplay UI prototype (open directly in a browser)
└── src/
    ├── components/
    │   ├── platform/       dashboard/management components (login, admin, teacher)
    │   └── games/
    │       └── tug-of-war/  components specific to the Math Tug of War game, isolated
    ├── pages/
    │   ├── admin/           school-staff CRUD pages (student, class group, subject, question bank, question set, teacher, audit log)
    │   ├── superadmin/       super-admin-only pages (school management)
    │   └── teacher/          game session lifecycle pages (create, host, history, leaderboard)
    ├── hooks/
    │   └── useAuth.tsx       auth state, login/logout, session refresh
    ├── context/
    │   └── LanguageContext.tsx   EN/ID toggle (see §4)
    ├── i18n/
    │   └── translations.ts   nested translation dictionary
    ├── lib/
    │   ├── api.ts            REST client for Spring Boot
    │   ├── gameApi.ts        REST client for the gameplay endpoints + shared types
    │   └── realtime.ts       Supabase Realtime (Postgres Changes) client
    └── styles/
```

Principle: **game components never import platform global state directly** — communication happens via game-specific props/context, so new games can be added without touching platform code (mirrors the backend's platform/game-engine split — see the server repo's `TECH_SPEC.md` §1).

## 2. Environment Variables

`.env` (not committed — copy from `.env.example`):

```
VITE_API_BASE_URL=http://localhost:8080
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

`VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` point at the local Supabase CLI stack for local dev (`http://127.0.0.1:54321` + the local anon key from `npx supabase start`), or the real Supabase project for production. They're required even though the frontend doesn't talk to Postgres directly — Supabase Realtime (Postgres Changes) is a separate client-side subscription used for live gameplay sync (see §3).

## 3. Auth & API Calls

- `lib/api.ts` wraps `fetch` against `VITE_API_BASE_URL`, attaching `Authorization: Bearer <token>` from `useAuth()`'s in-memory token (never `localStorage`, to mitigate XSS). A refresh token lives in an httpOnly cookie set by the backend.
- `lib/gameApi.ts` mirrors the backend's gameplay DTOs exactly (`GameSessionResponse`, `AnswerResponse`, `LeaderboardIndividualEntry`, etc.) — keep these in sync with the server repo's `docs/API_CONTRACT.md` §6 whenever the backend's response shapes change.
- The server is the sole source of truth for scores and session state (see the server repo's `docs/PRD.md` §6A.6) — the client never computes a score locally, it only ever displays what the last REST response or realtime row change contained.

## 4. Realtime Sync (Gameplay)

- `lib/realtime.ts` subscribes directly to Postgres row changes on `game_session`, `game_session_team`, and `game_session_participant` via Supabase Realtime (Postgres Changes) — not a manually-broadcast channel.
- The gameplay realtime channel uses a JWT scoped to `game_session_id` (issued by the backend), separate from the school-staff login JWT.
- Reconnect = re-subscribe + re-fetch current state from the REST API — there's no client-side event replay to build, since nothing is ever stored only as a one-shot message.

## 5. Language Toggle (i18n)

- `context/LanguageContext.tsx` exposes `useLanguage()` → `{ language, toggleLanguage, t }`.
- `t(key, vars?)` resolves a dotted path into `i18n/translations.ts` (e.g. `t('dashboard.menu.gameSession')`), falls back to the Indonesian entry if an English one is missing, and supports `{var}` interpolation.
- Selected language persists in `localStorage` (key `pintaria-language`) and syncs to `<html lang>`.
- The toggle UI lives in exactly one place: `components/platform/LanguageToggle.tsx`, mounted globally in `App.tsx` — don't add per-page toggles.
- UI copy strings are authored in Indonesian first (the `id` dictionary is the source of truth for wording); the `en` dictionary is a translation of that copy, not the other way around.

## 6. Running & Deployment

```bash
npm install
npm run dev       # http://localhost:5173
npx tsc --noEmit  # typecheck
npm run build     # production build → dist/
```

Deploys to Vercel/Netlify, auto-deploy from the tracked branch (see `README.md` for the branch flow). Render cold starts on the backend are surfaced via `components/platform/ColdStartBanner.tsx` — a first request slower than ~3 seconds shows a "server is waking up" state instead of looking broken.
