import crypto from 'crypto';
import { isSupabaseDbEnabled, supabaseAdmin } from './client.js';

const mem = {
  workspaces: [],
  users: [],
  posts: [],
  votes: [],
  comments: [],
};

export function resetMemoryStore() {
  mem.workspaces.length = 0;
  mem.users.length = 0;
  mem.posts.length = 0;
  mem.votes.length = 0;
  mem.comments.length = 0;
}

export async function findWorkspaceBySlug(slug) {
  const clean = slug.trim().toLowerCase();
  if (isSupabaseDbEnabled) {
    const { data, error } = await supabaseAdmin
      .from('workspaces')
      .select('id, name, slug, created_at')
      .eq('slug', clean)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  }
  return mem.workspaces.find((w) => w.slug === clean) || null;
}

export async function createWorkspaceWithOwner({
  companyName,
  slug,
  name,
  email,
  passwordHash,
}) {
  const cleanSlug = slug.trim().toLowerCase();
  const cleanEmail = email.trim().toLowerCase();

  if (isSupabaseDbEnabled) {
    const existing = await findWorkspaceBySlug(cleanSlug);
    if (existing) {
      const err = new Error('That board slug is already taken.');
      err.status = 409;
      throw err;
    }

    const { data: workspace, error: wsErr } = await supabaseAdmin
      .from('workspaces')
      .insert({ name: companyName.trim(), slug: cleanSlug })
      .select('id, name, slug, created_at')
      .single();
    if (wsErr) throw new Error(wsErr.message);

    const { data: user, error: uErr } = await supabaseAdmin
      .from('users')
      .insert({
        workspace_id: workspace.id,
        name: name.trim(),
        email: cleanEmail,
        password_hash: passwordHash,
        role: 'Owner',
      })
      .select('id, workspace_id, name, email, role, created_at')
      .single();
    if (uErr) {
      await supabaseAdmin.from('workspaces').delete().eq('id', workspace.id);
      throw new Error(uErr.message);
    }

    return { workspace, user };
  }

  if (mem.workspaces.some((w) => w.slug === cleanSlug)) {
    const err = new Error('That board slug is already taken.');
    err.status = 409;
    throw err;
  }

  const now = new Date().toISOString();
  const workspace = {
    id: crypto.randomUUID(),
    name: companyName.trim(),
    slug: cleanSlug,
    created_at: now,
  };
  mem.workspaces.push(workspace);

  const user = {
    id: crypto.randomUUID(),
    workspace_id: workspace.id,
    name: name.trim(),
    email: cleanEmail,
    password_hash: passwordHash,
    role: 'Owner',
    created_at: now,
  };
  mem.users.push(user);

  const { password_hash: _, ...safeUser } = user;
  return { workspace, user: safeUser };
}

export async function createBoardUser({
  slug,
  name,
  email,
  passwordHash,
  role = 'User',
}) {
  const workspace = await findWorkspaceBySlug(slug);
  if (!workspace) {
    const err = new Error('Board not found.');
    err.status = 404;
    throw err;
  }

  const cleanEmail = email.trim().toLowerCase();

  if (isSupabaseDbEnabled) {
    const { data: existing } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('workspace_id', workspace.id)
      .eq('email', cleanEmail)
      .maybeSingle();
    if (existing) {
      const err = new Error('An account with this email already exists on this board.');
      err.status = 409;
      throw err;
    }

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .insert({
        workspace_id: workspace.id,
        name: name.trim(),
        email: cleanEmail,
        password_hash: passwordHash,
        role,
      })
      .select('id, workspace_id, name, email, role, created_at')
      .single();
    if (error) throw new Error(error.message);

    return { workspace, user };
  }

  if (
    mem.users.some(
      (u) => u.workspace_id === workspace.id && u.email === cleanEmail
    )
  ) {
    const err = new Error('An account with this email already exists on this board.');
    err.status = 409;
    throw err;
  }

  const user = {
    id: crypto.randomUUID(),
    workspace_id: workspace.id,
    name: name.trim(),
    email: cleanEmail,
    password_hash: passwordHash,
    role,
    created_at: new Date().toISOString(),
  };
  mem.users.push(user);

  const { password_hash: _, ...safeUser } = user;
  return { workspace, user: safeUser };
}

export async function findUserForSignin({ email, slug }) {
  const cleanEmail = email.trim().toLowerCase();

  if (isSupabaseDbEnabled) {
    let query = supabaseAdmin
      .from('users')
      .select('id, workspace_id, name, email, password_hash, role, created_at');

    if (slug) {
      const ws = await findWorkspaceBySlug(slug);
      if (!ws) return null;
      query = query.eq('workspace_id', ws.id);
    }

    const { data, error } = await query.eq('email', cleanEmail).limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;

    const { data: workspace } = await supabaseAdmin
      .from('workspaces')
      .select('id, name, slug')
      .eq('id', data.workspace_id)
      .single();

    return { user: data, workspace };
  }

  let workspace = null;
  if (slug) {
    workspace = await findWorkspaceBySlug(slug);
    if (!workspace) return null;
  }

  const user = mem.users.find(
    (u) =>
      u.email === cleanEmail &&
      (!workspace || u.workspace_id === workspace.id)
  );
  if (!user) return null;

  if (!workspace) {
    workspace = mem.workspaces.find((w) => w.id === user.workspace_id) || null;
  }
  return { user, workspace };
}

export async function findUserById(userId) {
  if (isSupabaseDbEnabled) {
    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('id, workspace_id, name, email, role, created_at')
      .eq('id', userId)
      .maybeSingle();
    if (error || !user) return null;

    const { data: workspace } = await supabaseAdmin
      .from('workspaces')
      .select('id, name, slug')
      .eq('id', user.workspace_id)
      .single();

    return { user, workspace };
  }

  const user = mem.users.find((u) => u.id === userId);
  if (!user) return null;
  const workspace = mem.workspaces.find((w) => w.id === user.workspace_id) || null;
  const { password_hash: _, ...safeUser } = user;
  return { user: safeUser, workspace };
}

export const VALID_STATUSES = [
  'Under review',
  'Planned',
  'In progress',
  'Done',
  'Declined',
];

export async function listBoardPosts({
  workspaceId,
  viewerUserId,
  includeHidden = false,
  sort = 'votes',
  status = null,
}) {
  const normalizedStatus =
    status && VALID_STATUSES.includes(status) ? status : null;
  const sortBy = sort === 'newest' ? 'newest' : 'votes';

  if (isSupabaseDbEnabled) {
    let query = supabaseAdmin
      .from('posts')
      .select(
        'id, title, description, status, status_note, is_hidden, created_at, author_id'
      )
      .eq('workspace_id', workspaceId);
    if (!includeHidden) {
      query = query.eq('is_hidden', false);
    }
    if (normalizedStatus) {
      query = query.eq('status', normalizedStatus);
    }
    const { data: posts, error } = await query.order('created_at', {
      ascending: false,
    });
    if (error) throw new Error(error.message);
    if (!posts.length) return [];

    const postIds = posts.map((p) => p.id);
    const authorIds = [...new Set(posts.map((p) => p.author_id))];

    const [{ data: votes }, { data: comments }, { data: authors }] =
      await Promise.all([
        supabaseAdmin
          .from('votes')
          .select('post_id, user_id')
          .eq('workspace_id', workspaceId)
          .in('post_id', postIds),
        supabaseAdmin
          .from('comments')
          .select('post_id')
          .eq('workspace_id', workspaceId)
          .in('post_id', postIds),
        supabaseAdmin
          .from('users')
          .select('id, name, role')
          .eq('workspace_id', workspaceId)
          .in('id', authorIds),
      ]);

    const authorMap = new Map((authors || []).map((a) => [a.id, a]));
    const voteCounts = new Map();
    const viewerVoted = new Set();
    for (const v of votes || []) {
      voteCounts.set(v.post_id, (voteCounts.get(v.post_id) || 0) + 1);
      if (viewerUserId && v.user_id === viewerUserId) viewerVoted.add(v.post_id);
    }

    const commentCounts = new Map();
    for (const c of comments || []) {
      commentCounts.set(c.post_id, (commentCounts.get(c.post_id) || 0) + 1);
    }

    const mapped = posts.map((p) => {
      const item = {
        id: p.id,
        title: p.title,
        description: p.description,
        status: p.status,
        status_note: p.status_note,
        created_at: p.created_at,
        author: authorMap.get(p.author_id) || { name: 'Member', role: 'User' },
        vote_count: voteCounts.get(p.id) || 0,
        comment_count: commentCounts.get(p.id) || 0,
        viewer_has_voted: viewerVoted.has(p.id),
      };
      if (includeHidden) {
        item.is_hidden = Boolean(p.is_hidden);
      }
      return item;
    });

    return mapped.sort((a, b) => {
      if (sortBy === 'votes' && b.vote_count !== a.vote_count) {
        return b.vote_count - a.vote_count;
      }
      return b.created_at.localeCompare(a.created_at);
    });
  }

  const posts = mem.posts.filter(
    (p) =>
      p.workspace_id === workspaceId &&
      (includeHidden || !p.is_hidden) &&
      (!normalizedStatus || p.status === normalizedStatus)
  );

  const authorMap = new Map(
    mem.users
      .filter((u) => u.workspace_id === workspaceId)
      .map((u) => [u.id, { id: u.id, name: u.name, role: u.role }])
  );

  const mapped = posts.map((p) => {
    const postVotes = mem.votes.filter(
      (v) => v.workspace_id === workspaceId && v.post_id === p.id
    );
    const postComments = mem.comments.filter(
      (c) => c.workspace_id === workspaceId && c.post_id === p.id
    );
    const item = {
      id: p.id,
      title: p.title,
      description: p.description,
      status: p.status,
      status_note: p.status_note,
      created_at: p.created_at,
      author: authorMap.get(p.author_id) || { name: 'Member', role: 'User' },
      vote_count: postVotes.length,
      comment_count: postComments.length,
      viewer_has_voted: Boolean(
        viewerUserId && postVotes.some((v) => v.user_id === viewerUserId)
      ),
    };
    if (includeHidden) {
      item.is_hidden = Boolean(p.is_hidden);
    }
    return item;
  });

  return mapped.sort((a, b) => {
    if (sortBy === 'votes' && b.vote_count !== a.vote_count) {
      return b.vote_count - a.vote_count;
    }
    return b.created_at.localeCompare(a.created_at);
  });
}

export async function getRoadmapColumns({ workspaceId, viewerUserId }) {
  const posts = await listBoardPosts({
    workspaceId,
    viewerUserId,
    sort: 'votes',
  });

  return {
    planned: posts.filter((p) => p.status === 'Planned'),
    in_progress: posts.filter((p) => p.status === 'In progress'),
    done: posts.filter((p) => p.status === 'Done'),
  };
}

// Internal store helper for seeding and tests (not exposed as an HTTP route).
export async function updatePostMetaInternal({
  workspaceId,
  postId,
  status,
  statusNote,
  isHidden,
}) {
  if (isSupabaseDbEnabled) {
    const patch = {};
    if (status && VALID_STATUSES.includes(status)) patch.status = status;
    if (statusNote !== undefined) patch.status_note = statusNote;
    if (typeof isHidden === 'boolean') patch.is_hidden = isHidden;
    const { data, error } = await supabaseAdmin
      .from('posts')
      .update(patch)
      .eq('id', postId)
      .eq('workspace_id', workspaceId)
      .select('id, status, status_note, is_hidden')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  }

  const post = mem.posts.find(
    (p) => p.id === postId && p.workspace_id === workspaceId
  );
  if (!post) return null;
  if (status && VALID_STATUSES.includes(status)) post.status = status;
  if (statusNote !== undefined) post.status_note = statusNote;
  if (typeof isHidden === 'boolean') post.is_hidden = isHidden;
  return {
    id: post.id,
    status: post.status,
    status_note: post.status_note,
    is_hidden: post.is_hidden,
  };
}

export async function createPost({ workspaceId, authorId, title, description }) {
  if (isSupabaseDbEnabled) {
    const { data, error } = await supabaseAdmin
      .from('posts')
      .insert({
        workspace_id: workspaceId,
        author_id: authorId,
        title: title.trim(),
        description: (description || '').trim(),
        status: 'Under review',
        is_hidden: false,
      })
      .select('id, title, description, status, status_note, created_at')
      .single();
    if (error) throw new Error(error.message);

    return {
      ...data,
      vote_count: 0,
      comment_count: 0,
      viewer_has_voted: false,
    };
  }

  const post = {
    id: crypto.randomUUID(),
    workspace_id: workspaceId,
    author_id: authorId,
    title: title.trim(),
    description: (description || '').trim(),
    status: 'Under review',
    status_note: null,
    is_hidden: false,
    created_at: new Date().toISOString(),
  };
  mem.posts.push(post);

  const author = mem.users.find((u) => u.id === authorId);
  return {
    id: post.id,
    title: post.title,
    description: post.description,
    status: post.status,
    status_note: post.status_note,
    created_at: post.created_at,
    author: author ? { id: author.id, name: author.name, role: author.role } : null,
    vote_count: 0,
    comment_count: 0,
    viewer_has_voted: false,
  };
}

export async function getPostWithComments({
  workspaceId,
  postId,
  viewerUserId,
  includeHidden = false,
}) {
  if (isSupabaseDbEnabled) {
    let query = supabaseAdmin
      .from('posts')
      .select(
        'id, title, description, status, status_note, is_hidden, created_at, author_id'
      )
      .eq('id', postId)
      .eq('workspace_id', workspaceId);
    if (!includeHidden) {
      query = query.eq('is_hidden', false);
    }
    const { data: post, error } = await query.maybeSingle();
    if (error || !post) return null;

    const [{ data: votes }, { data: comments }, { data: author }] =
      await Promise.all([
        supabaseAdmin
          .from('votes')
          .select('user_id')
          .eq('workspace_id', workspaceId)
          .eq('post_id', post.id),
        supabaseAdmin
          .from('comments')
          .select('id, body, created_at, user_id')
          .eq('workspace_id', workspaceId)
          .eq('post_id', post.id)
          .order('created_at', { ascending: true }),
        supabaseAdmin
          .from('users')
          .select('id, name, role')
          .eq('workspace_id', workspaceId)
          .eq('id', post.author_id)
          .maybeSingle(),
      ]);

    const commentUserIds = [...new Set((comments || []).map((c) => c.user_id))];
    const { data: commentUsers } = commentUserIds.length
      ? await supabaseAdmin
          .from('users')
          .select('id, name, role')
          .eq('workspace_id', workspaceId)
          .in('id', commentUserIds)
      : { data: [] };
    const userMap = new Map((commentUsers || []).map((u) => [u.id, u]));

    const result = {
      id: post.id,
      title: post.title,
      description: post.description,
      status: post.status,
      status_note: post.status_note,
      created_at: post.created_at,
      author: author || { name: 'Member', role: 'User' },
      vote_count: (votes || []).length,
      viewer_has_voted: Boolean(
        viewerUserId && (votes || []).some((v) => v.user_id === viewerUserId)
      ),
      comments: (comments || []).map((c) => ({
        id: c.id,
        body: c.body,
        created_at: c.created_at,
        author: userMap.get(c.user_id) || { name: 'Member', role: 'User' },
      })),
    };
    if (includeHidden) {
      result.is_hidden = Boolean(post.is_hidden);
    }
    return result;
  }

  const post = mem.posts.find(
    (p) =>
      p.id === postId &&
      p.workspace_id === workspaceId &&
      (includeHidden || !p.is_hidden)
  );
  if (!post) return null;

  const votes = mem.votes.filter(
    (v) => v.workspace_id === workspaceId && v.post_id === post.id
  );
  const comments = mem.comments
    .filter((c) => c.workspace_id === workspaceId && c.post_id === post.id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const author = mem.users.find(
    (u) => u.workspace_id === workspaceId && u.id === post.author_id
  );

  const result = {
    id: post.id,
    title: post.title,
    description: post.description,
    status: post.status,
    status_note: post.status_note,
    created_at: post.created_at,
    author: author ? { id: author.id, name: author.name, role: author.role } : null,
    vote_count: votes.length,
    viewer_has_voted: Boolean(
      viewerUserId && votes.some((v) => v.user_id === viewerUserId)
    ),
    comments: comments.map((c) => {
      const cu = mem.users.find(
        (u) => u.workspace_id === workspaceId && u.id === c.user_id
      );
      return {
        id: c.id,
        body: c.body,
        created_at: c.created_at,
        author: cu ? { id: cu.id, name: cu.name, role: cu.role } : null,
      };
    }),
  };
  if (includeHidden) {
    result.is_hidden = Boolean(post.is_hidden);
  }
  return result;
}

export async function toggleVote({ workspaceId, postId, userId }) {
  if (isSupabaseDbEnabled) {
    const { data: post } = await supabaseAdmin
      .from('posts')
      .select('id')
      .eq('id', postId)
      .eq('workspace_id', workspaceId)
      .eq('is_hidden', false)
      .maybeSingle();
    if (!post) return null;

    const { data: existing } = await supabaseAdmin
      .from('votes')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', userId)
      .maybeSingle();

    let voted = false;
    if (existing) {
      await supabaseAdmin.from('votes').delete().eq('id', existing.id);
      voted = false;
    } else {
      const { error: insErr } = await supabaseAdmin.from('votes').insert({
        workspace_id: workspaceId,
        post_id: postId,
        user_id: userId,
      });
      if (insErr && insErr.code !== '23505') {
        throw new Error(insErr.message);
      }
      voted = true;
    }

    const { count } = await supabaseAdmin
      .from('votes')
      .select('id', { count: 'exact', head: true })
      .eq('post_id', postId);

    return { voted, vote_count: count || 0 };
  }

  const post = mem.posts.find(
    (p) => p.id === postId && p.workspace_id === workspaceId && !p.is_hidden
  );
  if (!post) return null;

  const idx = mem.votes.findIndex(
    (v) => v.post_id === postId && v.user_id === userId
  );

  let voted = false;
  if (idx >= 0) {
    mem.votes.splice(idx, 1);
    voted = false;
  } else {
    mem.votes.push({
      id: crypto.randomUUID(),
      workspace_id: workspaceId,
      post_id: postId,
      user_id: userId,
      created_at: new Date().toISOString(),
    });
    voted = true;
  }

  const vote_count = mem.votes.filter((v) => v.post_id === postId).length;
  return { voted, vote_count };
}

export async function addComment({ workspaceId, postId, userId, body }) {
  if (isSupabaseDbEnabled) {
    const { data: post } = await supabaseAdmin
      .from('posts')
      .select('id')
      .eq('id', postId)
      .eq('workspace_id', workspaceId)
      .eq('is_hidden', false)
      .maybeSingle();
    if (!post) return null;

    const { data: comment, error } = await supabaseAdmin
      .from('comments')
      .insert({
        workspace_id: workspaceId,
        post_id: postId,
        user_id: userId,
        body: body.trim(),
      })
      .select('id, body, created_at')
      .single();
    if (error) throw new Error(error.message);

    const { data: author } = await supabaseAdmin
      .from('users')
      .select('id, name, role')
      .eq('id', userId)
      .single();

    return { ...comment, author };
  }

  const post = mem.posts.find(
    (p) => p.id === postId && p.workspace_id === workspaceId && !p.is_hidden
  );
  if (!post) return null;

  const comment = {
    id: crypto.randomUUID(),
    workspace_id: workspaceId,
    post_id: postId,
    user_id: userId,
    body: body.trim(),
    created_at: new Date().toISOString(),
  };
  mem.comments.push(comment);

  const author = mem.users.find((u) => u.id === userId);
  return {
    id: comment.id,
    body: comment.body,
    created_at: comment.created_at,
    author: author ? { id: author.id, name: author.name, role: author.role } : null,
  };
}

export async function createWorkspaceAdmin({
  workspaceId,
  name,
  email,
  passwordHash,
}) {
  const cleanEmail = email.trim().toLowerCase();

  if (isSupabaseDbEnabled) {
    const { data: existing } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('email', cleanEmail)
      .maybeSingle();
    if (existing) {
      const err = new Error('An account with this email already exists on this board.');
      err.status = 409;
      throw err;
    }

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .insert({
        workspace_id: workspaceId,
        name: name.trim(),
        email: cleanEmail,
        password_hash: passwordHash,
        role: 'Admin',
      })
      .select('id, workspace_id, name, email, role, created_at')
      .single();
    if (error) {
      if (error.code === '23505') {
        const err = new Error('An account with this email already exists on this board.');
        err.status = 409;
        throw err;
      }
      throw new Error(error.message);
    }

    return user;
  }

  if (
    mem.users.some(
      (u) => u.workspace_id === workspaceId && u.email === cleanEmail
    )
  ) {
    const err = new Error('An account with this email already exists on this board.');
    err.status = 409;
    throw err;
  }

  const user = {
    id: crypto.randomUUID(),
    workspace_id: workspaceId,
    name: name.trim(),
    email: cleanEmail,
    password_hash: passwordHash,
    role: 'Admin',
    created_at: new Date().toISOString(),
  };
  mem.users.push(user);

  const { password_hash: _, ...safeUser } = user;
  return safeUser;
}

export async function listWorkspaceTeam({ workspaceId }) {
  if (isSupabaseDbEnabled) {
    const { data, error } = await supabaseAdmin
      .from('users')
      .select('id, workspace_id, name, email, role, created_at')
      .eq('workspace_id', workspaceId)
      .in('role', ['Owner', 'Admin'])
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);

    return (data || []).sort((a, b) => {
      if (a.role === b.role) return a.created_at.localeCompare(b.created_at);
      return a.role === 'Owner' ? -1 : 1;
    });
  }

  return mem.users
    .filter(
      (u) =>
        u.workspace_id === workspaceId &&
        (u.role === 'Owner' || u.role === 'Admin')
    )
    .sort((a, b) => {
      if (a.role === b.role) return a.created_at.localeCompare(b.created_at);
      return a.role === 'Owner' ? -1 : 1;
    })
    .map(({ password_hash: _, ...safe }) => safe);
}

export async function updatePostStatus({
  workspaceId,
  postId,
  status,
  statusNote,
}) {
  if (isSupabaseDbEnabled) {
    const patch = { status };
    if (statusNote !== undefined) {
      patch.status_note = statusNote;
    }

    const { data, error } = await supabaseAdmin
      .from('posts')
      .update(patch)
      .eq('id', postId)
      .eq('workspace_id', workspaceId)
      .select('id, title, description, status, status_note, is_hidden, created_at')
      .maybeSingle();
    if (error) {
      if (error.code === '22P02') return null;
      throw new Error(error.message);
    }
    return data;
  }

  const post = mem.posts.find(
    (p) => p.id === postId && p.workspace_id === workspaceId
  );
  if (!post) return null;

  post.status = status;
  if (statusNote !== undefined) {
    post.status_note = statusNote;
  }

  return {
    id: post.id,
    title: post.title,
    description: post.description,
    status: post.status,
    status_note: post.status_note,
    is_hidden: Boolean(post.is_hidden),
    created_at: post.created_at,
  };
}

export async function setPostHidden({ workspaceId, postId, isHidden }) {
  if (isSupabaseDbEnabled) {
    const { data, error } = await supabaseAdmin
      .from('posts')
      .update({ is_hidden: Boolean(isHidden) })
      .eq('id', postId)
      .eq('workspace_id', workspaceId)
      .select('id, title, description, status, status_note, is_hidden, created_at')
      .maybeSingle();
    if (error) {
      if (error.code === '22P02') return null;
      throw new Error(error.message);
    }
    return data;
  }

  const post = mem.posts.find(
    (p) => p.id === postId && p.workspace_id === workspaceId
  );
  if (!post) return null;

  // Soft-hide only: nothing is deleted so an Admin can unhide it later.
  post.is_hidden = Boolean(isHidden);

  return {
    id: post.id,
    title: post.title,
    description: post.description,
    status: post.status,
    status_note: post.status_note,
    is_hidden: Boolean(post.is_hidden),
    created_at: post.created_at,
  };
}

