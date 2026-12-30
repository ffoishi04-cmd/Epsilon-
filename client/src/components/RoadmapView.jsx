import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, ChevronUp, Loader2, MessageSquare } from 'lucide-react';
import { BoardNav } from './BoardNav';
import { fetchRoadmap } from '../services/auth';

const COLUMNS = [
  {
    key: 'planned',
    label: 'Planned',
    dotColor: '#d97706',
    emptyText: 'Nothing planned yet.',
  },
  {
    key: 'in_progress',
    label: 'In progress',
    dotColor: '#2563eb',
    emptyText: 'Nothing in progress yet.',
  },
  {
    key: 'done',
    label: 'Done',
    dotColor: '#16a34a',
    emptyText: 'No completed ideas yet.',
  },
];

export function RoadmapView({
  slug,
  user,
  workspace,
  onNavigate,
  onRequireAuth,
  onSignOut,
  onOpenTeam,
  theme,
  onToggleTheme,
}) {
  const [board, setBoard] = useState(null);
  const [columns, setColumns] = useState({
    planned: [],
    in_progress: [],
    done: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isBoardMember = Boolean(user && workspace && workspace.slug === slug);
  const isOwner = isBoardMember && user?.role === 'Owner';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    fetchRoadmap(slug)
      .then((data) => {
        if (cancelled) return;
        setBoard(data.workspace);
        setColumns(data.columns);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Could not load roadmap.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, user?.id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-[#2563eb]" />
      </div>
    );
  }

  if (error && !board) {
    return (
      <div className="px-5 py-16 text-center sm:px-6">
        <div
          className="mx-auto inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm"
          style={{
            backgroundColor: 'var(--heat-soft)',
            borderColor: 'var(--heat-border)',
            color: 'var(--heat-500)',
          }}
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      </div>
    );
  }

  const totalItems =
    columns.planned.length + columns.in_progress.length + columns.done.length;

  return (
    <div className="py-2 sm:py-4">
      <BoardNav
        board={board}
        slug={slug}
        activeTab="roadmap"
        user={user}
        isBoardMember={isBoardMember}
        isOwner={isOwner}
        onOpenTeam={onOpenTeam}
        onNavigate={onNavigate}
        onRequireAuth={onRequireAuth}
        onSignOut={onSignOut}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />

      <div className="mb-5">
        <h2
          className="text-xl font-semibold tracking-[-0.04em]"
          style={{ color: 'var(--text-primary)' }}
        >
          Public <span className="serif">roadmap</span>
        </h2>
        <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          See what is planned, being built, and already shipped.
        </p>
      </div>

      {totalItems === 0 ? (
        <div
          className="rounded-xl border px-4 py-12 text-center text-sm"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-input)',
            color: 'var(--text-muted)',
          }}
        >
          No items on the roadmap yet. Check back soon!
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const items = columns[col.key] || [];
            return (
              <motion.section
                key={col.key}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="glass-pill flex min-w-0 flex-col rounded-2xl p-3.5"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: col.dotColor }}
                    />
                    <h3
                      className="text-xs font-semibold uppercase tracking-wide"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {col.label}
                    </h3>
                  </div>
                  <span
                    className="font-mono-tech rounded-full px-2 py-0.5 text-[10px]"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {items.length}
                  </span>
                </div>

                {items.length === 0 ? (
                  <p
                    className="rounded-lg border border-dashed px-3 py-6 text-center text-xs"
                    style={{
                      borderColor: 'var(--border-input)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {col.emptyText}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {items.map((post) => (
                      <motion.button
                        key={post.id}
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() =>
                          onNavigate(`/b/${slug}/posts/${encodeURIComponent(post.id)}`)
                        }
                        className="w-full rounded-xl border p-3 text-left transition-colors hover:border-[#2563eb]/50 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-input)',
                        }}
                      >
                        <p
                          className="break-words text-sm font-medium leading-snug"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {post.title}
                        </p>
                        {post.status_note && (
                          <p
                            className="mt-1.5 line-clamp-2 text-xs leading-relaxed"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {post.status_note}
                          </p>
                        )}
                        <div
                          className="mt-2.5 flex items-center gap-3 text-xs"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <span
                            className="inline-flex items-center gap-1 font-medium"
                            style={{
                              color: post.viewer_has_voted
                                ? 'var(--heat-500)'
                                : 'var(--text-secondary)',
                            }}
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                            {post.vote_count}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="h-3 w-3" />
                            {post.comment_count || 0}
                          </span>
                        </div>
                      </motion.button>
                    ))}
                  </div>
                )}
              </motion.section>
            );
          })}
        </div>
      )}
    </div>
  );
}
