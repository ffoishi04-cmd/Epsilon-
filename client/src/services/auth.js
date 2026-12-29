const SESSION_KEY = 'epsilon_auth_token';

export function getStoredToken() {
  return localStorage.getItem(SESSION_KEY);
}

export function clearStoredToken() {
  localStorage.removeItem(SESSION_KEY);
}

function authHeaders(extra = {}) {
  const token = getStoredToken();
  return token
    ? { ...extra, Authorization: `Bearer ${token}` }
    : { ...extra };
}

export async function companySignUp({ companyName, slug, name, email, password }) {
  const res = await fetch('/api/auth/company-signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ companyName, slug, name, email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not create company.');
  if (data.session?.access_token) {
    localStorage.setItem(SESSION_KEY, data.session.access_token);
  }
  return data;
}

export async function boardSignUp({ slug, name, email, password }) {
  const res = await fetch(`/api/b/${encodeURIComponent(slug)}/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not create account.');
  if (data.session?.access_token) {
    localStorage.setItem(SESSION_KEY, data.session.access_token);
  }
  return data;
}

export async function signInWithEmail({ email, password, slug }) {
  const res = await fetch('/api/auth/signin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, slug }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Invalid credentials.');
  if (data.session?.access_token) {
    localStorage.setItem(SESSION_KEY, data.session.access_token);
  }
  return data;
}

export async function getCurrentSession() {
  const token = getStoredToken();
  if (!token) return null;

  const res = await fetch('/api/auth/me', { headers: authHeaders() });
  if (!res.ok) {
    clearStoredToken();
    return null;
  }
  return res.json();
}

export async function signOut() {
  await fetch('/api/auth/signout', {
    method: 'POST',
    headers: authHeaders(),
  }).catch(() => {});
  clearStoredToken();
}

export async function fetchBoard(slug, { sort = 'votes', status = 'all' } = {}) {
  const params = new URLSearchParams();
  if (sort) params.set('sort', sort);
  if (status && status !== 'all') params.set('status', status);
  const qs = params.toString();
  const res = await fetch(
    `/api/b/${encodeURIComponent(slug)}${qs ? `?${qs}` : ''}`,
    { headers: authHeaders() }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Board not found.');
  return data;
}

export async function fetchRoadmap(slug) {
  const res = await fetch(`/api/b/${encodeURIComponent(slug)}/roadmap`, {
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Roadmap not found.');
  return data;
}

export async function createBoardPost(slug, { title, description }) {
  const res = await fetch(`/api/b/${encodeURIComponent(slug)}/posts`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ title, description }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not create post.');
  return data.post;
}

export async function fetchPostDetail(slug, postId) {
  const res = await fetch(
    `/api/b/${encodeURIComponent(slug)}/posts/${encodeURIComponent(postId)}`,
    { headers: authHeaders() }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Post not found.');
  return data;
}

export async function togglePostVote(slug, postId) {
  const res = await fetch(
    `/api/b/${encodeURIComponent(slug)}/posts/${encodeURIComponent(postId)}/vote`,
    { method: 'POST', headers: authHeaders() }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not vote.');
  return data;
}

export async function addPostComment(slug, postId, body) {
  const res = await fetch(
    `/api/b/${encodeURIComponent(slug)}/posts/${encodeURIComponent(postId)}/comments`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ body }),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not post comment.');
  return data.comment;
}

export async function fetchTeam(slug) {
  const res = await fetch(`/api/b/${encodeURIComponent(slug)}/team`, {
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not load team.');
  return data;
}

export async function addBoardAdmin(slug, { name, email, password }) {
  const res = await fetch(`/api/b/${encodeURIComponent(slug)}/admins`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ name, email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not add admin.');
  return data.member;
}

export async function updatePostStatus(slug, postId, { status, status_note }) {
  const res = await fetch(
    `/api/b/${encodeURIComponent(slug)}/posts/${encodeURIComponent(postId)}/status`,
    {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status, status_note }),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not update status.');
  return data.post;
}

export async function setPostVisibility(slug, postId, isHidden) {
  const res = await fetch(
    `/api/b/${encodeURIComponent(slug)}/posts/${encodeURIComponent(postId)}/visibility`,
    {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ is_hidden: isHidden }),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not update post visibility.');
  return data.post;
}
