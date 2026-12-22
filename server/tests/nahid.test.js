import { before, after, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../app.js';
import { resetMemoryStore } from '../db/store.js';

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

describe('Nahid Requirements (BASE-01, BASE-02, BASE-04, FDBK-02, FDBK-03, FDBK-06)', () => {
  it('enforces workspace isolation: company A cannot post or vote on company B (404)', async () => {
    const acme = await api('/api/auth/company-signup', {
      method: 'POST',
      body: {
        companyName: 'Acme',
        slug: 'acme',
        name: 'Alice',
        email: 'alice@acme.com',
        password: 'secret123',
      },
    });
    assert.equal(acme.status, 201);
    assert.equal(acme.data.user.role, 'Owner');

    const beta = await api('/api/auth/company-signup', {
      method: 'POST',
      body: {
        companyName: 'Beta',
        slug: 'beta',
        name: 'Bob',
        email: 'bob@beta.com',
        password: 'secret123',
      },
    });
    assert.equal(beta.status, 201);

    const betaPost = await api('/api/b/beta/posts', {
      method: 'POST',
      token: beta.data.session.access_token,
      body: { title: 'Beta secret idea', description: 'Internal' },
    });
    assert.equal(betaPost.status, 201);

    const crossPost = await api('/api/b/beta/posts', {
      method: 'POST',
      token: acme.data.session.access_token,
      body: { title: 'Hijack', description: 'Should fail' },
    });
    assert.equal(crossPost.status, 404);

    const crossVote = await api(`/api/b/beta/posts/${betaPost.data.post.id}/vote`, {
      method: 'POST',
      token: acme.data.session.access_token,
    });
    assert.equal(crossVote.status, 404);
  });

  it('rejects unauthenticated visitors from posting, voting, or commenting (401)', async () => {
    await api('/api/auth/company-signup', {
      method: 'POST',
      body: {
        companyName: 'Acme',
        slug: 'acme',
        name: 'Owner',
        email: 'owner@acme.com',
        password: 'secret123',
      },
    });

    const postAttempt = await api('/api/b/acme/posts', {
      method: 'POST',
      body: { title: 'Visitor idea', description: 'Nope' },
    });
    assert.equal(postAttempt.status, 401);

    const voteAttempt = await api('/api/b/acme/posts/fake-id/vote', {
      method: 'POST',
    });
    assert.equal(voteAttempt.status, 401);

    const commentAttempt = await api('/api/b/acme/posts/fake-id/comments', {
      method: 'POST',
      body: { body: 'Visitor comment' },
    });
    assert.equal(commentAttempt.status, 401);
  });

  it('supports board signup, posting, one-vote toggle, and oldest-first comments', async () => {
    await api('/api/auth/company-signup', {
      method: 'POST',
      body: {
        companyName: 'Acme',
        slug: 'acme',
        name: 'Owner',
        email: 'owner@acme.com',
        password: 'secret123',
      },
    });

    const customer = await api('/api/b/acme/signup', {
      method: 'POST',
      body: {
        name: 'Rina',
        email: 'rina@shop.com',
        password: 'secret123',
      },
    });
    assert.equal(customer.status, 201);
    assert.equal(customer.data.user.role, 'User');
    const token = customer.data.session.access_token;

    const created = await api('/api/b/acme/posts', {
      method: 'POST',
      token,
      body: { title: 'Dark mode', description: 'Easier on eyes at night' },
    });
    assert.equal(created.status, 201);
    const postId = created.data.post.id;

    const v1 = await api(`/api/b/acme/posts/${postId}/vote`, {
      method: 'POST',
      token,
    });
    assert.equal(v1.status, 200);
    assert.equal(v1.data.voted, true);
    assert.equal(v1.data.vote_count, 1);

    const v2 = await api(`/api/b/acme/posts/${postId}/vote`, {
      method: 'POST',
      token,
    });
    assert.equal(v2.status, 200);
    assert.equal(v2.data.voted, false);
    assert.equal(v2.data.vote_count, 0);

    await api(`/api/b/acme/posts/${postId}/comments`, {
      method: 'POST',
      token,
      body: { body: 'First comment' },
    });
    await api(`/api/b/acme/posts/${postId}/comments`, {
      method: 'POST',
      token,
      body: { body: 'Second comment' },
    });

    const detail = await api(`/api/b/acme/posts/${postId}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.data.post.comments.length, 2);
    assert.equal(detail.data.post.comments[0].body, 'First comment');
    assert.equal(detail.data.post.comments[1].body, 'Second comment');
    assert.equal(detail.data.post.comments[0].author.email, undefined);
  });
});

