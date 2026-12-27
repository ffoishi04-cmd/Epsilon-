import express from 'express';
import cors from 'cors';
import {
  hashPassword,
  optionalAuth,
  requireAuth,
  signSessionToken,
  verifyPassword,
} from './lib/auth.js';
import {
  VALID_STATUSES,
  addComment,
  createBoardUser,
  createPost,
  createWorkspaceWithOwner,
  findUserById,
  findUserForSignin,
  findWorkspaceBySlug,
  getPostWithComments,
  getRoadmapColumns,
  listBoardPosts,
  toggleVote,
} from './db/store.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  function slugify(value) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function sanitizeUser(user) {
    if (!user) return null;
    const { password_hash: _, ...safe } = user;
    return safe;
  }

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.post('/api/auth/company-signup', async (req, res) => {
    try {
      const { companyName, slug, name, email, password } = req.body ?? {};
      const cleanCompany = typeof companyName === 'string' ? companyName.trim() : '';
      const cleanSlug = slugify(slug || cleanCompany);
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const cleanName =
        typeof name === 'string' && name.trim()
          ? name.trim()
          : cleanEmail.split('@')[0];

      if (!cleanCompany) {
        return res.status(400).json({ error: 'Company name is required.' });
      }
      if (!cleanSlug || cleanSlug.length < 2) {
        return res
          .status(400)
          .json({ error: 'Board slug must be at least 2 letters or numbers.' });
      }
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (typeof password !== 'string' || password.length < 6) {
        return res
          .status(400)
          .json({ error: 'Password must be at least 6 characters.' });
      }

      const { workspace, user } = await createWorkspaceWithOwner({
        companyName: cleanCompany,
        slug: cleanSlug,
        name: cleanName,
        email: cleanEmail,
        passwordHash: hashPassword(password),
      });

      const accessToken = signSessionToken({
        userId: user.id,
        workspaceId: workspace.id,
        role: user.role,
      });

      return res.status(201).json({
        user: sanitizeUser(user),
        workspace,
        session: { access_token: accessToken, token_type: 'bearer' },
      });
    } catch (err) {
      return res.status(err.status || 500).json({ error: err.message });
    }
  });

  app.post('/api/auth/signin', async (req, res) => {
    try {
      const { email, password, slug } = req.body ?? {};
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

      if (!cleanEmail || typeof password !== 'string' || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const found = await findUserForSignin({ email: cleanEmail, slug });
      if (!found || !verifyPassword(password, found.user.password_hash)) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const accessToken = signSessionToken({
        userId: found.user.id,
        workspaceId: found.user.workspace_id,
        role: found.user.role,
      });

      return res.json({
        user: sanitizeUser(found.user),
        workspace: found.workspace,
        session: { access_token: accessToken, token_type: 'bearer' },
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req, res) => {
    try {
      const found = await findUserById(req.auth.userId);
      if (!found) {
        return res.status(401).json({ error: 'Session expired.' });
      }
      return res.json({ user: found.user, workspace: found.workspace });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/auth/signout', (req, res) => {
    return res.json({ ok: true });
  });

  app.post('/api/b/:slug/signup', async (req, res) => {
    try {
      const { name, email, password } = req.body ?? {};
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const cleanName =
        typeof name === 'string' && name.trim()
          ? name.trim()
          : cleanEmail.split('@')[0];

      if (!cleanEmail || !cleanEmail.includes('@')) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (typeof password !== 'string' || password.length < 6) {
        return res
          .status(400)
          .json({ error: 'Password must be at least 6 characters.' });
      }

      const { workspace, user } = await createBoardUser({
        slug: req.params.slug,
        name: cleanName,
        email: cleanEmail,
        passwordHash: hashPassword(password),
        role: 'User',
      });

      const accessToken = signSessionToken({
        userId: user.id,
        workspaceId: workspace.id,
        role: user.role,
      });

      return res.status(201).json({
        user: sanitizeUser(user),
        workspace,
        session: { access_token: accessToken, token_type: 'bearer' },
      });
    } catch (err) {
      return res.status(err.status || 500).json({ error: err.message });
    }
  });

  app.get('/api/b/:slug', optionalAuth, async (req, res) => {
    try {
      const workspace = await findWorkspaceBySlug(req.params.slug);
      if (!workspace) {
        return res.status(404).json({ error: 'Board not found.' });
      }

      const sort = req.query.sort === 'newest' ? 'newest' : 'votes';
      const rawStatus = typeof req.query.status === 'string' ? req.query.status : '';
      const status =
        rawStatus && rawStatus !== 'all' && VALID_STATUSES.includes(rawStatus)
          ? rawStatus
          : null;

      const viewerUserId =
        req.auth && req.auth.workspaceId === workspace.id ? req.auth.userId : null;
      const posts = await listBoardPosts({
        workspaceId: workspace.id,
        viewerUserId,
        sort,
        status,
      });

      return res.json({ workspace, posts, sort, status: status || 'all' });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/b/:slug/roadmap', optionalAuth, async (req, res) => {
    try {
      const workspace = await findWorkspaceBySlug(req.params.slug);
      if (!workspace) {
        return res.status(404).json({ error: 'Board not found.' });
      }

      const viewerUserId =
        req.auth && req.auth.workspaceId === workspace.id ? req.auth.userId : null;
      const columns = await getRoadmapColumns({
        workspaceId: workspace.id,
        viewerUserId,
      });

      return res.json({ workspace, columns });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/b/:slug/posts', requireAuth, async (req, res) => {
    try {
      const workspace = await findWorkspaceBySlug(req.params.slug);
      if (!workspace || workspace.id !== req.auth.workspaceId) {
        return res.status(404).json({ error: 'Board not found.' });
      }

      const { title, description } = req.body ?? {};
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({ error: 'Post title is required.' });
      }

      const post = await createPost({
        workspaceId: req.auth.workspaceId,
        authorId: req.auth.userId,
        title,
        description,
      });

      return res.status(201).json({ post });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/b/:slug/posts/:postId', optionalAuth, async (req, res) => {
    try {
      const workspace = await findWorkspaceBySlug(req.params.slug);
      if (!workspace) {
        return res.status(404).json({ error: 'Board not found.' });
      }

      const viewerUserId =
        req.auth && req.auth.workspaceId === workspace.id ? req.auth.userId : null;

      const post = await getPostWithComments({
        workspaceId: workspace.id,
        postId: req.params.postId,
        viewerUserId,
      });

      if (!post) {
        return res.status(404).json({ error: 'Post not found.' });
      }

      return res.json({ workspace, post });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/b/:slug/posts/:postId/vote', requireAuth, async (req, res) => {
    try {
      const workspace = await findWorkspaceBySlug(req.params.slug);
      if (!workspace || workspace.id !== req.auth.workspaceId) {
        return res.status(404).json({ error: 'Post not found.' });
      }

      const result = await toggleVote({
        workspaceId: req.auth.workspaceId,
        postId: req.params.postId,
        userId: req.auth.userId,
      });

      if (!result) {
        return res.status(404).json({ error: 'Post not found.' });
      }

      return res.json(result);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/b/:slug/posts/:postId/comments', requireAuth, async (req, res) => {
    try {
      const workspace = await findWorkspaceBySlug(req.params.slug);
      if (!workspace || workspace.id !== req.auth.workspaceId) {
        return res.status(404).json({ error: 'Post not found.' });
      }

      const { body } = req.body ?? {};
      if (typeof body !== 'string' || !body.trim()) {
        return res.status(400).json({ error: 'Comment cannot be empty.' });
      }

      const comment = await addComment({
        workspaceId: req.auth.workspaceId,
        postId: req.params.postId,
        userId: req.auth.userId,
        body,
      });

      if (!comment) {
        return res.status(404).json({ error: 'Post not found.' });
      }

      return res.status(201).json({ comment });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  return app;
}

