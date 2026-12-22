import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ChevronUp,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  Send,
} from 'lucide-react';
import {
  addPostComment,
  createBoardPost,
  fetchBoard,
  fetchPostDetail,
  togglePostVote,
} from '../services/auth';

export function BoardView({
  slug,
  user,
  workspace,
  onRequireAuth,
  onSignOut,
}) {
  const [board, setBoard] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showNewForm, setShowNewForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [posting, setPosting] = useState(false);

  const [selectedPost, setSelectedPost] = useState(null);
  const [commentBody, setCommentBody] = useState('');
  const [commenting, setCommenting] = useState(false);

  const isBoardMember = Boolean(user && workspace && workspace.slug === slug);

  async function loadBoard() {
    setLoading(true);
    setError('');
    try {
      const data = await fetchBoard(slug);
      setBoard(data.workspace);
      setPosts(data.posts);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBoard();
  }, [slug, user?.id]);

  async function handleCreatePost(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setPosting(true);
    setError('');
    try {
      const post = await createBoardPost(slug, { title, description });
      setPosts((prev) => [post, ...prev]);
      setTitle('');
      setDescription('');
      setShowNewForm(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  }

  async function handleVote(postId) {
    if (!isBoardMember) {
      onRequireAuth();
      return;
    }
    try {
      const res = await togglePostVote(slug, postId);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, vote_count: res.vote_count, viewer_has_voted: res.voted }
            : p
        )
      );
      if (selectedPost?.id === postId) {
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

  async function openPost(postId) {
    try {
      const data = await fetchPostDetail(slug, postId);
      setSelectedPost(data.post);
    } catch (err) {
      setError(err.message);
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
      setError(err.message);
    } finally {
      setCommenting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-[#fa5d19]" />
      </div>
    );
  }

  if (error && !board) {
    return (
      <div className="px-6 py-16 text-center">
        <p className="text-sm font-medium" style={{ color: 'var(--heat-500)' }}>
          {error}
        </p>
      </div>
    );
  }

  return (
    <div className="px-5 py-7 sm:px-6">
      {/* Board Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p
            className="font-mono-tech text-[11px] uppercase tracking-wider"
            style={{ color: 'var(--heat-500)' }}
          >
            /b/{board?.slug}
          </p>
          <h1
            className="text-xl font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            {board?.name} Feedback Board
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {isBoardMember ? (
            <>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => setShowNewForm((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#fa5d19] px-3.5 text-xs font-medium text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                New Idea
              </motion.button>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs cursor-pointer"
                style={{
                  borderColor: 'var(--border-input)',
                  color: 'var(--text-secondary)',
                }}
              >
                <LogOut className="h-3.5 w-3.5" />
                {user.name}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onRequireAuth}
              className="inline-flex h-9 items-center rounded-full bg-[#fa5d19] px-4 text-xs font-medium text-white cursor-pointer"
            >
              Log in to post
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="mb-4 text-xs" style={{ color: 'var(--heat-500)' }}>
          {error}
        </p>
      )}

      {/* New Post Form */}
      <AnimatePresence>
        {showNewForm && isBoardMember && (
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

      {/* Post Detail + Oldest-First Comments */}
      {selectedPost ? (
        <div>
          <button
            type="button"
            onClick={() => setSelectedPost(null)}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to board
          </button>

          <div
            className="rounded-xl border p-5"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-input)',
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span
                  className="font-mono-tech inline-block rounded-full border px-2 py-0.5 text-[10px] uppercase"
                  style={{
                    borderColor: 'var(--border-input)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {selectedPost.status}
                </span>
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

              <div className="space-y-3">
                {(selectedPost.comments || []).map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg border px-3.5 py-2.5 text-sm"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-input)',
                    }}
                  >
                    <div className="mb-1 flex items-center gap-2 text-xs">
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
                    </div>
                    <p style={{ color: 'var(--text-secondary)' }}>{c.body}</p>
                  </div>
                ))}
              </div>

              {isBoardMember ? (
                <form onSubmit={handleAddComment} className="mt-4 flex gap-2">
                  <input
                    type="text"
                    required
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder="Write a comment..."
                    className="h-9 flex-1 rounded-lg border px-3 text-sm outline-none focus:border-[#fa5d19]"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-input)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={commenting}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#fa5d19] px-3.5 text-xs font-medium text-white cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Post
                  </button>
                </form>
              ) : (
                <p className="mt-4 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Log in to join the discussion.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Post List */
        <div className="space-y-3">
          {posts.length === 0 ? (
            <p className="py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No ideas yet. Be the first to post one!
            </p>
          ) : (
            posts.map((post) => (
              <div
                key={post.id}
                className="flex items-center justify-between gap-4 rounded-xl border p-4 transition-colors"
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
                  <div className="flex items-center gap-2">
                    <span
                      className="font-mono-tech rounded-full border px-2 py-0.5 text-[10px] uppercase"
                      style={{
                        borderColor: 'var(--border-input)',
                        color: 'var(--text-secondary)',
                      }}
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
                  </div>
                  <h3
                    className="mt-1.5 truncate text-sm font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {post.title}
                  </h3>
                </button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => handleVote(post.id)}
                  className="flex min-w-[48px] flex-col items-center rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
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
            ))
          )}
        </div>
      )}
    </div>
  );
}

