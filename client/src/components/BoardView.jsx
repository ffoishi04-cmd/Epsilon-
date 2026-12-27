import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronUp,
  Loader2,
  MessageSquare,
  Send,
} from 'lucide-react';
import { BoardNav } from './BoardNav';
import {
  STATUS_OPTIONS,
  formatDhakaDate,
  formatDhakaDateTime,
  getStatusStyle,
} from '../lib/format';
import {
  addPostComment,
  createBoardPost,
  fetchBoard,
  fetchPostDetail,
  togglePostVote,
} from '../services/auth';

export function BoardView({
  slug,
  postId,
  user,
  workspace,
  onNavigate,
  onRequireAuth,
  onSignOut,
}) {
  const [board, setBoard] = useState(null);
  const [posts, setPosts] = useState([]);
  const [sortBy, setSortBy] = useState('votes');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState('');

  const [showNewForm, setShowNewForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [posting, setPosting] = useState(false);

  const [selectedPost, setSelectedPost] = useState(null);
  const [loadingPost, setLoadingPost] = useState(false);
  const [postError, setPostError] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [commenting, setCommenting] = useState(false);

  const isBoardMember = Boolean(user && workspace && workspace.slug === slug);

  // Load board posts whenever slug, sort, status, or user changes
  useEffect(() => {
    let cancelled = false;
    const isInitial = !board || board.slug !== slug;
    if (isInitial) setLoading(true);
    else setLoadingList(true);
    setError('');

    fetchBoard(slug, { sort: sortBy, status: statusFilter })
      .then((data) => {
        if (cancelled) return;
        setBoard(data.workspace);
        setPosts(data.posts);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Could not load board.');
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
        setLoadingList(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, sortBy, statusFilter, user?.id]);

  // Load post detail when route URL has /posts/:postId
  useEffect(() => {
    if (!postId) {
      setSelectedPost(null);
      setPostError('');
      return;
    }

    let cancelled = false;
    setLoadingPost(true);
    setPostError('');

    fetchPostDetail(slug, postId)
      .then((data) => {
        if (cancelled) return;
        setBoard(data.workspace);
        setSelectedPost(data.post);
      })
      .catch((err) => {
        if (cancelled) return;
        setSelectedPost(null);
        setPostError(err.message || 'Post not found.');
      })
      .finally(() => {
        if (!cancelled) setLoadingPost(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, postId, user?.id]);

  async function handleCreatePost(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setPosting(true);
    setError('');
    try {
      await createBoardPost(slug, { title, description });
      setTitle('');
      setDescription('');
      setShowNewForm(false);
      const data = await fetchBoard(slug, { sort: sortBy, status: statusFilter });
      setPosts(data.posts);
    } catch (err) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  }

  async function handleVote(targetPostId) {
    if (!isBoardMember) {
      onRequireAuth();
      return;
    }
    try {
      const res = await togglePostVote(slug, targetPostId);
      setPosts((prev) => {
        const updated = prev.map((p) =>
          p.id === targetPostId
            ? { ...p, vote_count: res.vote_count, viewer_has_voted: res.voted }
            : p
        );
        if (sortBy === 'votes') {
          return [...updated].sort((a, b) => {
            if (b.vote_count !== a.vote_count) return b.vote_count - a.vote_count;
            return b.created_at.localeCompare(a.created_at);
          });
        }
        return updated;
      });
      if (selectedPost?.id === targetPostId) {
        setSelectedPost((prev) =>
          prev
            ? { ...prev, vote_count: res.vote_count, viewer_has_voted: res.voted }
            : prev
        );
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function openPost(id) {
    onNavigate(`/b/${slug}/posts/${encodeURIComponent(id)}`);
  }

  async function handleAddComment(e) {
    e.preventDefault();
    if (!commentBody.trim() || !selectedPost) return;
    if (!isBoardMember) {
      onRequireAuth();
      return;
    }
    setCommenting(true);
    try {
      const comment = await addPostComment(slug, selectedPost.id, commentBody);
      setSelectedPost((prev) =>
        prev ? { ...prev, comments: [...prev.comments, comment] } : prev
      );
      setPosts((prev) =>
        prev.map((p) =>
          p.id === selectedPost.id
            ? { ...p, comment_count: (p.comment_count || 0) + 1 }
            : p
        )
      );
      setCommentBody('');
    } catch (err) {
      setPostError(err.message);
    } finally {
      setCommenting(false);
    }
  }

  if (loading && !postId) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-[#fa5d19]" />
      </div>
    );
  }

  if (error && !board && !postId) {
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

  return (
    <div className="px-4 py-6 sm:px-6 sm:py-7">
      <BoardNav
        board={board}
        slug={slug}
        activeTab="board"
        user={user}
        isBoardMember={isBoardMember}
        onNavigate={onNavigate}
        onRequireAuth={onRequireAuth}
        onSignOut={onSignOut}
        onNewIdea={() => {
          if (postId) onNavigate(`/b/${slug}`);
          setShowNewForm((v) => !v);
        }}
      />

      {error && (
        <div
          className="mb-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs"
          style={{
            backgroundColor: 'var(--heat-soft)',
            borderColor: 'var(--heat-border)',
            color: 'var(--heat-500)',
          }}
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* New Post Form */}
      <AnimatePresence>
        {showNewForm && isBoardMember && !postId && (
          <motion.form
            onSubmit={handleCreatePost}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 space-y-3 overflow-hidden rounded-xl border p-4"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-input)',
            }}
          >
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short, clear idea title..."
              className="h-9 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#fa5d19]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-input)',
                color: 'var(--text-primary)',
              }}
            />
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the problem or improvement..."
              className="w-full rounded-lg border p-3 text-sm outline-none focus:border-[#fa5d19]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-input)',
                color: 'var(--text-primary)',
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="h-8 rounded-full px-3 text-xs cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={posting}
                className="h-8 rounded-full bg-[#fa5d19] px-4 text-xs font-medium text-white cursor-pointer"
              >
                {posting ? 'Posting...' : 'Submit Idea'}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Post Detail Page (/b/:slug/posts/:postId) */}
      {postId ? (
        <div>
          <button
            type="button"
            onClick={() => onNavigate(`/b/${slug}`)}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to board
          </button>

          {loadingPost ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin text-[#fa5d19]" />
            </div>
          ) : postError && !selectedPost ? (
            <div
              className="rounded-xl border px-4 py-10 text-center text-sm"
              style={{
                backgroundColor: 'var(--heat-soft)',
                borderColor: 'var(--heat-border)',
                color: 'var(--heat-500)',
              }}
            >
              {postError}
            </div>
          ) : (
            selectedPost && (
              <div
                className="rounded-xl border p-4 sm:p-5"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-input)',
                }}
              >
                <div className="flex items-start justify-between gap-3 sm:gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="font-mono-tech inline-block rounded-full border px-2 py-0.5 text-[10px] uppercase"
                        style={getStatusStyle(selectedPost.status)}
                      >
                        {selectedPost.status}
                      </span>
                      <span
                        className="text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        by {selectedPost.author?.name || 'Member'} ·{' '}
                        {formatDhakaDate(selectedPost.created_at)}
                      </span>
                    </div>
                    <h2
                      className="mt-2 break-words text-lg font-semibold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {selectedPost.title}
                    </h2>
                    {selectedPost.description && (
                      <p
                        className="mt-2 whitespace-pre-wrap text-sm leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {selectedPost.description}
                      </p>
                    )}
                    {selectedPost.status_note && (
                      <div
                        className="mt-3 rounded-lg border px-3 py-2 text-xs"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-input)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <span
                          className="font-medium"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          Team note:{' '}
                        </span>
                        {selectedPost.status_note}
                      </div>
                    )}
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => handleVote(selectedPost.id)}
                    aria-label={
                      selectedPost.viewer_has_voted ? 'Remove vote' : 'Upvote'
                    }
                    className="flex min-w-[52px] shrink-0 flex-col items-center rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: selectedPost.viewer_has_voted
                        ? 'var(--heat-soft)'
                        : 'var(--bg-canvas)',
                      borderColor: selectedPost.viewer_has_voted
                        ? 'var(--heat-border)'
                        : 'var(--border-input)',
                      color: selectedPost.viewer_has_voted
                        ? 'var(--heat-500)'
                        : 'var(--text-primary)',
                    }}
                  >
                    <ChevronUp className="h-4 w-4" />
                    <span>{selectedPost.vote_count}</span>
                  </motion.button>
                </div>

                {/* Comments (oldest first) */}
                <div
                  className="mt-6 border-t pt-5"
                  style={{ borderColor: 'var(--line-grid)' }}
                >
                  <h3
                    className="font-mono-tech mb-3 text-xs uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Comments ({selectedPost.comments?.length || 0})
                  </h3>

                  {postError && (
                    <p
                      className="mb-3 text-xs"
                      style={{ color: 'var(--heat-500)' }}
                    >
                      {postError}
                    </p>
                  )}

                  {(selectedPost.comments || []).length === 0 ? (
                    <p
                      className="py-4 text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      No comments yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {selectedPost.comments.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-lg border px-3.5 py-2.5 text-sm"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-input)',
                          }}
                        >
                          <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span
                              className="font-medium"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {c.author?.name || 'Member'}
                            </span>
                            <span
                              className="font-mono-tech text-[10px]"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {c.author?.role}
                            </span>
                            <span
                              className="text-[11px]"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {formatDhakaDateTime(c.created_at)}
                            </span>
                          </div>
                          <p
                            className="break-words"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {c.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {isBoardMember ? (
                    <form onSubmit={handleAddComment} className="mt-4 flex gap-2">
                      <input
                        type="text"
                        required
                        value={commentBody}
                        onChange={(e) => setCommentBody(e.target.value)}
                        placeholder="Write a comment..."
                        className="h-9 min-w-0 flex-1 rounded-lg border px-3 text-sm outline-none focus:border-[#fa5d19]"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-input)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <button
                        type="submit"
                        disabled={commenting}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#fa5d19] px-3.5 text-xs font-medium text-white cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Post
                      </button>
                    </form>
                  ) : (
                    <p
                      className="mt-4 text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <button
                        type="button"
                        onClick={onRequireAuth}
                        className="underline cursor-pointer"
                        style={{ color: 'var(--heat-500)' }}
                      >
                        Log in
                      </button>{' '}
                      to join the discussion.
                    </p>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      ) : (
        /* Public Board List + Sort/Filter Controls (FDBK-01, FDBK-05) */
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5" role="group" aria-label="Sort posts">
              {[
                { id: 'votes', label: 'Most votes' },
                { id: 'newest', label: 'Newest' },
              ].map((opt) => {
                const active = sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortBy(opt.id)}
                    className="h-8 rounded-full px-3 text-xs font-medium transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--heat-500)' : 'var(--bg-pill)',
                      color: active ? '#ffffff' : 'var(--text-secondary)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="status-filter"
                className="text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                Status:
              </label>
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 rounded-full border px-3 text-xs outline-none focus:border-[#fa5d19] cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-input)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="all">All</option>
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loadingList ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-5 w-5 animate-spin text-[#fa5d19]" />
            </div>
          ) : posts.length === 0 ? (
            <div
              className="rounded-xl border px-4 py-12 text-center"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-input)',
              }}
            >
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                {statusFilter !== 'all'
                  ? `No ideas with status "${statusFilter}".`
                  : 'No ideas yet. Be the first to post one!'}
              </p>
              {statusFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className="mt-3 text-xs font-medium underline cursor-pointer"
                  style={{ color: 'var(--heat-500)' }}
                >
                  Clear filter
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <div
                  key={post.id}
                  className="flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors hover:border-[#fa5d19]/40 sm:gap-4 sm:p-4"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-input)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => openPost(post.id)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <h3
                      className="break-words text-sm font-semibold sm:text-[15px]"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {post.title}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className="font-mono-tech rounded-full border px-2 py-0.5 text-[10px] uppercase"
                        style={getStatusStyle(post.status)}
                      >
                        {post.status}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <MessageSquare className="h-3 w-3" />
                        {post.comment_count || 0}
                      </span>
                      <span
                        className="text-[11px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {formatDhakaDate(post.created_at)}
                      </span>
                    </div>
                  </button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => handleVote(post.id)}
                    aria-label={post.viewer_has_voted ? 'Remove vote' : 'Upvote'}
                    className="flex min-w-[48px] shrink-0 flex-col items-center rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: post.viewer_has_voted
                        ? 'var(--heat-soft)'
                        : 'var(--bg-canvas)',
                      borderColor: post.viewer_has_voted
                        ? 'var(--heat-border)'
                        : 'var(--border-input)',
                      color: post.viewer_has_voted
                        ? 'var(--heat-500)'
                        : 'var(--text-primary)',
                    }}
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                    <span>{post.vote_count}</span>
                  </motion.button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
