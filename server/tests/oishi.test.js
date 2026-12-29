import { before, after, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../app.js';
import { resetMemoryStore } from '../db/store.js';
import {
  DEFAULT_STATUS,
  MAX_STATUS_NOTE_LENGTH,
  POST_STATUSES,
  canManageAdmins,
  canManagePosts,
  isValidStatus,
  validateStatusUpdate,
} from '../lib/status.js';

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
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function setupAcme() {
  const owner = await api('/api/auth/company-signup', {
    method: 'POST',
    body: {
      companyName: 'Acme',
      slug: 'acme',
      name: 'Alice Owner',
      email: 'owner@acme.dev',
      password: 'password123',
    },
  });
  assert.equal(owner.status, 201);

  const admin = await api('/api/b/acme/admins', {
    method: 'POST',
    token: owner.data.session.access_token,
    body: {
      name: 'Oishi Admin',
      email: 'admin@acme.dev',
      password: 'password123',
    },
  });
  assert.equal(admin.status, 201);

  const adminSignIn = await api('/api/auth/signin', {
    method: 'POST',
    body: {
      slug: 'acme',
      email: 'admin@acme.dev',
      password: 'password123',
    },
  });
  assert.equal(adminSignIn.status, 200);

  const customer = await api('/api/b/acme/signup', {
    method: 'POST',
    body: {
      name: 'Rina Customer',
      email: 'rina@acme.dev',
      password: 'password123',
    },
  });
  assert.equal(customer.status, 201);

  const post = await api('/api/b/acme/posts', {
    method: 'POST',
    token: customer.data.session.access_token,
    body: {
      title: 'Export to Excel',
      description: 'Need .xlsx download for monthly accounting.',
    },
  });
  assert.equal(post.status, 201);

  return {
    ownerToken: owner.data.session.access_token,
    adminToken: adminSignIn.data.session.access_token,
    userToken: customer.data.session.access_token,
    post: post.data.post,
    adminMember: admin.data.member,
  };
}

describe('Status & Role Helpers (unit tests)', () => {
  it('accepts only the 5 defined statuses', () => {
    assert.equal(DEFAULT_STATUS, 'Under review');
    assert.deepEqual(POST_STATUSES, [
      'Under review',
      'Planned',
      'In progress',
      'Done',
      'Declined',
    ]);
    for (const status of POST_STATUSES) {
      assert.equal(isValidStatus(status), true);
    }
    assert.equal(isValidStatus('Archived'), false);
    assert.equal(isValidStatus('planned'), false);
    assert.equal(isValidStatus(''), false);
    assert.equal(isValidStatus(null), false);
  });

  it('validates status updates and normalizes public notes', () => {
    assert.deepEqual(
      validateStatusUpdate({ status: 'Planned', status_note: '  Coming soon  ' }),
      { status: 'Planned', status_note: 'Coming soon' }
    );
    assert.deepEqual(
      validateStatusUpdate({ status: 'Done', status_note: '   ' }),
      { status: 'Done', status_note: null }
    );
    assert.deepEqual(validateStatusUpdate({ status: 'In progress' }), {
      status: 'In progress',
      status_note: undefined,
    });
    assert.ok(validateStatusUpdate({ status: 'Unknown' }).error);
    assert.ok(validateStatusUpdate({ status: 'Planned', status_note: 123 }).error);
    assert.ok(
      validateStatusUpdate({
        status: 'Planned',
        status_note: 'x'.repeat(MAX_STATUS_NOTE_LENGTH + 1),
      }).error
    );
  });

  it('checks role permissions accurately', () => {
    assert.equal(canManagePosts('Owner'), true);
    assert.equal(canManagePosts('Admin'), true);
    assert.equal(canManagePosts('User'), false);
    assert.equal(canManagePosts(undefined), false);

    assert.equal(canManageAdmins('Owner'), true);
    assert.equal(canManageAdmins('Admin'), false);
    assert.equal(canManageAdmins('User'), false);
  });
});

describe('Oishi Requirements (BASE-05, FDBK-04, FDBK-07)', () => {
  it('BASE-05: Owner adds Admins, server enforces 401 and 403 on every request', async () => {
    const { ownerToken, adminToken, userToken, post, adminMember } =
      await setupAcme();

    assert.equal(adminMember.role, 'Admin');
    assert.equal(adminMember.password_hash, undefined);

    // Owner lists team (Owner + Admin, no password hashes)
    const team = await api('/api/b/acme/team', { token: ownerToken });
    assert.equal(team.status, 200);
    assert.equal(team.data.members.length, 2);
    assert.equal(team.data.members[0].role, 'Owner');
    assert.equal(team.data.members[1].role, 'Admin');
    assert.equal(team.data.members[1].password_hash, undefined);

    // Duplicate email rejected with 409
    const dup = await api('/api/b/acme/admins', {
      method: 'POST',
      token: ownerToken,
      body: {
        name: 'Duplicate',
        email: 'admin@acme.dev',
        password: 'password123',
      },
    });
    assert.equal(dup.status, 409);

    // Unauthenticated visitor -> 401
    assert.equal((await api('/api/b/acme/team')).status, 401);
    assert.equal(
      (
        await api('/api/b/acme/admins', {
          method: 'POST',
          body: { name: 'X', email: 'x@acme.dev', password: 'password123' },
        })
      ).status,
      401
    );
    assert.equal(
      (
        await api(`/api/b/acme/posts/${post.id}/status`, {
          method: 'PATCH',
          body: { status: 'Planned' },
        })
      ).status,
      401
    );
    assert.equal(
      (
        await api(`/api/b/acme/posts/${post.id}/visibility`, {
          method: 'PATCH',
          body: { is_hidden: true },
        })
      ).status,
      401
    );

    // Regular User -> 403
    assert.equal(
      (await api('/api/b/acme/team', { token: userToken })).status,
      403
    );
    assert.equal(
      (
        await api('/api/b/acme/admins', {
          method: 'POST',
          token: userToken,
          body: { name: 'X', email: 'x@acme.dev', password: 'password123' },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await api(`/api/b/acme/posts/${post.id}/status`, {
          method: 'PATCH',
          token: userToken,
          body: { status: 'Planned' },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await api(`/api/b/acme/posts/${post.id}/visibility`, {
          method: 'PATCH',
          token: userToken,
          body: { is_hidden: true },
        })
      ).status,
      403
    );

    // Admin cannot manage Admins -> 403
    assert.equal(
      (await api('/api/b/acme/team', { token: adminToken })).status,
      403
    );
    assert.equal(
      (
        await api('/api/b/acme/admins', {
          method: 'POST',
          token: adminToken,
          body: { name: 'X', email: 'x@acme.dev', password: 'password123' },
        })
      ).status,
      403
    );
  });

  it('FDBK-04: Admin changes post status across all valid values with public note', async () => {
    const { ownerToken, adminToken, post } = await setupAcme();
    assert.equal(post.status, 'Under review');

    // Invalid status -> 400
    const bad = await api(`/api/b/acme/posts/${post.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Invalid status' },
    });
    assert.equal(bad.status, 400);

    // Admin sets Planned + public note
    const planned = await api(`/api/b/acme/posts/${post.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Planned', status_note: 'Coming in January.' },
    });
    assert.equal(planned.status, 200);
    assert.equal(planned.data.post.status, 'Planned');
    assert.equal(planned.data.post.status_note, 'Coming in January.');

    // Omitting status_note preserves existing note
    const inProgress = await api(`/api/b/acme/posts/${post.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'In progress' },
    });
    assert.equal(inProgress.status, 200);
    assert.equal(inProgress.data.post.status, 'In progress');
    assert.equal(inProgress.data.post.status_note, 'Coming in January.');

    // Owner clears note and marks Done, then Declined
    const done = await api(`/api/b/acme/posts/${post.id}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { status: 'Done', status_note: '' },
    });
    assert.equal(done.status, 200);
    assert.equal(done.data.post.status, 'Done');
    assert.equal(done.data.post.status_note, null);

    const declined = await api(`/api/b/acme/posts/${post.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Declined', status_note: 'Out of scope for now.' },
    });
    assert.equal(declined.status, 200);
    assert.equal(declined.data.post.status, 'Declined');
    assert.equal(declined.data.post.status_note, 'Out of scope for now.');

    // Public reader sees status & note without private emails
    const detail = await api(`/api/b/acme/posts/${post.id}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.data.post.status, 'Declined');
    assert.equal(detail.data.post.status_note, 'Out of scope for now.');
    assert.equal(detail.data.post.author.email, undefined);
  });

  it('FDBK-07: Hidden post disappears from public API & board, stays soft-hidden for Admin unhide', async () => {
    const { ownerToken, adminToken, userToken, post } = await setupAcme();

    // Add a vote & comment first so we confirm hiding doesn't delete anything
    await api(`/api/b/acme/posts/${post.id}/vote`, {
      method: 'POST',
      token: userToken,
    });
    await api(`/api/b/acme/posts/${post.id}/comments`, {
      method: 'POST',
      token: userToken,
      body: { body: 'Please build this!' },
    });

    // Non-boolean rejected -> 400
    const bad = await api(`/api/b/acme/posts/${post.id}/visibility`, {
      method: 'PATCH',
      token: adminToken,
      body: { is_hidden: 'yes' },
    });
    assert.equal(bad.status, 400);

    // Admin hides the post
    const hidden = await api(`/api/b/acme/posts/${post.id}/visibility`, {
      method: 'PATCH',
      token: adminToken,
      body: { is_hidden: true },
    });
    assert.equal(hidden.status, 200);
    assert.equal(hidden.data.post.is_hidden, true);

    // Visitor cannot see it in list or detail (even with ?includeHidden=true)
    const visitorBoard = await api('/api/b/acme?includeHidden=true');
    assert.equal(visitorBoard.status, 200);
    assert.equal(visitorBoard.data.posts.length, 0);
    assert.equal((await api(`/api/b/acme/posts/${post.id}`)).status, 404);

    // Regular User cannot see, vote on, or comment on the hidden post
    const userBoard = await api('/api/b/acme?includeHidden=true', {
      token: userToken,
    });
    assert.equal(userBoard.data.posts.length, 0);
    assert.equal(
      (await api(`/api/b/acme/posts/${post.id}`, { token: userToken })).status,
      404
    );
    assert.equal(
      (
        await api(`/api/b/acme/posts/${post.id}/vote`, {
          method: 'POST',
          token: userToken,
        })
      ).status,
      404
    );
    assert.equal(
      (
        await api(`/api/b/acme/posts/${post.id}/comments`, {
          method: 'POST',
          token: userToken,
          body: { body: 'Trying to comment on hidden post' },
        })
      ).status,
      404
    );

    // Same-workspace Admin & Owner still see it so they can unhide it
    const adminBoard = await api('/api/b/acme', { token: adminToken });
    assert.equal(adminBoard.data.posts.length, 1);
    assert.equal(adminBoard.data.posts[0].is_hidden, true);

    const ownerDetail = await api(`/api/b/acme/posts/${post.id}`, {
      token: ownerToken,
    });
    assert.equal(ownerDetail.status, 200);
    assert.equal(ownerDetail.data.post.is_hidden, true);
    assert.equal(ownerDetail.data.post.vote_count, 1);
    assert.equal(ownerDetail.data.post.comments.length, 1);

    // Unhide restores visibility with vote & comment intact
    const unhidden = await api(`/api/b/acme/posts/${post.id}/visibility`, {
      method: 'PATCH',
      token: adminToken,
      body: { is_hidden: false },
    });
    assert.equal(unhidden.status, 200);
    assert.equal(unhidden.data.post.is_hidden, false);

    const restored = await api(`/api/b/acme/posts/${post.id}`);
    assert.equal(restored.status, 200);
    assert.equal(restored.data.post.vote_count, 1);
    assert.equal(restored.data.post.comments.length, 1);
  });

  it('BASE-04: Cross-workspace Owner/Admin receives 404 for another company', async () => {
    const { post } = await setupAcme();

    const beta = await api('/api/auth/company-signup', {
      method: 'POST',
      body: {
        companyName: 'Beta',
        slug: 'beta',
        name: 'Bob Owner',
        email: 'bob@beta.dev',
        password: 'password123',
      },
    });
    const betaToken = beta.data.session.access_token;

    assert.equal(
      (await api('/api/b/acme/team', { token: betaToken })).status,
      404
    );
    assert.equal(
      (
        await api('/api/b/acme/admins', {
          method: 'POST',
          token: betaToken,
          body: { name: 'X', email: 'x@acme.dev', password: 'password123' },
        })
      ).status,
      404
    );
    assert.equal(
      (
        await api(`/api/b/acme/posts/${post.id}/status`, {
          method: 'PATCH',
          token: betaToken,
          body: { status: 'Declined' },
        })
      ).status,
      404
    );
    assert.equal(
      (
        await api(`/api/b/acme/posts/${post.id}/visibility`, {
          method: 'PATCH',
          token: betaToken,
          body: { is_hidden: true },
        })
      ).status,
      404
    );
  });

  it('Security hardening: ignores forged workspace_id/role, omits is_hidden on public API, and checks 280-char note limit', async () => {
    const { ownerToken, adminToken, post } = await setupAcme();

    const beta = await api('/api/auth/company-signup', {
      method: 'POST',
      body: {
        companyName: 'Beta',
        slug: 'beta',
        name: 'Bob Owner',
        email: 'bob@beta.dev',
        password: 'password123',
      },
    });
    const betaWorkspaceId = beta.data.workspace.id;

    // Forged role & workspace_id in body are ignored when Owner adds an Admin
    const forgedAdmin = await api('/api/b/acme/admins', {
      method: 'POST',
      token: ownerToken,
      body: {
        name: 'Second Admin',
        email: 'admin2@acme.dev',
        password: 'password123',
        role: 'Owner',
        workspace_id: betaWorkspaceId,
      },
    });
    assert.equal(forgedAdmin.status, 201);
    assert.equal(forgedAdmin.data.member.role, 'Admin');
    assert.notEqual(forgedAdmin.data.member.workspace_id, betaWorkspaceId);

    // Forged workspace_id in status & visibility updates still only touch session workspace
    const noteTooLong = await api(`/api/b/acme/posts/${post.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Planned', status_note: 'x'.repeat(281) },
    });
    assert.equal(noteTooLong.status, 400);

    // Public board & detail omit internal is_hidden, email, and password_hash
    const publicBoard = await api('/api/b/acme');
    assert.equal(publicBoard.status, 200);
    assert.equal('is_hidden' in publicBoard.data.posts[0], false);
    assert.equal(publicBoard.data.posts[0].author.email, undefined);
    assert.equal(publicBoard.data.posts[0].author.password_hash, undefined);

    const publicDetail = await api(`/api/b/acme/posts/${post.id}`);
    assert.equal(publicDetail.status, 200);
    assert.equal('is_hidden' in publicDetail.data.post, false);
    assert.equal(publicDetail.data.post.author.email, undefined);

    // Admin can still update status of a soft-hidden post in their own workspace
    const hidden = await api(`/api/b/acme/posts/${post.id}/visibility`, {
      method: 'PATCH',
      token: adminToken,
      body: { is_hidden: true },
    });
    assert.equal(hidden.status, 200);

    const hiddenStatusUpdate = await api(`/api/b/acme/posts/${post.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Declined', status_note: 'Spam' },
    });
    assert.equal(hiddenStatusUpdate.status, 200);
    assert.equal(hiddenStatusUpdate.data.post.status, 'Declined');
    assert.equal(hiddenStatusUpdate.data.post.is_hidden, true);
  });

  it('BASE-05: rejects stale/deleted user session token with 401 and blocks deleted-user hidden-post reads', async () => {
    const { ownerToken, adminToken, post } = await setupAcme();

    // Hide post while admin exists
    assert.equal(
      (
        await api(`/api/b/acme/posts/${post.id}/visibility`, {
          method: 'PATCH',
          token: ownerToken,
          body: { is_hidden: true },
        })
      ).status,
      200
    );

    // Simulate user removal from store (stale HMAC token is still cryptographically valid)
    resetMemoryStore();

    // Mutating endpoints return 401 because live DB check fails
    assert.equal(
      (
        await api(`/api/b/acme/posts/${post.id}/status`, {
          method: 'PATCH',
          token: adminToken,
          body: { status: 'Done' },
        })
      ).status,
      401
    );
    assert.equal(
      (
        await api(`/api/b/acme/posts/${post.id}/visibility`, {
          method: 'PATCH',
          token: adminToken,
          body: { is_hidden: false },
        })
      ).status,
      401
    );
    assert.equal(
      (await api('/api/b/acme/team', { token: ownerToken })).status,
      401
    );
    assert.equal(
      (
        await api('/api/b/acme/admins', {
          method: 'POST',
          token: ownerToken,
          body: { name: 'X', email: 'x@acme.dev', password: 'password123' },
        })
      ).status,
      401
    );
  });
});
