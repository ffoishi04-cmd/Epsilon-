# Epsilon — S2 Feedback Board

A public customer feedback board built by **Team Epsilon** (Shampa, Nahid, Oishi) for the **Ontek Horizon Intern Program**.

Customers can sign up on a company's board (`/b/{slug}`), submit feature ideas, vote (one vote per user per post), and comment. Admins manage post statuses (`Under review`, `Planned`, `In progress`, `Done`, `Declined`), post public notes, and hide posts, while the public roadmap (`/b/{slug}/roadmap`) displays `Planned`, `In progress`, and `Done` items.

---

## Team Ownership

| Member | Owns | Requirement IDs |
| --- | --- | --- |
| **Nahid** *(Lead — Shared Basics + Core User Actions)* | Auth, workspaces, board sign-in/sign-up, posting ideas, voting, comments | `BASE-01`, `BASE-02`, `BASE-04`, `BASE-13`, `BASE-11` (Should), `FDBK-02`, `FDBK-03`, `FDBK-06` |
| **Shampa** | Public board, sorting/filtering, roadmap page | `FDBK-01`, `FDBK-05`, `FDBK-09`, `FDBK-11` (Should) |
| **Oishi** | Admin team management, statuses, hiding posts, test plan | `BASE-05`, `FDBK-04`, `FDBK-07`, `BASE-12`, `FDBK-08` (Should) |

---

## Nahid's Scope (`BASE-01`, `BASE-02`, `BASE-04`, `BASE-13`, `FDBK-02`, `FDBK-03`, `FDBK-06`)

### Shared Basics (Days 1–2, led by Nahid)
- **BASE-13 (Must)**: Live app + up-to-date `README.md` with local run instructions.
- **BASE-01 (Must)**: Sign up with email & password, log in, and log out (no email confirmation or password reset required in this version).
- **BASE-02 (Must)**: Company sign-up creates a `workspace` with a unique `slug` and assigns the creator as `Owner`.
- **BASE-04 (Must)**: Every company table includes `workspace_id`. Signed-in actions read `workspace_id` from the session (never from the request body); accessing another company's record returns `404`.
- **BASE-11 (Should)**: One seed command to populate a demo company with posts, votes, comments, and logins for each role.

### Nahid's Core Features (Days 3–8)
- **FDBK-02 (Must)**: Users sign up and log in on a board at `/b/{slug}` (assigned role `User` in that workspace) and submit ideas with `title` and `description`. Visitors who are not signed in can only read.
- **FDBK-03 (Must)**: One vote per post per user. Voting again removes the vote (toggle). Enforced at the database level with a unique constraint on `(post_id, user_id)` so double-clicks or multiple tabs cannot count twice.
- **FDBK-06 (Must)**: Comments on posts, ordered oldest first. Only signed-in users can comment.

---

## Database Schema Overview

- **`workspaces`**: `id` (PK uuid), `name`, `slug` (unique), `created_at`
- **`users`**: `id` (PK uuid), `workspace_id` (FK), `name`, `email`, `password_hash`, `role` (`Owner` | `Admin` | `User`)
- **`posts`**: `id` (PK uuid), `workspace_id` (FK), `author_id` (FK), `title`, `description`, `status`, `status_note`, `is_hidden` (boolean), `created_at`
- **`votes`**: `id` (PK uuid), `workspace_id` (FK), `post_id` (FK), `user_id` (FK), `created_at` — **unique `(post_id, user_id)`**
- **`comments`**: `id` (PK uuid), `workspace_id` (FK), `post_id` (FK), `user_id` (FK), `body`, `created_at`

---

## Tech Stack & Structure

- `client/` — React + Vite + Tailwind CSS v4 + Motion (`http://localhost:5173`, proxies `/api` to `http://localhost:5001`)
- `server/` — Express backend (`http://localhost:5001`)
- Auth / Database — Supabase (`@supabase/supabase-js` configured via `.env`, with local fallback)

---

## Getting Started (Local Setup)

### 1. Install dependencies
```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 2. Configure environment variables (Supabase)
Copy the example env files and fill in your Supabase URL and anon key:
```bash
cp client/.env.example client/.env
cp server/.env.example server/.env
```

### 3. Run both frontend and backend
```bash
npm run dev
```

Or run them separately:
```bash
npm run dev:server
npm run dev:client
```
