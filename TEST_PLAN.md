# Team Epsilon — S2 Feedback Board Test Plan (`BASE-12`)

Owner: **Oishi** (`BASE-05`, `FDBK-04`, `FDBK-07`, `BASE-12`)  
Source: *Team Epsilon: Project and AI Learning Guide*, Section 4 (*Hard parts and demo checks*).

> Run the live-copy manual checks on **Day 8** and **Day 9**, record the result (`PASS` / `FAIL`) and any bugs found, and assign failures to their owner.

---

## Automated Test Suite

Run locally from `server/`:

```bash
npm test --prefix server
```

Covers (**in-memory store** via `resetMemoryStore()` — no live Supabase calls; live Supabase DB/RLS/UUID checks must still be run on Days 8 & 9):
- `server/tests/nahid.test.js` — `BASE-01`, `BASE-02`, `BASE-04`, `FDBK-02`, `FDBK-03`, `FDBK-06`
- `server/tests/oishi.test.js` — `BASE-05` (Owner adding Admins, `401`/`403` enforcement, live DB role re-check), `FDBK-04` (status & public note unit + API tests, 280-char limit), `FDBK-07` (soft hide/unhide, server-side filtering, no `is_hidden`/`email` leak on public API), and `BASE-04` (cross-workspace `404`, forged `workspace_id`/`role` ignored)

---

## Section 4 Demo Checks (Step-by-Step)

| ID | Check | Owner | Day 8 (Live) | Day 9 (Live) | Notes / Bug Owner |
| --- | --- | --- | --- | --- | --- |
| **TC-01** | Full idea lifecycle on the live copy | All three | Pending | Pending | Requires deployed live URL + Roadmap page (`FDBK-09`) |
| **TC-02** | Cross-company post ID returns `404` | All three | Pending | Pending | Automated check passes locally (`nahid.test.js`, `oishi.test.js`) |
| **TC-03** | Double-click / two-tab vote counts once | Nahid | Pending | Pending | Verify against Supabase `UNIQUE (post_id, user_id)` |
| **TC-04** | Voting again removes the vote | Nahid | Pending | Pending | Automated check passes locally (`nahid.test.js`) |
| **TC-05** | Hidden post absent from board, roadmap, and public API | Oishi | Pending | Pending | Board + public API automated checks pass locally (`oishi.test.js`); re-check roadmap once `FDBK-09` ships |
| **TC-06** | `User` gets `403` and signed-out visitor gets `401` | Oishi | Pending | Pending | Automated checks pass locally (`oishi.test.js`) |
| **TC-07** | Full test plan run on live copy, all items pass | Oishi | Pending | Pending | Complete on Days 8 & 9 |
| **TC-08** | Sorting by most votes shows most-voted post first | Shampa | Pending | Pending | Depends on `FDBK-05` |
| **TC-09** | Board and roadmap work on a 375 px phone | Shampa | Pending | Pending | Check Admin panel & Team page at 375 px too |

---

### TC-01 — Full end-to-end flow *(All three)*
**Preconditions:** Live app URL is open; a workspace `/b/acme` exists with an Admin account.
1. Open `/b/acme` while logged out (Visitor). Confirm you can read posts without signing in.
2. Click **Log in to post**, sign up as a new customer (`User`), and submit an idea with a title and description.
3. Log out, sign up/log in as a second customer (`User`), open the new post, vote once, and add a comment.
4. Log out, log in as an `Admin` (or `Owner`), open the post, set status to `Planned` with a short public note (e.g. `"Coming in January."`), and click **Save status**.
5. Open `/b/acme/roadmap`.
**Expected:** Post starts as `Under review`, vote count increases by 1, comment appears oldest-first, Admin status & public note save, and the post appears in the **Planned** column on the roadmap.

### TC-02 — Cross-company data isolation (`BASE-04`) *(All three)*
**Preconditions:** Two workspaces exist (`/b/acme` and `/b/beta`) with separate Owner accounts and at least one post in `/b/beta`.
1. Log in as Acme's `Owner` and copy the session token.
2. Call signed-in actions on `/b/beta` using Acme's token: `POST /api/b/beta/posts`, `POST /api/b/beta/posts/{betaPostId}/vote`, `PATCH /api/b/beta/posts/{betaPostId}/status`, `PATCH /api/b/beta/posts/{betaPostId}/visibility`, `GET /api/b/beta/team`, and `POST /api/b/beta/admins`.
3. Also try passing Beta's `workspace_id` in the JSON request body while signed in as Acme.
**Expected:** Every cross-workspace signed-in action returns **`404`**, and Beta's data is unchanged.

### TC-03 — Double-click or two-tab vote (`FDBK-03`) *(Nahid)*
**Preconditions:** Signed in as a `User` on `/b/acme` viewing a post you have not voted on.
1. Open the same post in two browser tabs.
2. Quickly double-click the vote button (or click vote in both tabs at the same time).
3. Refresh the page.
**Expected:** The `votes` table unique constraint `(post_id, user_id)` refuses the duplicate insert. Vote count increases by **1**, never 2.

### TC-04 — Toggle vote off (`FDBK-03`) *(Nahid)*
**Preconditions:** Signed in as a `User` who already voted on a post.
1. Note the current vote count (e.g. `13`).
2. Click the vote button again.
3. Refresh the page.
**Expected:** Vote count drops by 1 (`12`), button returns to unvoted state, and persists after refresh.

### TC-05 — Hidden post does not leak (`FDBK-07`) *(Oishi)*
**Preconditions:** Signed in as `Admin` or `Owner` on `/b/acme`.
1. Open a visible post, expand the **Admin Panel**, and click **Hide this post**.
2. Confirm the post shows the `Hidden` badge and **Unhide** button for the Admin/Owner.
3. Log out (Visitor) and open `/b/acme` — confirm the post is not listed.
4. Call `GET /api/b/acme`, `GET /api/b/acme?includeHidden=true`, and `GET /api/b/acme/posts/{hiddenPostId}` as a Visitor and as a signed-in `User`.
5. Call `POST /api/b/acme/posts/{hiddenPostId}/vote` and `/comments` as a signed-in `User`.
6. Open `/b/acme/roadmap` — confirm the hidden post is not listed.
7. Log back in as `Admin`, click **Unhide**, and re-open `/b/acme` as a Visitor.
**Expected:** Hidden post is omitted from board, roadmap, and public API (`404` on direct post/vote/comment endpoints for non-admins). Admin sees it with **Unhide** and unhiding restores it with votes, comments, status, and note intact.

### TC-06 — Server-side role checks (`BASE-05`) *(Oishi)*
**Preconditions:** A post exists on `/b/acme`; you have a Visitor (no token), a `User` token, an `Admin` token, and an `Owner` token.
1. Without a token, call:
   - `GET /api/b/acme/team`
   - `POST /api/b/acme/admins`
   - `PATCH /api/b/acme/posts/{postId}/status`
   - `PATCH /api/b/acme/posts/{postId}/visibility`
   Confirm every response is **`401`**.
2. With a `User` token, repeat all four calls above. Confirm every response is **`403`**.
3. With an `Admin` token, call `GET /api/b/acme/team` and `POST /api/b/acme/admins`. Confirm both return **`403`**.
4. With an `Owner` token, open `/b/acme/team`, add a new Admin, log out, and sign in as the new Admin.
**Expected:** `401` when signed out, `403` when signed in with an unauthorized role, `201` when Owner adds a valid Admin, and `409` on duplicate email.

### TC-07 — Live copy execution (`BASE-12`) *(Oishi)*
1. On Day 8, execute `TC-01` through `TC-09` on the deployed live URL and record results in the table above.
2. File/report every failure to the requirement owner.
3. On Day 9, re-run all checks after fixes and confirm every row is `PASS`.

### TC-08 — Board sorting by most votes (`FDBK-05`) *(Shampa)*
**Preconditions:** At least 3 posts exist with different vote counts (e.g. `1`, `5`, `3`).
1. Open `/b/acme`.
2. Select **Most votes** sort.
3. Switch to **Newest** sort and test the status filter dropdown.
**Expected:** **Most votes** orders `5`, `3`, `1` (using a non-N+1 query); **Newest** orders most recent first; status filter shows only matching posts.

### TC-09 — 375 px mobile layout *(Shampa)*
1. Open browser DevTools → Device Toolbar → set width to **375 px**.
2. Visit `/b/acme`, a post detail page (with Admin panel if signed in as Admin), `/b/acme/team` (as Owner), and `/b/acme/roadmap`.
**Expected:** No horizontal overflow, readable text, tappable vote/status/hide/team controls, and clear empty/loading/error states.
