# ε Epsilon — Multi-Tenant Customer Feedback Board & Public Roadmap

[![Platform](https://img.shields.io/badge/Platform-Web%20SaaS-2563eb?style=flat-square)](https://github.com/ffoishi04-cmd/Epsilon-)
[![Frontend](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite%20%2B%20Tailwind%20v4-38bdf8?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Animations](https://img.shields.io/badge/Motion-Framer%20Motion-black?style=flat-square&logo=framer&logoColor=white)](https://motion.dev/)
[![Backend](https://img.shields.io/badge/Backend-Express%204%20%2B%20Node.js-16a34a?style=flat-square&logo=node.js&logoColor=white)](https://expressjs.com/)
[![Database](https://img.shields.io/badge/Database-Supabase%20Postgres-3ecf8e?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Deployment](https://img.shields.io/badge/Deploy-Vercel%20Serverless-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)
[![Tests](https://img.shields.io/badge/Tests-15%2F15%20Passing-success?style=flat-square)](#-testing--verification)
[![Program](https://img.shields.io/badge/Ontek%20Horizon-Team%20Epsilon%20(S2)-6366f1?style=flat-square)](#)

A modern, multi-tenant **Customer Feedback Board & Public Roadmap** platform built by **Team Epsilon** (*Nahid, Shampa, Oishi*) for the **Ontek Horizon Intern Program**.  
Companies create isolated workspaces (`/b/{slug}`) where customers sign up, submit ideas, upvote (one vote per user per post), and discuss in oldest-first comment threads, while Admins manage statuses, post public notes, moderate visibility, and publish a 3-column roadmap (`/b/{slug}/roadmap`).

---

## 👥 Team Ownership

| Member | Owns | Requirement IDs |
| --- | --- | --- |
| **Nahid** *(Lead — Shared Basics & Core User Actions)* | Auth, workspace isolation, board sign-in/sign-up, posting ideas, voting, comments, UI/UX & Vercel deploy | `BASE-01`, `BASE-02`, `BASE-04`, `BASE-13`, `BASE-11`, `FDBK-02`, `FDBK-03`, `FDBK-06` |
| **Shampa** | Public board, sorting (`Most votes` / `Newest`), status filtering, 3-column roadmap | `FDBK-01`, `FDBK-05`, `FDBK-09`, `FDBK-11` *(Should)* |
| **Oishi** | Team admin management, status/note updates, soft hiding posts, team test plan | `BASE-05`, `FDBK-04`, `FDBK-07`, `BASE-12`, `FDBK-08` *(Should)* |

---

## 🏗 Project Structure

```text
Epsilon-/
├── api/
│   └── index.js                      # Vercel serverless Express entry point
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AmbientBackdrop.jsx   # Blue side auras & concentric pulsing arcs
│   │   │   ├── BoardNav.jsx          # Floating frosted-glass nav pill & mobile drawer
│   │   │   ├── BoardView.jsx         # Board feed, stat strip, voting, comments & Admin panel
│   │   │   ├── RoadmapView.jsx       # 3-column Public Roadmap (Planned, In progress, Done)
│   │   │   ├── TeamView.jsx          # Owner-only Team & Admin management portal
│   │   │   ├── ThemeToggle.jsx       # Light & Dark mode switcher
│   │   │   └── LogoBox.jsx           # Epsilon emblem & animated pixel canvas
│   │   ├── lib/
│   │   │   ├── format.js             # Dhaka timezone formatters & status badge styles
│   │   │   └── supabase.js           # Supabase frontend client helper
│   │   ├── services/
│   │   │   └── auth.js               # Unified Auth, Board, Vote, Comment, Roadmap & Team API client
│   │   ├── App.jsx                   # Editorial Auth landing, client router & theme state
│   │   ├── index.css                 # Tailwind v4 tokens, glassmorphism & arc animations
│   │   └── main.jsx                  # React 19 entry point
│   ├── .env.example                  # Frontend environment variables template
│   ├── index.html                    # Inter & Source Serif 4 fonts
│   └── vite.config.js                # Vite dev server & /api proxy
├── server/
│   ├── db/
│   │   ├── client.js                 # Supabase Admin Postgres client
│   │   ├── schema.sql                # Postgres DDL (5 tables, unique constraints & indexes)
│   │   ├── seed.js                   # Demo company (/b/acme) seeder (BASE-11)
│   │   └── store.js                  # Supabase + in-memory dual-mode data layer (no N+1)
│   ├── lib/
│   │   ├── auth.js                   # scryptSync hashing, HMAC-SHA256 tokens & requireAuth
│   │   └── status.js                 # Status validation & role permission helpers
│   ├── tests/
│   │   ├── nahid.test.js             # Auth, workspace isolation, voting & comments tests
│   │   ├── oishi.test.js             # Role enforcement, status/note & soft-hide tests
│   │   └── shampa.test.js            # Public board, sort/filter & roadmap tests
│   ├── .env.example                  # Backend environment variables template
│   ├── app.js                        # Express app & REST API routes
│   ├── env.js                        # Deterministic server/.env loader
│   ├── index.js                      # Local Express HTTP server
│   └── package.json                  # Server dependencies & test/seed scripts
├── TEST_PLAN.md                      # Live-copy QA checklist (BASE-12)
├── vercel.json                       # Vercel monorepo install, build & SPA/API rewrites
├── package.json                      # Root dev & vercel-build scripts
└── README.md                         # Project documentation
```

---

## ✨ Implemented Features

### 1. Multi-Tenant Auth & Workspace Isolation (`BASE-01`, `BASE-02`, `BASE-04`)
- **Company Sign-Up:** Creating an account on `/` provisions a new `workspaces` record with a unique `slug` and assigns the creator as `Owner`.
- **HMAC-Signed Sessions & `scryptSync` Passwords:** Passwords are salted and hashed with Node `crypto.scryptSync` + `timingSafeEqual`; sessions use HMAC-SHA256 tokens.
- **Strict Tenant Isolation:** `requireAuth` extracts `workspace_id` exclusively from the verified session token (never from `req.body` or `req.query`). Cross-workspace requests return `404`.

### 2. Board Sign-Up, Idea Submission & Public Feed (`FDBK-01`, `FDBK-02`, `FDBK-05`)
- **Board-Scoped Onboarding (`/b/{slug}`):** Customers sign up directly on a company's board as `role = 'User'` and submit ideas with a title and description.
- **Sorting & Filtering:** Sort ideas by **Most votes** or **Newest**, and filter by status (`All`, `Under review`, `Planned`, `In progress`, `Done`, `Declined`).
- **Privacy & N+1 Free Queries:** User emails and `password_hash` are never exposed on public endpoints; post, vote, and comment counts are aggregated in batch queries.

### 3. Atomic One-Vote Toggle & Oldest-First Comments (`FDBK-03`, `FDBK-06`)
- **Double-Click Safe Voting:** Backed by a Postgres `UNIQUE (post_id, user_id)` constraint on `votes`. Clicking once adds a vote; clicking again removes it; concurrent double-clicks count only once.
- **Discussion Threads:** Post detail pages (`/b/{slug}/posts/{id}`) render comments chronologically (`created_at ASC`) and require authentication (`401` for visitors).

### 4. Public 3-Column Roadmap (`FDBK-09`)
- **Live Roadmap (`/b/{slug}/roadmap`):** Automatically organizes visible posts into **Planned**, **In progress**, and **Done** columns with vote/comment counts and quick navigation to post details.

### 5. Admin Moderation & Team Management (`BASE-05`, `FDBK-04`, `FDBK-07`)
- **Owner Team Portal (`/b/{slug}/team`):** Owners can invite/add `Admin` accounts (`name`, `email`, `password`).
- **Server-Side Role Enforcement:** Unauthenticated requests receive `401`; non-Admin `User` accounts attempting status changes or hiding posts receive `403`.
- **Status Notes & Soft Hiding:** Admins can transition statuses, attach a public note (up to 280 chars), and soft-hide/unhide posts (`is_hidden`), removing hidden posts from the public board, roadmap, and public API.

### 6. Editorial UI, Light/Dark Mode & Vercel Deployment (`BASE-13`)
- **Design System:** Inter + Source Serif 4 editorial typography, frosted-glass pill navigation, blue concentric side-arc animations, and full Light & Dark mode persistence.
- **Vercel Serverless Ready:** Configured with `vercel.json` + `api/index.js` for seamless frontend + `/api/*` serverless deployment.

---

## 🗄 Database Schema (`server/db/schema.sql`)

| Table | Key Columns & Constraints |
| --- | --- |
| `workspaces` | `id` (PK uuid), `name`, `slug` (unique), `created_at` |
| `users` | `id` (PK uuid), `workspace_id` (FK), `name`, `email`, `password_hash`, `role` (`Owner` \| `Admin` \| `User`), `unique (workspace_id, email)` |
| `posts` | `id` (PK uuid), `workspace_id` (FK), `author_id` (FK), `title`, `description`, `status`, `status_note`, `is_hidden`, `created_at` |
| `votes` | `id` (PK uuid), `workspace_id` (FK), `post_id` (FK), `user_id` (FK), `created_at`, **`unique (post_id, user_id)`** |
| `comments` | `id` (PK uuid), `workspace_id` (FK), `post_id` (FK), `user_id` (FK), `body`, `created_at` |

---

## 🔌 Core API Endpoints

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health check |
| `POST` | `/api/auth/company-signup` | Public | Create workspace + `Owner` account |
| `POST` | `/api/auth/signin` | Public | Sign in (optional `slug` scope) |
| `GET` | `/api/auth/me` | Authenticated | Get current session user & workspace |
| `POST` | `/api/b/:slug/signup` | Public | Sign up as board `User` |
| `GET` | `/api/b/:slug` | Public / Optional | List board posts (`sort`, `status`) |
| `GET` | `/api/b/:slug/roadmap` | Public | Get `Planned`, `In progress`, `Done` columns |
| `POST` | `/api/b/:slug/posts` | Member | Submit a new feedback post |
| `GET` | `/api/b/:slug/posts/:postId` | Public / Optional | Get post details + oldest-first comments |
| `POST` | `/api/b/:slug/posts/:postId/vote` | Member | Toggle vote (1 per user per post) |
| `POST` | `/api/b/:slug/posts/:postId/comments` | Member | Add comment to post |
| `PATCH` | `/api/b/:slug/posts/:postId/status` | `Owner` / `Admin` | Update status & public note |
| `PATCH` | `/api/b/:slug/posts/:postId/visibility` | `Owner` / `Admin` | Soft-hide or unhide a post |
| `GET` / `POST` | `/api/b/:slug/team` | `Owner` | List team members or add an `Admin` |

---

## 🚀 Getting Started (Local Setup)

### 1. Install dependencies
```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 2. Configure environment variables
Copy the example env files and fill in your Supabase credentials:
```bash
cp client/.env.example client/.env
cp server/.env.example server/.env
```
- **`client/.env`**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- **`server/.env`**: `PORT=5001`, `SESSION_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

### 3. Run the SQL schema & seed demo data
1. Run `server/db/schema.sql` in your **Supabase SQL Editor**.
2. Seed the `/b/acme` demo workspace (`password123` for `owner@acme.dev`, `admin@acme.dev`, `rina@acme.dev`):
```bash
node server/db/seed.js
```

### 4. Start development servers
```bash
npm run dev
```
- **Frontend**: `http://localhost:5173`
- **Backend**: `http://localhost:5001`

---

## 🧪 Testing & Verification

Run the full automated backend test suite (**15 tests across 4 suites**):
```bash
node --test server/tests/*.test.js
```

Build the production frontend bundle:
```bash
npm run build
```

---

## 🔧 Roadmap & Future Work (TODO)

- [x] **Multi-Tenant Auth & Workspace Isolation (`BASE-01`, `BASE-02`, `BASE-04`)**
- [x] **Public Board, Sorting, Filtering & Roadmap (`FDBK-01`, `FDBK-05`, `FDBK-09`)**
- [x] **One-Vote Toggle & Oldest-First Comments (`FDBK-03`, `FDBK-06`)**
- [x] **Admin Statuses, Soft Hiding & Team Management (`BASE-05`, `FDBK-04`, `FDBK-07`)**
- [x] **Vercel Serverless & Supabase Production Setup (`BASE-13`)**
- [ ] **Changelog Page (`FDBK-11`)**: Dedicated changelog view listing `Done` posts, newest first.
- [ ] **Voter Status Emails (`FDBK-08`)**: Notify voters via email when an Admin updates a post's status.
- [ ] **Live QA Sign-Off (`BASE-12`)**: Record live Vercel deployment results in `TEST_PLAN.md`.
