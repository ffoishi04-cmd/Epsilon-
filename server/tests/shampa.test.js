import { before, after, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../app.js';
import { resetMemoryStore, updatePostMetaInternal } from '../db/store.js';

let server;
let baseUrl;

before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  resetMemoryStore();
});

async function api(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function setupAcmeWithPosts() {
  const owner = await api('/api/auth/company-signup', {
    method: 'POST',
    body: {
      companyName: 'Acme Corp',
      slug: 'acme',
      name: 'Owner',
      email: 'owner@acme.com',
      password: 'password123',
    },
  });
  const user2 = await api('/api/b/acme/signup', {
    method: 'POST',
    body: { name: 'Rina', email: 'rina@acme.com', password: 'password123' },
  });
  const user3 = await api('/api/b/acme/signup', {
    method: 'POST',
    body: { name: 'Tariq', email: 'tariq@acme.com', password: 'password123' },
  });

  const wsId = owner.data.workspace.id;
  const t1 = owner.data.session.access_token;
  const t2 = user2.data.session.access_token;
  const t3 = user3.data.session.access_token;

  const pReview = (
    await api('/api/b/acme/posts', {
      method: 'POST',
      token: t2,
      body: { title: 'Dark mode', description: 'Too bright at night.' },
    })
  ).data.post;

  const pPlanned = (
    await api('/api/b/acme/posts', {
      method: 'POST',
      token: t2,
      body: { title: 'Export to Excel', description: 'Export monthly reports.' },
    })
  ).data.post;

  const pInProgress = (
    await api('/api/b/acme/posts', {
      method: 'POST',
      token: t2,
      body: { title: 'Bangla language', description: 'Translate UI.' },
    })
  ).data.post;

  const pDoneOld = (
    await api('/api/b/acme/posts', {
      method: 'POST',
      token: t1,
      body: { title: 'Barcode scan', description: 'Scan items quickly.' },
    })
  ).data.post;

  const pDoneNew = (
    await api('/api/b/acme/posts', {
      method: 'POST',
      token: t1,
      body: { title: 'bKash payments', description: 'Accept bKash.' },
    })
  ).data.post;

  const pHidden = (
    await api('/api/b/acme/posts', {
      method: 'POST',
      token: t2,
      body: { title: 'Spam post', description: 'Should stay hidden.' },
    })
  ).data.post;

  await updatePostMetaInternal({
    workspaceId: wsId,
    postId: pPlanned.id,
    status: 'Planned',
    statusNote: 'Coming in January.',
  });
  await updatePostMetaInternal({
    workspaceId: wsId,
    postId: pInProgress.id,
    status: 'In progress',
    statusNote: 'In active development.',
  });
  await updatePostMetaInternal({
    workspaceId: wsId,
    postId: pDoneOld.id,
    status: 'Done',
  });
  await updatePostMetaInternal({
    workspaceId: wsId,
    postId: pDoneNew.id,
    status: 'Done',
  });
  await updatePostMetaInternal({
    workspaceId: wsId,
    postId: pHidden.id,
    status: 'Planned',
    isHidden: true,
  });

  // Votes: pPlanned = 3, pReview = 2, pInProgress = 1, pDoneOld = 0, pDoneNew = 0
  await api(`/api/b/acme/posts/${pPlanned.id}/vote`, { method: 'POST', token: t1 });
  await api(`/api/b/acme/posts/${pPlanned.id}/vote`, { method: 'POST', token: t2 });
  await api(`/api/b/acme/posts/${pPlanned.id}/vote`, { method: 'POST', token: t3 });

  await api(`/api/b/acme/posts/${pReview.id}/vote`, { method: 'POST', token: t1 });
  await api(`/api/b/acme/posts/${pReview.id}/vote`, { method: 'POST', token: t2 });

  await api(`/api/b/acme/posts/${pInProgress.id}/vote`, { method: 'POST', token: t1 });

  return { pReview, pPlanned, pInProgress, pDoneOld, pDoneNew, pHidden };
}

describe('Shampa Requirements (FDBK-01, FDBK-05, FDBK-09)', () => {
  it('FDBK-01: public board hides emails, hides hidden posts, and isolates workspaces', async () => {
    const { pHidden } = await setupAcmeWithPosts();
    const res = await api('/api/b/acme');
    assert.equal(res.status, 200);
    assert.equal(res.data.posts.length, 5);
    assert.ok(!res.data.posts.some((p) => p.id === pHidden.id));
    for (const post of res.data.posts) {
      assert.equal(post.author.email, undefined);
      assert.equal(typeof post.title, 'string');
      assert.equal(typeof post.vote_count, 'number');
      assert.equal(typeof post.status, 'string');
    }

    const other = await api('/api/auth/company-signup', {
      method: 'POST',
      body: {
        companyName: 'Beta',
        slug: 'beta',
        name: 'Bob',
        email: 'bob@beta.com',
        password: 'password123',
      },
    });
    assert.equal(other.status, 201);

    const crossDetail = await api(`/api/b/beta/posts/${res.data.posts[0].id}`);
    assert.equal(crossDetail.status, 404);
  });

  it('FDBK-05: sorts by most votes or newest and filters by status', async () => {
    await setupAcmeWithPosts();

    const byVotes = await api('/api/b/acme?sort=votes');
    assert.equal(byVotes.status, 200);
    assert.equal(byVotes.data.posts[0].title, 'Export to Excel');
    assert.equal(byVotes.data.posts[0].vote_count, 3);
    assert.equal(byVotes.data.posts[1].title, 'Dark mode');
    assert.equal(byVotes.data.posts[1].vote_count, 2);

    const byNewest = await api('/api/b/acme?sort=newest');
    assert.equal(byNewest.status, 200);
    assert.equal(byNewest.data.posts.length, 5);
    for (let i = 1; i < byNewest.data.posts.length; i++) {
      assert.ok(
        byNewest.data.posts[i - 1].created_at >= byNewest.data.posts[i].created_at
      );
    }

    const filtered = await api('/api/b/acme?status=Planned');
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.posts.length, 1);
    assert.equal(filtered.data.posts[0].title, 'Export to Excel');
  });

  it('FDBK-09: roadmap returns Planned, In progress, and Done without hidden posts', async () => {
    const { pHidden, pReview } = await setupAcmeWithPosts();
    const res = await api('/api/b/acme/roadmap');
    assert.equal(res.status, 200);
    assert.equal(res.data.columns.planned.length, 1);
    assert.equal(res.data.columns.planned[0].title, 'Export to Excel');
    assert.equal(res.data.columns.planned[0].status_note, 'Coming in January.');
    assert.equal(res.data.columns.in_progress.length, 1);
    assert.equal(res.data.columns.in_progress[0].title, 'Bangla language');
    assert.equal(res.data.columns.done.length, 2);

    const allRoadmapIds = [
      ...res.data.columns.planned,
      ...res.data.columns.in_progress,
      ...res.data.columns.done,
    ].map((p) => p.id);
    assert.ok(!allRoadmapIds.includes(pHidden.id));
    assert.ok(!allRoadmapIds.includes(pReview.id));

    const missing = await api('/api/b/does-not-exist/roadmap');
    assert.equal(missing.status, 404);
  });
});
