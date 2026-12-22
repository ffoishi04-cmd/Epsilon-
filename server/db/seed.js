import '../env.js';
import { hashPassword } from '../lib/auth.js';
import {
  addComment,
  createBoardUser,
  createPost,
  createWorkspaceWithOwner,
  findWorkspaceBySlug,
  toggleVote,
} from './store.js';

async function seed() {
  const existing = await findWorkspaceBySlug('acme');
  if (existing) {
    console.log('Demo workspace "acme" already exists. Skipping seed.');
    return;
  }

  const { workspace, user: owner } = await createWorkspaceWithOwner({
    companyName: 'Acme Corp',
    slug: 'acme',
    name: 'Nahid (Owner)',
    email: 'owner@acme.dev',
    passwordHash: hashPassword('password123'),
  });

  const { user: admin } = await createBoardUser({
    slug: 'acme',
    name: 'Oishi (Admin)',
    email: 'admin@acme.dev',
    passwordHash: hashPassword('password123'),
    role: 'Admin',
  });

  const { user: customer } = await createBoardUser({
    slug: 'acme',
    name: 'Rina (Customer)',
    email: 'rina@acme.dev',
    passwordHash: hashPassword('password123'),
    role: 'User',
  });

  const p1 = await createPost({
    workspaceId: workspace.id,
    authorId: customer.id,
    title: 'Dark mode for late-night work',
    description: 'The app is too bright at night. Please add a dark theme.',
  });

  const p2 = await createPost({
    workspaceId: workspace.id,
    authorId: customer.id,
    title: 'Export monthly reports to Excel',
    description: 'Shop owners need one-click .xlsx exports for accounting.',
  });

  await toggleVote({ workspaceId: workspace.id, postId: p1.id, userId: customer.id });
  await toggleVote({ workspaceId: workspace.id, postId: p1.id, userId: owner.id });
  await toggleVote({ workspaceId: workspace.id, postId: p2.id, userId: customer.id });

  await addComment({
    workspaceId: workspace.id,
    postId: p1.id,
    userId: customer.id,
    body: 'Yes please, my eyes hurt at night.',
  });
  await addComment({
    workspaceId: workspace.id,
    postId: p1.id,
    userId: admin.id,
    body: 'Thanks! We are reviewing this for our next sprint.',
  });

  console.log('Seeded demo board: /b/acme');
  console.log('Logins (password: password123):');
  console.log('  Owner: owner@acme.dev');
  console.log('  Admin: admin@acme.dev');
  console.log('  User:  rina@acme.dev');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

