-- Team Epsilon · S2 Feedback Board Schema
-- Run this in Supabase SQL Editor (or any Postgres 15+ database)

create extension if not exists "pgcrypto";

-- 1. Workspaces (one per company)
create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);

-- 2. Users (scoped to a workspace; email is unique per workspace)
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  email text not null,
  password_hash text not null,
  role text not null check (role in ('Owner', 'Admin', 'User')),
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);

-- 3. Posts (feedback ideas)
create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  author_id uuid not null references users(id) on delete cascade,
  title text not null,
  description text not null default '',
  status text not null default 'Under review'
    check (status in ('Under review', 'Planned', 'In progress', 'Done', 'Declined')),
  status_note text,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Votes (one vote per user per post, enforced by unique constraint)
create table if not exists votes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  post_id uuid not null references posts(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

-- 5. Comments (oldest first on post page)
create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  post_id uuid not null references posts(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- Indexes for board queries & avoiding N+1 lookups
create index if not exists idx_posts_workspace_visible
  on posts (workspace_id, is_hidden, created_at desc);

create index if not exists idx_votes_post_id
  on votes (post_id);

create index if not exists idx_comments_post_created
  on comments (post_id, created_at asc);

