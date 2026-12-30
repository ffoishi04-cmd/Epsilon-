import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  Send,
  Shield,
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
  setPostVisibility,
  togglePostVote,
  updatePostStatus,
} from '../services/auth';

export function BoardView({
  slug,
  postId,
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
  const [posts, setPosts] = useState([]);
  const [boardStats, setBoardStats] = useState({
    ideas: 0,
    votes: 0,
    planned: 0,
    done: 0,
  });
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

  // Admin panel state (Oishi: FDBK-04, FDBK-07)
  const [draftStatus, setDraftStatus] = useState('Under review');
  const [draftNote, setDraftNote] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [togglingVisibility, setTogglingVisibility] = useState(false);
  const [adminMessage, setAdminMessage] = useState('');

  const isBoardMember = Boolean(user && workspace && workspace.slug === slug);
  const isOwner = isBoardMember && user?.role === 'Owner';
  const isAdmin =
    isBoardMember && (user?.role === 'Owner' || user?.role === 'Admin');

  function computeStats(list) {
    return {
      ideas: list.length,
      votes: list.reduce((sum, p) => sum + (p.vote_count || 0), 0),
      planned: list.filter((p) => p.status === 'Planned').length,
      done: list.filter((p) => p.status === 'Done').length,
    };
  }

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
        if (statusFilter === 'all') {
          setBoardStats(computeStats(data.posts));
        }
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
      setDraftStatus('Under review');
      setDraftNote('');
      setAdminMessage('');
      return;
    }

    let cancelled = false;
    setLoadingPost(true);
    setPostError('');
    setAdminMessage('');

    fetchPostDetail(slug, postId)
      .then((data) => {
        if (cancelled) return;
        setBoard(data.workspace);
        setSelectedPost(data.post);
        setDraftStatus(data.post.status || 'Under review');
        setDraftNote(data.post.status_note || '');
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
      if (statusFilter === 'all') {
        setBoardStats(computeStats(data.posts));
      } else {
        setBoardStats((prev) => ({ ...prev, ideas: prev.ideas + 1 }));
      }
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
      setBoardStats((prev) => ({
        ...prev,
        votes: Math.max(0, prev.votes + (res.voted ? 1 : -1)),
      }));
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

  async function handleSaveStatus(e) {
    e.preventDefault();
    if (!selectedPost || !isAdmin) return;
    setSavingStatus(true);
    setPostError('');
    setAdminMessage('');
    const prevStatus = selectedPost.status;
    try {
      const updated = await updatePostStatus(slug, selectedPost.id, {
        status: draftStatus,
        status_note: draftNote,
      });
      setSelectedPost((prev) =>
        prev
          ? {
              ...prev,
              status: updated.status,
              status_note: updated.status_note,
            }
          : prev
      );
      setPosts((prev) =>
        prev.map((p) =>
          p.id === selectedPost.id
            ? {
                ...p,
                status: updated.status,
                status_note: updated.status_note,
              }
            : p
        )
      );
      if (prevStatus !== updated.status) {
        setBoardStats((prev) => ({
          ...prev,
          planned:
            prev.planned +
            (updated.status === 'Planned' ? 1 : 0) -
            (prevStatus === 'Planned' ? 1 : 0),
          done:
            prev.done +
            (updated.status === 'Done' ? 1 : 0) -
            (prevStatus === 'Done' ? 1 : 0),
        }));
      }
      setDraftNote(updated.status_note || '');
      setAdminMessage(`Status saved as "${updated.status}".`);
    } catch (err) {
      setPostError(err.message);
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleToggleVisibility(targetPostId, nextHidden) {
    if (!isAdmin) return;
    const isDetailView = selectedPost?.id === targetPostId;
    setTogglingVisibility(true);
    if (isDetailView) setPostError('');
    else setError('');
    setAdminMessage('');
    try {
      const updated = await setPostVisibility(slug, targetPostId, nextHidden);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === targetPostId ? { ...p, is_hidden: updated.is_hidden } : p
        )
      );
      if (isDetailView) {
        setSelectedPost((prev) =>
          prev ? { ...prev, is_hidden: updated.is_hidden } : prev
        );
        setAdminMessage(
          updated.is_hidden
            ? 'Post hidden from the board, roadmap, and public API.'
            : 'Post is visible again on the board.'
        );
      }
    } catch (err) {
      if (isDetailView) setPostError(err.message);
      else setError(err.message);
    } finally {
      setTogglingVisibility(false);
    }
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
        <Loader2 className="h-6 w-6 animate-spin text-[#2563eb]" />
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
    <div className="py-2 sm:py-4">
      <BoardNav
        board={board}
        slug={slug}
        activeTab="board"
        user={user}
        isBoardMember={isBoardMember}
        isOwner={isOwner}
        onOpenTeam={onOpenTeam}
        onNavigate={onNavigate}
        onRequireAuth={onRequireAuth}
        onSignOut={onSignOut}
        theme={theme}
        onToggleTheme={onToggleTheme}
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
              className="h-9 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#2563eb]"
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
              className="w-full rounded-lg border p-3 text-sm outline-none focus:border-[#2563eb]"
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
                className="h-8 rounded-full bg-[#2563eb] px-4 text-xs font-medium text-white cursor-pointer"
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
              <Loader2 className="h-6 w-6 animate-spin text-[#2563eb]" />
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
                      {selectedPost.is_hidden && (
                        <span
                          className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] uppercase"
                          style={{
                            backgroundColor: 'rgba(239, 68, 68, 0.1)',
                            borderColor: 'rgba(239, 68, 68, 0.3)',
                            color: '#ef4444',
                          }}
                        >
                          <EyeOff className="h-2.5 w-2.5" />
                          Hidden
                        </span>
                      )}
                      <span
                        className="text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        by {selectedPost.author?.name || 'Member'} ·{' '}
                        {formatDhakaDate(selectedPost.created_at)}
                      </span>
                    </div>
                <h2
                  className="mt-2 text-lg font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {selectedPost.title}
                </h2>
                {selectedPost.description && (
                  <p
                    className="mt-2 text-sm leading-relaxed"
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
                    }}
                  >
                    <span
                      className="font-mono-tech mr-1.5 text-[10px] uppercase"
                      style={{ color: 'var(--heat-500)' }}
                    >
                      Note:
                    </span>
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {selectedPost.status_note}
                    </span>
                  </div>
                )}
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => handleVote(selectedPost.id)}
                className="flex min-w-[54px] flex-col items-center rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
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

            {/* Admin Panel (Oishi: FDBK-04, FDBK-07) */}
            {isAdmin && (
              <div
                className="mt-5 rounded-xl border p-4"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--heat-border)',
                }}
              >
                <div className="mb-3 flex items-center gap-2">
                  <Shield className="h-3.5 w-3.5 text-[#2563eb]" />
                  <h3
                    className="font-mono-tech text-[11px] font-medium uppercase tracking-wider"
                    style={{ color: 'var(--heat-500)' }}
                  >
                    Admin Panel
                  </h3>
                </div>

                <form onSubmit={handleSaveStatus} className="space-y-3">
                  <div>
                    <p
                      className="mb-1.5 text-xs font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Status
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {STATUS_OPTIONS.map((statusOption) => {
                        const active = draftStatus === statusOption;
                        return (
                          <button
                            key={statusOption}
                            type="button"
                            onClick={() => setDraftStatus(statusOption)}
                            className="rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer"
                            style={
                              active
                                ? {
                                    backgroundColor: '#2563eb',
                                    borderColor: '#2563eb',
                                    color: '#ffffff',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-input)',
                                    borderColor: 'var(--border-input)',
                                    color: 'var(--text-secondary)',
                                  }
                            }
                          >
                            {statusOption}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="status-note"
                      className="mb-1.5 block text-xs font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Public note
                    </label>
                    <input
                      id="status-note"
                      type="text"
                      maxLength={280}
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder="e.g. Coming in January."
                      className="h-9 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#2563eb]"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-input)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>

                  {adminMessage && (
                    <div
                      className="flex items-center gap-1.5 text-xs"
                      style={{ color: '#10b981' }}
                      role="status"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{adminMessage}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingStatus}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#2563eb] px-4 text-xs font-medium text-white disabled:opacity-60 cursor-pointer"
                    >
                      {savingStatus && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      {savingStatus ? 'Saving...' : 'Save status'}
                    </button>

                    <button
                      type="button"
                      disabled={togglingVisibility}
                      onClick={() =>
                        handleToggleVisibility(
                          selectedPost.id,
                          !selectedPost.is_hidden
                        )
                      }
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium disabled:opacity-60 cursor-pointer"
                      style={{
                        borderColor: selectedPost.is_hidden
                          ? 'rgba(16, 185, 129, 0.35)'
                          : 'rgba(239, 68, 68, 0.35)',
                        color: selectedPost.is_hidden ? '#10b981' : '#ef4444',
                      }}
                    >
                      {selectedPost.is_hidden ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                      {selectedPost.is_hidden
                        ? 'Unhide this post'
                        : 'Hide this post'}
                    </button>
                  </div>
                </form>

                <p
                  className="mt-3 text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Only Admins see this panel. The server refuses these actions from anyone else.
                </p>
              </div>
            )}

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
                        className="h-9 min-w-0 flex-1 rounded-lg border px-3 text-sm outline-none focus:border-[#2563eb]"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-input)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <button
                        type="submit"
                        disabled={commenting}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-xs font-medium text-white cursor-pointer"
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
        /* Public Board List + Stat Strip + Sort/Filter Controls (FDBK-01, FDBK-05) */
        <>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            {[
              { ico: '#', val: boardStats.ideas, lbl: 'Ideas' },
              { ico: '^', val: boardStats.votes, lbl: 'Total Votes' },
              { ico: '*', val: boardStats.planned, lbl: 'Planned' },
              { ico: '✓', val: boardStats.done, lbl: 'Shipped' },
            ].map((stat, idx) => (
              <motion.div
                key={stat.lbl}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05, duration: 0.35 }}
                whileHover={{ y: -2 }}
                className="glass-pill rounded-2xl px-4 py-3 text-center"
              >
                <div
                  className="font-display text-lg leading-none"
                  style={{ color: 'var(--heat-500)' }}
                >
                  {stat.ico}
                </div>
                <div
                  className="tabular-nums mt-1 text-xl font-semibold tracking-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {stat.val}
                </div>
                <div
                  className="text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {stat.lbl}
                </div>
              </motion.div>
            ))}
          </motion.div>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5">
            <div
              className="glass-pill flex items-center gap-1 rounded-full p-1"
              role="group"
              aria-label="Sort posts"
            >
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
                    className="h-7 rounded-full px-3.5 text-xs font-medium transition-all cursor-pointer"
                    style={{
                      backgroundColor: active ? '#2563eb' : 'transparent',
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
                className="h-8 rounded-full border px-3 text-xs outline-none focus:border-[#2563eb] cursor-pointer"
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
              <Loader2 className="h-5 w-5 animate-spin text-[#2563eb]" />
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
              {posts.map((post, idx) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.32,
                    delay: Math.min(idx * 0.04, 0.28),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  whileHover={{ y: -2 }}
                  className="glass-pill flex items-center justify-between gap-3 rounded-2xl p-3.5 transition-colors hover:border-[#2563eb]/45 sm:gap-4 sm:p-4"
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
                      {post.is_hidden && (
                        <span
                          className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] uppercase"
                          style={{
                            backgroundColor: 'rgba(239, 68, 68, 0.1)',
                            borderColor: 'rgba(239, 68, 68, 0.3)',
                            color: '#ef4444',
                          }}
                        >
                          <EyeOff className="h-2.5 w-2.5" />
                          Hidden
                        </span>
                      )}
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
                    {post.status_note && (
                      <p
                        className="mt-1.5 line-clamp-1 text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {post.status_note}
                      </p>
                    )}
                  </button>

                  {post.is_hidden && isAdmin ? (
                    <button
                      type="button"
                      disabled={togglingVisibility}
                      onClick={() => handleToggleVisibility(post.id, false)}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-medium disabled:opacity-60 cursor-pointer"
                      style={{
                        borderColor: 'rgba(16, 185, 129, 0.35)',
                        color: '#10b981',
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Unhide
                    </button>
                  ) : (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.88 }}
                      onClick={() => handleVote(post.id)}
                      aria-label={post.viewer_has_voted ? 'Remove vote' : 'Upvote'}
                      className="flex min-w-[48px] shrink-0 flex-col items-center rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-shadow cursor-pointer"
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
                        boxShadow: post.viewer_has_voted
                          ? '0 0 14px rgba(37, 99, 235, 0.24)'
                          : 'none',
                      }}
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                      <span className="tabular-nums">{post.vote_count}</span>
                    </motion.button>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
