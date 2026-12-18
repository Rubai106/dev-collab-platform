<div align="center">

# DevCollab — Developer Collaboration Platform

**Projects, Kanban boards, and real-time team chat in one workspace — plus the human side of shipping: blockers, focus, mood, and decisions.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-dev--collab--platform.vercel.app-000000?style=flat&logo=vercel)](https://dev-collab-platform.vercel.app)
[![API](https://img.shields.io/badge/API-Render-46E3B7?style=flat&logo=render&logoColor=white)](https://dev-collab-platform-eme5.onrender.com/api/health)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react&logoColor=black)
![Node](https://img.shields.io/badge/Node-%E2%89%A518-339933?style=flat&logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=flat&logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-realtime-010101?style=flat&logo=socket.io)

**[Open the live app →](https://dev-collab-platform.vercel.app)** · [API health](https://dev-collab-platform-eme5.onrender.com/api/health)

> The backend runs on Render's free tier and sleeps when idle — the first request can take ~30 seconds to wake it. That's hosting, not a bug.

</div>

---

## What it does

DevCollab is a full-stack MERN workspace for developer teams. Beyond the usual project/task/chat core, it tracks the things that actually stall a team — who's blocked, who's overloaded, and why a decision was made.

### Core collaboration
- **Secure authentication** — JWT-based register/login, protected routes, profile management
- **Project discovery** — create projects, set team size and skills, join and manage members
- **Kanban task boards** — drag-and-drop columns, task modals, assignment and status flow
- **Real-time team chat** — Socket.IO messaging with live notifications (notification bell)

### Team-health workflows
- **Blocker Board** — surface and resolve what's stopping people
- **Catch-Up** — a digest of what changed while you were away
- **Decision Journal** — record decisions with context so they can be revisited
- **Focus Mode** — timed focus sessions per user
- **Mood Check-In** — lightweight team morale signals
- **Skill Pairing** — match members by complementary skills
- **Tech Debt Tracker** — log and prioritise debt alongside feature work
- **Contribution Dashboard & Analytics** — per-member activity and project analytics
- **Quick Search** — jump across projects, tasks, and people

### Experience
- Dark/light theming, responsive layout, toast feedback, route-level code splitting

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 18, Vite 5, React Router 6, Axios, Socket.IO Client, react-beautiful-dnd, react-hot-toast, react-icons |
| Backend | Node.js, Express 4, Socket.IO 4, Mongoose 8, JWT, bcryptjs, Helmet, compression, express-validator |
| Database | MongoDB |
| Hosting | Vercel (frontend) · Render free tier (API, `render.yaml` blueprint included) |

## Architecture

```
client/   React + Vite SPA (deployed to Vercel; /api rewritten to the Render backend)
server/   Express API + Socket.IO (routes: auth, users, projects, tasks, messages,
          notifications, blockers, decisions, focus, mood, pairing, techdebt,
          catchup, contributions, analytics)
render.yaml   Render blueprint for the API service (free plan, /api/health check)
```

## Run locally

Requirements: Node.js ≥ 18 and a MongoDB instance (local or Atlas free tier).

```bash
npm run install:all        # installs client + server dependencies
```

Create `server/.env` from `server/.env.example`:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/dev-collab
JWT_SECRET=<a long random string>
CLIENT_URL=http://localhost:5173
```

Then, in two terminals:

```bash
npm run dev:server         # API on http://localhost:5000
npm run dev:client         # app on http://localhost:5173
```

Production build of the client: `npm run build`. Smoke tests (no database needed): `npm test`.

## Deployment

The live deployment is split-stack:

- **Frontend (Vercel):** root `client/`, build `npm run build`, output `dist`. `client/vercel.json` rewrites `/api/*` to the Render backend and falls back to `index.html` for SPA routing. Set `VITE_API_URL` (and optionally `VITE_SOCKET_URL`) per `client/.env.example`.
- **Backend (Render):** create a Blueprint from this repo — `render.yaml` defines the free web service with health check `/api/health`. Provide `MONGO_URI`, `JWT_SECRET`, and `CLIENT_URL` (your frontend origin) as environment variables; they are deliberately not committed.

## Honest limitations

- **Smoke tests only.** `npm test` runs DB-free smoke tests (health, CORS allowlist, auth validation, 401/404 handling, cache and rate-limit guards). There are no DB-backed integration tests yet, so data flows are still manually verified.
- **Free-tier cold starts:** the Render API sleeps after idle periods; first load can take ~30s.
- **CORS is exact-origin:** only the production frontend, localhost dev ports, and any exact origins listed in `CLIENT_URL` (comma-separated, no wildcards) may call the API or open sockets. Add a preview deployment's origin to `CLIENT_URL` if you need it.
- **Single-instance realtime:** Socket.IO runs in-process without a Redis adapter, so it won't scale horizontally as-is.
- This is a portfolio/team project, not a production service — no uptime, backup, or data-retention guarantees.

## Author

Built by [Samin Yeasar Rubai](https://github.com/Rubai106) — [portfolio](https://rubai-portfolio-swart.vercel.app) · [LinkedIn](https://www.linkedin.com/in/samin-yeasar-rubai/)
