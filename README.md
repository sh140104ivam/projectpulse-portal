# ProjectPulse

A Client & Project Management SaaS portal for IT consulting teams. Admins and managers run client engagements (projects, Kanban boards, KPIs, audit trail, exportable status reports) while clients get a secure, read-only window into their own projects.

| | |
|---|---|
| **Frontend** | React 18 + Vite, Tailwind CSS, Lucide icons, Recharts, `@hello-pangea/dnd` (drag & drop), react-hot-toast |
| **Backend** | Node.js + Express REST API, JWT auth, bcrypt hashing (`bcryptjs`), Zod validation, PDFKit |
| **Database** | PostgreSQL via Prisma ORM |
| **Ops** | Single-image `Dockerfile`, `docker-compose.yml`, `render.yaml`, `.env.example` files |

---

## Demo credentials

The seed script creates these accounts. The login page also has one-click **Login as Admin / Manager / Client** buttons that use them.

| Role | Email | Password | What they can do |
|---|---|---|---|
| Admin | `admin@projectpulse.io` | `Admin@123` | Everything: all projects, assign managers, global activity feed, change user roles |
| Manager | `manager@projectpulse.io` | `Manager@123` | Create/edit/delete **their own** projects, run Kanban boards, export reports |
| Client | `client@projectpulse.io` | `Client@123` | Read-only view of projects assigned to them, milestones, report downloads |

> Set `VITE_ENABLE_DEMO_LOGIN=false` (and don't seed) for a real production deployment, and change/delete these accounts.

---

## Features

1. **RBAC auth**: JWT login/signup, protected routes in the UI, role middleware + row-level scoping in the API. Public sign-up always creates a `Client`; Admins promote users from **Team & Roles**.
2. **Projects**: CRUD with name, description, client, manager, budget, deadline, status. Clients only ever see projects assigned to them (other IDs return 404).
3. **Kanban board**: To Do / In Progress / Review / Done. Drag & drop persists to the DB (order within a column too), priority filter, create/edit/delete tasks. Optimistic updates with automatic rollback on failure. Clients get a read-only board.
4. **KPI dashboard**: Total Projects, Active Tasks, Completion Rate, Overdue Tasks; task-status donut, project-progress bars, priority breakdown, upcoming deadlines, recent activity. Auto-refreshes every 30 s and on window focus.
5. **Audit log**: every key action is written in the same DB transaction as the change itself (project created/updated/deleted, task created/updated/moved/deleted, report exported). Per-project timeline tab + Admin-only global feed with pagination.
6. **Reports**: **Export CSV** and **Export PDF** on every project page (project details, KPI metrics, task list, recent activity). CSV cells are protected against spreadsheet formula injection.
7. **UX**: collapsible sidebar (remembered), mobile drawer, top search (filters projects), loading skeletons, empty/error states with retry, form validation (client + server), toast notifications, error boundary.

---

## Quick start with Docker (recommended)

```bash
cp .env.example .env
# put a real secret in .env:
sed -i "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env      # macOS: sed -i '' ...

docker compose up --build
```

Open <http://localhost:4000> and click a demo button. On first start the container applies the schema (`prisma db push`) and seeds demo data (only when the DB has no users).

## Local development (no Docker)

Prerequisites: Node.js 18.18+ (20 recommended) and a PostgreSQL 14+ database.

```bash
# 1. Database (example using Docker just for Postgres)
docker run -d --name pp-db -p 5432:5432 \
  -e POSTGRES_USER=projectpulse -e POSTGRES_PASSWORD=projectpulse -e POSTGRES_DB=projectpulse postgres:16-alpine

# 2. Backend  (http://localhost:4000)
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma db push          # creates tables
npm run db:seed             # demo data
npm run dev

# 3. Frontend (http://localhost:5173), in a second terminal
cd frontend
cp .env.example .env        # optional
npm install
npm run dev
```

The Vite dev server proxies `/api` to `localhost:4000`, so no CORS setup is needed.

Reset the database to a clean seeded state at any time: `cd backend && npm run db:reset`.

> **Lockfiles:** none are committed yet. Run `npm install` in `backend/` and `frontend/` once and commit the generated `package-lock.json` files for reproducible builds (then you can switch the Dockerfile to `npm ci`).

---

## Project structure

```
projectpulse/
├── Dockerfile                 # builds React, bundles it into the API image
├── docker-compose.yml         # app + postgres
├── render.yaml                # Render blueprint
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma      # DB schema
│   │   └── seed.js            # demo data
│   ├── docker-entrypoint.sh   # db push -> (seed) -> start
│   └── src/
│       ├── app.js / server.js
│       ├── config/            # env validation, Prisma client
│       ├── routes/            # route table + middleware wiring
│       ├── controllers/       # HTTP handlers (auth, users, projects, tasks, dashboard, activity, reports)
│       ├── services/          # access rules (RBAC scope), audit logging, report builder (CSV/PDF)
│       ├── middleware/        # authenticate/authorize, validate (Zod), error handling
│       ├── validators/        # Zod schemas
│       └── utils/             # ApiError, serializers, labels
└── frontend/
    └── src/
        ├── pages/             # Login, Signup, Dashboard, Projects, ProjectDetail, ActivityPage, Team
        ├── components/
        │   ├── layout/        # AppLayout (sidebar, navbar, search)
        │   ├── kanban/        # KanbanBoard, TaskCard, TaskModal
        │   ├── projects/      # ProjectCard, ProjectFormModal, MilestonesTab
        │   ├── activity/      # ActivityTimeline
        │   └── ui/            # Modal, Badge, Avatar, Field, States, route guards…
        ├── context/           # AuthContext
        └── lib/               # api client, constants, utils
```

---

## Database schema

Defined in `backend/prisma/schema.prisma`; tables are snake_case (`@@map`).

| Table | Columns |
|---|---|
| `users` | id, name, email (unique), password_hash, role (`Admin` \| `Manager` \| `Client`), created_at |
| `projects` | id, name, description, client_id → users, manager_id → users, budget (decimal), deadline, status (`PLANNING` \| `ACTIVE` \| `ON_HOLD` \| `COMPLETED`), created_at |
| `tasks` | id, project_id → projects (cascade), assignee_id → users (nullable), title, description, status (`TODO` \| `IN_PROGRESS` \| `REVIEW` \| `DONE`), priority (`LOW` \| `MEDIUM` \| `HIGH`), due_date, created_at |
| `audit_logs` | id, project_id → projects (nullable, `SET NULL`), user_id → users, action, created_at |

Two small additions beyond the required columns, both on `tasks`:
- `is_milestone` (bool): powers the client-facing **Milestones** tab.
- `position` (int): persists card order inside a Kanban column.

`audit_logs.project_id` is nullable so the "project deleted" entry survives in the global feed after the project row is gone.

## Access rules

| Action | Admin | Manager | Client |
|---|:-:|:-:|:-:|
| See projects | all | ones they manage | ones assigned to them |
| Create project | ✅ (pick any manager) | ✅ (becomes manager) | ❌ |
| Edit / delete project | ✅ | own projects only | ❌ |
| Create / edit / move / delete tasks | ✅ | own projects only | ❌ (read-only) |
| Milestones, activity timeline, CSV/PDF export | ✅ | own projects | assigned projects |
| Global activity feed, user roles | ✅ | ❌ | ❌ |

Anything outside a user's scope returns `404` rather than `403`, so project IDs can't be probed.

---

## API reference

Base path `/api`. All routes except `auth/*` and `health` need `Authorization: Bearer <jwt>`. Errors return `{ "message": "...", "details": [{ "field", "message" }] }`.

### Auth
| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `{ name, email, password }` | Creates a **Client**. Password ≥ 8 chars, letter + number. |
| POST | `/auth/login` | `{ email, password }` | → `{ token, user }` |
| GET | `/auth/me` | | Current user |

### Users (Admin / Manager)
| Method | Path | Notes |
|---|---|---|
| GET | `/users?role=Client` or `?team=true` | `team=true` → Admins + Managers (for assignee / manager pickers) |
| PATCH | `/users/:id/role` | **Admin only**, body `{ role }`, cannot change own role |

### Projects
| Method | Path | Notes |
|---|---|---|
| GET | `/projects?q=&status=` | Scoped by role; includes `stats` and `canEdit` |
| POST | `/projects` | Admin/Manager. `{ name, description?, clientId, managerId? (Admin), budget, deadline, status }` |
| GET | `/projects/:id` | |
| PATCH | `/projects/:id` | Admin / owning Manager, partial update |
| DELETE | `/projects/:id` | Admin / owning Manager; tasks cascade |

### Tasks
| Method | Path | Notes |
|---|---|---|
| GET | `/projects/:id/tasks?priority=HIGH` | Any user with access to the project |
| POST | `/projects/:id/tasks` | `{ title, description?, status?, priority?, assigneeId?, dueDate?, isMilestone? }` |
| PATCH | `/tasks/:id` | Partial update (not status) |
| PATCH | `/tasks/:id/move` | `{ status, index? }`: move/reorder across columns; logs "from X to Y" |
| DELETE | `/tasks/:id` | |

### Dashboard, activity, reports
| Method | Path | Notes |
|---|---|---|
| GET | `/dashboard` | KPIs, status/priority breakdowns, project progress, upcoming deadlines, recent activity |
| GET | `/projects/:id/activity?limit=&cursor=` | Per-project timeline (cursor-paginated) |
| GET | `/activity?limit=&cursor=` | **Admin only** global feed |
| GET | `/projects/:id/report.csv` | CSV download |
| GET | `/projects/:id/report.pdf` | PDF download |
| GET | `/health` | Liveness probe (no auth) |

---

## Environment variables

**Backend** (`backend/.env`; in Docker these are set by `docker-compose.yml`)

| Variable | Required | Description |
|---|:-:|---|
| `DATABASE_URL` | ✅ | Postgres connection string |
| `JWT_SECRET` | ✅ | ≥ 32 chars in production (`openssl rand -hex 32`) |
| `JWT_EXPIRES_IN` | | Default `7d` |
| `CLIENT_ORIGIN` | | Comma-separated allowed browser origins (only needed when the frontend is hosted separately) |
| `SERVE_CLIENT` | | `true` → Express serves the built React app from `./public` |
| `SEED_ON_START` | | `true` → Docker entrypoint seeds demo data if the DB has no users |
| `PORT`, `NODE_ENV` | | Defaults `4000`, `development` |

**Frontend** (`frontend/.env`, build-time)

| Variable | Description |
|---|---|
| `VITE_API_URL` | API base URL. Leave empty for same-origin `/api`. Example for a split deploy: `https://api.example.com/api` |
| `VITE_ENABLE_DEMO_LOGIN` | `false` hides the demo buttons |

---

## Deployment

### Option A: Render (one service + Postgres)
1. Push this repo to GitHub.
2. Render dashboard → **New + → Blueprint** → select the repo. `render.yaml` provisions the Postgres database and a Docker web service, generates `JWT_SECRET`, and wires `DATABASE_URL`.
3. First boot applies the schema and seeds demo data (`SEED_ON_START=true`). Remove that variable afterwards if you don't want demo data.

Note: Render's free Postgres tier is time-limited; use a paid plan for anything permanent.

### Option B: Railway
1. **New Project → Deploy from GitHub repo** (Railway detects the root `Dockerfile`), then **+ New → Database → PostgreSQL**.
2. On the app service set: `DATABASE_URL` = the Postgres plugin's connection URL (reference variable), `JWT_SECRET` (random 64 hex), `NODE_ENV=production`, `SERVE_CLIENT=true`, `SEED_ON_START=true`.
3. Generate a public domain under **Settings → Networking**.

### Option C: Split deploy, Vercel (frontend) + Render/Railway (API)
1. Deploy the API as above but set `SERVE_CLIENT=false` and `CLIENT_ORIGIN=https://your-app.vercel.app`.
2. On Vercel import the repo with **Root Directory = `frontend`** (framework preset: Vite). Set `VITE_API_URL=https://your-api.onrender.com/api`. `frontend/vercel.json` already rewrites all routes to `index.html` for client-side routing.

### Any Docker host
`docker compose up -d --build` on a VM behind a TLS-terminating proxy (Caddy, nginx, Traefik). Back up the `pgdata` volume.

---

## Security notes

- Passwords hashed with bcrypt (cost 12); login does a dummy compare for unknown emails to avoid revealing which accounts exist.
- Helmet headers, CORS allow-list, request body size limit, rate limiting on `/api/auth/*`.
- All input validated with Zod; Prisma parameterises queries.
- JWT is kept in `localStorage` (simple, works across a split deploy). If you need stronger XSS resistance, move it to an `HttpOnly; Secure; SameSite` cookie and add CSRF protection.
- Roles are re-read from the DB on every request, so role changes and deleted accounts take effect immediately.

## Limitations & next steps

- Schema is applied with `prisma db push` for zero-friction setup. For long-lived production data, switch to migrations: `npx prisma migrate dev --name init`, commit `prisma/migrations`, and use `prisma migrate deploy` in the entrypoint.
- PDF reports use the built-in Helvetica font (Latin characters only). Bundle a Unicode TTF with PDFKit if you need other scripts.
- No automated test suite is included yet; good first additions are API tests (Vitest/Jest + Supertest) for the RBAC matrix and the move endpoint.
- Natural extensions: email invites, comments/attachments on tasks, WebSocket push for the dashboard, per-project client invitations instead of a single client per project.
