# Personal Productivity OS

A production-style personal productivity workspace: advanced tasks, habit tracking, goal management, daily wellness check-ins, real analytics and an AI productivity coach powered by Google Gemini.

Built with Next.js (App Router), React 19, TypeScript, Tailwind CSS, Framer Motion, Recharts and a server-side SQLite database. A Supabase/PostgreSQL schema with Row Level Security is included for the managed deployment.

---

## 1. What is included

| Area | Implemented |
| --- | --- |
| Authentication | Email + password registration, login, logout, password recovery, httpOnly sessions, password change, account deletion |
| Dashboard | Today's priorities, upcoming deadlines, KPI cards, weekly/monthly charts, habit overview, goal overview, recent activity |
| Tasks | CRUD, priorities, statuses, categories, start/due dates, estimated vs actual hours, tags, notes, 7 saved views, search, filters, sorting, calendar view, inline priority change |
| Habits | Monthly calendar grid, daily check-offs, weekly sections, streaks, missed-day tracking, monthly consistency, 12-week heatmap, create/edit/archive/delete, month navigation, history preserved |
| Goals | Daily/weekly/monthly/yearly/long-term goals, milestones, progress tracking, completion, archive, progress bars |
| Wellness | Mood, energy, stress, sleep duration/quality, reflection, notes, 30-day trends, history |
| Analytics | Completion rates, productivity score, habit consistency, streaks, goal achievement, overdue stats, category time, heatmap, wellness trend, filters by date range/week/month/year/category |
| AI assistant | Server-side Gemini chat grounded in your real tasks, habits, goals and check-ins, connection test, configurable model, rate limiting |
| Settings | Profile, timezone, theme, notifications, AI model, JSON/CSV export, password change, delete account |
| Security | Server-side sessions, scrypt password hashing, per-user queries, input validation with Zod, security headers, API key never exposed |

Every statistic is computed from database records. There is no mock data, no fake charts and no localStorage-backed database. `localStorage` is used only for the theme and sidebar-collapse UI preferences.

---

## 2. Quick start

Requirements: Node.js 22+ (Node 24 recommended) and npm.

```bash
npm install
cp .env.example .env.local
# edit .env.local (see below)
npm run dev
```

Open the printed local URL and register your own account.

In this environment a demo workspace is already available for the preview:

- Email: `demo@productivity.os`
- Password: `demo12345`

The demo credentials card on the sign-in screen is controlled by `NEXT_PUBLIC_DEMO_HINT=1` (set to `1` in `.env.local` here, `0` in `.env.example`).

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | SQLite path, e.g. `file:./db/custom.db`. Created automatically. |
| `APP_URL` | recommended | Base URL used in password-reset links. |
| `GEMINI_API_KEY` | for AI | Google AI Studio key. Server-side only. |
| `GEMINI_MODEL` | optional | Default model, e.g. `gemini-2.5-flash`. |
| `RESEND_API_KEY` / `RESEND_FROM_EMAIL` | optional | Send password-reset emails through Resend. |
| `NEXT_PUBLIC_DEMO_HINT` | optional | Show demo credentials on the login screen (1/0). |

Never commit `.env.local`. `.env.example` contains placeholders only.

### Gemini setup

1. Create a key in Google AI Studio: https://aistudio.google.com/apikey
2. Put it in `.env.local` as `GEMINI_API_KEY=...`.
3. Restart the dev server.
4. Open Settings → Gemini AI → **Test connection**, or use the AI Assistant page.

The key is read from the server environment and sent only to `generativelanguage.googleapis.com`. It is never included in client bundles, API responses or localStorage.

---

## 3. Database

### Local runtime (default)

The app runs on a real SQLite database through Node's built-in `node:sqlite` driver (no native build step). The schema is created automatically on first request and includes:

- `users`, `sessions`, `password_resets`
- `tasks`, `habits`, `habit_completions`
- `goals`, `goal_milestones`
- `daily_checkins`, `user_preferences`
- foreign keys, check constraints, unique constraints and indexes
- WAL mode for reliable writes

All writes go through parameterized statements and every query is scoped by `user_id`. Deleting a user cascades to all of their records.

### Supabase / PostgreSQL (managed deployment)

`supabase/schema.sql` contains the equivalent managed schema:

- tables with primary keys, foreign keys to `auth.users`, check constraints and indexes
- `updated_at` triggers
- a trigger that creates a profile + preferences row on signup
- **Row Level Security enabled on every table**, with `select / insert / update / delete` policies scoped to `auth.uid() = user_id`
- public access revoked from the anon role

Run it in the Supabase SQL editor after creating a project. The schema is ready for the managed backend; wiring the Next.js data layer to Supabase's PostgREST/Auth endpoints is the remaining production step and requires your live project credentials to build and verify. The local SQLite path is fully functional and testable today.

---

## 4. API overview

All routes require a session cookie and return `{ data }` or `{ error }`.

```
POST   /api/auth/register        POST /api/auth/login
POST   /api/auth/logout          GET  /api/auth/me
POST   /api/auth/forgot         POST /api/auth/reset

GET    /api/tasks?view=&search=&category=&priority=&status=&sort=
POST   /api/tasks               PATCH/DELETE /api/tasks/:id

GET    /api/habits              POST /api/habits
PATCH/DELETE /api/habits/:id    GET/POST /api/habits/completions

GET    /api/goals               POST /api/goals
PATCH/DELETE /api/goals/:id     POST /api/goals/:id/milestones
PATCH/DELETE /api/goals/milestones/:id

GET    /api/checkins?from=&to=  POST /api/checkins

GET/PATCH /api/preferences      GET /api/dashboard
GET    /api/analytics?preset=&from=&to=&category=

POST   /api/ai/chat             GET/PATCH /api/ai/status
POST   /api/ai/test

GET    /api/export?format=json|csv
PATCH/POST/DELETE /api/profile
```

Analytics and dashboard payloads are computed server-side from real rows; the browser never calculates the headline numbers.

---

## 5. Security

- Passwords hashed with `scrypt` (16-byte random salt, 64-byte hash) and compared with `timingSafeEqual`.
- Session tokens are random 32-byte values; only their SHA-256 hash is stored. Cookies are `httpOnly`, `sameSite=lax`, `secure` in production, 30-day expiry.
- Every data query filters by `user_id`; cross-user writes return 404 (verified in testing).
- Zod validation on every write endpoint; numeric/date constraints also enforced in SQLite.
- Gemini key is server-only; requests are rate-limited per user (20 messages / 10 minutes).
- Security headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`.
- Password reset tokens are single-use and expire after one hour. Without an email provider the reset link is returned only in non-production for local use.

---

## 6. Testing performed

Executed with Playwright against the running dev server (results in the final report):

1. Create a task through the UI → visible; refresh → still present.
2. Complete a task inline → status becomes Completed.
3. Edit a task → title changes; delete → row removed.
4. Create a habit, check it, refresh → still checked.
5. Create a goal, add a milestone, toggle it → 1/1 done.
6. Switch to light theme → `data-theme=light`; reload → theme persists.
7. Export JSON → 200 with all collections; export CSV → 200 ZIP.
8. AI request without a key → 503 with a clear message.
9. Logout and log back in → data still present.
10. Second account cannot see or modify the first account's tasks (404).
11. Desktop and mobile screenshots captured; no browser console errors except the expected 503 from the AI-without-key test.

Not executed: a live Gemini call (no API key in this environment) and a live Supabase connection (no project credentials). Those require the configuration above.

---

## 7. Deployment

### Vercel

```bash
npm run build
```

1. Push the repository to GitHub.
2. Import it in Vercel.
3. Set the environment variables (`DATABASE_URL` must point to a persistent volume; Vercel's ephemeral filesystem is not persistent, so use a managed database or a mounted volume).
4. Deploy.

For a persistent production database use the Supabase schema in this repository, or any managed Postgres, and point the data layer at it. SQLite on a persistent volume (Fly.io, Railway, Docker) also works for single-instance deployments.

### Self-hosted

```bash
npm run build
npm start          # serves on 0.0.0.0:3000
```

Set `DATABASE_URL=file:/absolute/path/to/data.db` to a path on a persistent disk.

### Docker (optional)

```dockerfile
FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN npm run build
ENV DATABASE_URL=file:/data/productivity.db
EXPOSE 3000
CMD ["npm", "start"]
```

Mount `/data` so the database survives container restarts.

---

## 8. Project structure

```
app/
  (app)/              # authenticated pages (dashboard, tasks, habits, goals, wellness, analytics, assistant, settings)
  api/                # route handlers (auth, tasks, habits, goals, check-ins, analytics, AI, export)
  reset/              # password reset page
components/
  auth/ shell/ ui/ providers/ dashboard/ tasks/ habits/ goals/
  wellness/ analytics/ assistant/ settings/ charts/
lib/
  db.ts               # SQLite connection + schema
  repository.ts       # all data access
  analytics.ts        # dashboard + analytics computations
  ai.ts               # Gemini client + productivity context
  auth.ts             # sessions, hashing, password reset
  validate.ts         # Zod schemas
supabase/schema.sql   # PostgreSQL schema + RLS policies
scripts/              # local test and screenshot scripts (not part of the app)
```

---

## 9. Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | TypeScript check |

---

## 10. Notes and limitations

- Gemini requires a valid API key. Without it the assistant UI stays available but replies with a 503 and a setup message.
- Password recovery emails need a Resend (or custom SMTP) configuration. In development the reset link is returned in the response so the flow can be tested.
- The Supabase schema and RLS are ready, but the live Supabase adapter is not wired into this build; it needs your project URL/keys to implement and verify. The included SQLite backend is the working persistence layer.
- Deleting an account removes every associated record permanently.
# todo-list-abdulaziz
