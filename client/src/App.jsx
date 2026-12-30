import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { BoardView } from './components/BoardView';
import { RoadmapView } from './components/RoadmapView';
import { TeamView } from './components/TeamView';
import { ThemeToggle } from './components/ThemeToggle';
import {
  boardSignUp,
  companySignUp,
  getCurrentSession,
  signInWithEmail,
  signOut,
} from './services/auth';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];

function parseRoute() {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);

  const postMatch = path.match(/^\/b\/([a-z0-9-]+)\/posts\/([^/]+)\/?$/i);
  if (postMatch) {
    return {
      kind: 'board',
      slug: postMatch[1].toLowerCase(),
      tab: 'post',
      postId: decodeURIComponent(postMatch[2]),
      authMode: null,
    };
  }

  const subMatch = path.match(/^\/b\/([a-z0-9-]+)\/(roadmap)\/?$/i);
  if (subMatch) {
    return {
      kind: 'board',
      slug: subMatch[1].toLowerCase(),
      tab: subMatch[2].toLowerCase(),
      postId: null,
      authMode: null,
    };
  }

  const boardMatch = path.match(/^\/b\/([a-z0-9-]+)(?:\/(signin|signup|team))?\/?$/i);
  if (boardMatch) {
    const slug = boardMatch[1].toLowerCase();
    const rawSub = boardMatch[2]?.toLowerCase();
    if (rawSub === 'team') {
      return { kind: 'team', slug, authMode: null };
    }
    const sub = rawSub || params.get('view');
    const authMode = sub === 'signup' || sub === 'signin' ? sub : null;
    return { kind: 'board', slug, tab: 'board', postId: null, authMode };
  }

  return {
    kind: 'auth',
    slug: null,
    tab: null,
    postId: null,
    authMode: params.get('view') === 'signup' ? 'signup' : 'signin',
  };
}

function getInitialTheme() {
  const saved = localStorage.getItem('epsilon_theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return 'light';
}

const TICKER_ITEMS = [
  'Public Boards',
  'One-Click Upvoting',
  'Live Roadmap',
  'Team Roles',
  'Instant Sync',
];

export function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [route, setRoute] = useState(parseRoute);
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [view, setView] = useState(route.authMode || 'signin');
  const [companyName, setCompanyName] = useState('');
  const [slugInput, setSlugInput] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('epsilon_theme', theme);
  }, [theme]);

  useEffect(() => {
    const onPopState = () => {
      const next = parseRoute();
      setRoute(next);
      if (next.authMode) setView(next.authMode);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    getCurrentSession()
      .then((session) => {
        if (session?.user) {
          setUser(session.user);
          setWorkspace(session.workspace);
        }
      })
      .finally(() => setCheckingSession(false));
  }, []);

  function navigate(path) {
    window.history.pushState({}, '', path);
    const next = parseRoute();
    setRoute(next);
    if (next.authMode) setView(next.authMode);
  }

  function switchView(nextView) {
    if (nextView === view) return;
    setError('');
    setView(nextView);
    const url = new URL(window.location.href);
    url.searchParams.set('view', nextView);
    window.history.replaceState({}, '', url);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      let result;
      if (route.kind === 'board' && route.slug) {
        result =
          view === 'signup'
            ? await boardSignUp({ slug: route.slug, name, email, password })
            : await signInWithEmail({ email, password, slug: route.slug });
      } else {
        result =
          view === 'signup'
            ? await companySignUp({
                companyName,
                slug: slugInput,
                name,
                email,
                password,
              })
            : await signInWithEmail({ email, password });
      }

      setUser(result.user);
      setWorkspace(result.workspace);
      setPassword('');
      if (result.workspace?.slug) {
        navigate(`/b/${result.workspace.slug}`);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    setUser(null);
    setWorkspace(null);
  }

  const showBoard = route.kind === 'board' && !route.authMode;
  const showTeam = route.kind === 'team';
  const isBoardAuth = route.kind === 'board' && Boolean(route.authMode);
  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="relative min-h-screen overflow-x-hidden"
        style={{ backgroundColor: 'var(--bg-canvas)' }}
      >
        {/* Moving Dotted Background, Dotted Orange Flowers & Swaying Grass */}
        <AmbientBackdrop theme={theme} />

        {checkingSession ? (
          <div className="relative z-10 flex min-h-screen items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563eb]" />
          </div>
        ) : showTeam ? (
          <div className="relative z-10 mx-auto max-w-4xl px-4 py-6 sm:px-6">
            <TeamView
              slug={route.slug}
              user={user}
              workspace={workspace}
              onBack={() => navigate(`/b/${route.slug}`)}
              onRequireAuth={() => navigate(`/b/${route.slug}?view=signin`)}
              theme={theme}
              onToggleTheme={toggleTheme}
            />
          </div>
        ) : showBoard ? (
          <div className="relative z-10 mx-auto max-w-5xl px-4 py-6 sm:px-6">
            {route.tab === 'roadmap' ? (
              <RoadmapView
                slug={route.slug}
                user={user}
                workspace={workspace}
                onNavigate={navigate}
                onRequireAuth={() => navigate(`/b/${route.slug}?view=signin`)}
                onSignOut={handleSignOut}
                onOpenTeam={() => navigate(`/b/${route.slug}/team`)}
                theme={theme}
                onToggleTheme={toggleTheme}
              />
            ) : (
              <BoardView
                slug={route.slug}
                postId={route.postId}
                user={user}
                workspace={workspace}
                onNavigate={navigate}
                onRequireAuth={() => navigate(`/b/${route.slug}?view=signin`)}
                onSignOut={handleSignOut}
                onOpenTeam={() => navigate(`/b/${route.slug}/team`)}
                theme={theme}
                onToggleTheme={toggleTheme}
              />
            )}
          </div>
        ) : (
          /* Editorial Alwayzz-Inspired Auth Stage */
          <div className="relative z-10 mx-auto flex min-h-screen max-w-[1100px] flex-col justify-between px-5 py-6 sm:px-9">
            <header className="flex items-center justify-between">
              <span
                className="serif text-[30px] leading-none tracking-[-0.06em]"
                style={{ color: 'var(--text-primary)' }}
              >
                Epsilon
                <sup className="font-sans text-[13px] font-semibold not-italic tracking-normal -top-[0.35em]">
                  ®
                </sup>
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/b/acme')}
                  className="glass-pill hidden items-center gap-2 rounded-full px-4 py-2 text-xs font-medium sm:inline-flex cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span className="h-2 w-2 rounded-full bg-[#17c964]" />
                  Demo /b/acme
                </button>
                <ThemeToggle theme={theme} onToggle={toggleTheme} />
              </div>
            </header>

            <main className="mx-auto my-auto w-full max-w-[460px] py-8">
              {/* Scrolling Ticker Strip */}
              <div className="ticker-mask mx-auto mb-6 h-8 w-full max-w-[420px]">
                <div className="ticker-track items-center h-8">
                  {[...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS].map(
                    (label, idx) => (
                      <span
                        key={idx}
                        className="mr-3 rounded-full px-3.5 py-1 text-xs font-medium whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--bg-pill)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {label}
                      </span>
                    )
                  )}
                </div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
                className="mb-7 text-center"
              >
                <h1
                  className="text-4xl leading-[1.03] font-semibold tracking-[-0.06em] sm:text-5xl"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {isBoardAuth ? (
                    <>
                      Join <span className="serif">{route.slug}</span>
                      <sup className="font-sans text-sm font-semibold not-italic tracking-normal -top-[0.65em]">
                        ®
                      </sup>
                    </>
                  ) : view === 'signin' ? (
                    <>
                      Feedback <span className="serif">alwayzz</span>
                      <sup className="font-sans text-sm font-semibold not-italic tracking-normal -top-[0.65em]">
                        ®
                      </sup>{' '}
                      in sync.
                    </>
                  ) : (
                    <>
                      Launch your <span className="serif">board</span>
                      <sup className="font-sans text-sm font-semibold not-italic tracking-normal -top-[0.65em]">
                        ®
                      </sup>
                    </>
                  )}
                </h1>
                <p
                  className="mt-3 text-sm leading-relaxed"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {view === 'signin'
                    ? 'Sign in to vote, post ideas, and follow the public roadmap.'
                    : isBoardAuth
                    ? 'Create a member account to post and vote on this board.'
                    : 'A clean feedback workspace for teams and their users.'}
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
                className="glass-pill rounded-3xl p-6 sm:p-7"
              >
                {/* Floating Pill Tab Switcher */}
                <div
                  className="relative mb-6 grid grid-cols-2 rounded-full border p-1"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  {[
                    { id: 'signin', label: 'Log In' },
                    { id: 'signup', label: 'Sign Up' },
                  ].map((tab) => {
                    const active = view === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => switchView(tab.id)}
                        className="relative z-10 py-2 text-xs font-medium transition-colors cursor-pointer"
                        style={{
                          color: active ? '#ffffff' : 'var(--text-muted)',
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="auth-tab-pill"
                            transition={{
                              type: 'spring',
                              stiffness: 460,
                              damping: 34,
                            }}
                            className="absolute inset-0 -z-10 rounded-full bg-[#2563eb]"
                          />
                        )}
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {isBoardAuth && (
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className="font-mono-tech"
                        style={{ color: 'var(--heat-500)' }}
                      >
                        Board: /b/{route.slug}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate(`/b/${route.slug}`)}
                        className="underline cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Back to board
                      </button>
                    </div>
                  )}

                  <AnimatePresence>
                    {error && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div
                          className="flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs"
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
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence initial={false}>
                    {view === 'signup' && !isBoardAuth && (
                      <motion.div
                        key="company-fields"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                        className="space-y-4 overflow-hidden"
                      >
                        <div>
                          <label
                            htmlFor="companyName"
                            className="mb-1.5 block text-xs font-medium"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            Company Name
                          </label>
                          <input
                            id="companyName"
                            type="text"
                            required
                            value={companyName}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCompanyName(val);
                              setSlugInput(
                                val
                                  .trim()
                                  .toLowerCase()
                                  .replace(/[^a-z0-9]+/g, '-')
                                  .replace(/^-+|-+$/g, '')
                              );
                            }}
                            placeholder="Acme Corp"
                            className="h-10 w-full rounded-xl border px-3.5 text-sm outline-none transition-all focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-input)',
                              color: 'var(--text-primary)',
                            }}
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="slug"
                            className="mb-1.5 block text-xs font-medium"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            Board URL Slug
                          </label>
                          <div className="flex items-center">
                            <span
                              className="font-mono-tech flex h-10 items-center rounded-l-xl border border-r-0 px-3 text-xs"
                              style={{
                                backgroundColor: 'var(--bg-pill)',
                                borderColor: 'var(--border-input)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              /b/
                            </span>
                            <input
                              id="slug"
                              type="text"
                              required
                              value={slugInput}
                              onChange={(e) => setSlugInput(e.target.value)}
                              placeholder="acme"
                              className="h-10 w-full rounded-r-xl border px-3 text-sm outline-none transition-all focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20"
                              style={{
                                backgroundColor: 'var(--bg-input)',
                                borderColor: 'var(--border-input)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {view === 'signup' && (
                      <motion.div
                        key="name-field"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                        className="overflow-hidden"
                      >
                        <label
                          htmlFor="name"
                          className="mb-1.5 block text-xs font-medium"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          Your Name
                        </label>
                        <input
                          id="name"
                          type="text"
                          required
                          autoComplete="name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Nahid"
                          className="h-10 w-full rounded-xl border px-3.5 text-sm outline-none transition-all focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-input)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div>
                    <label
                      htmlFor="email"
                      className="mb-1.5 block text-xs font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="h-10 w-full rounded-xl border px-3.5 text-sm outline-none transition-all focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-input)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="password"
                      className="mb-1.5 block text-xs font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete={
                          view === 'signup' ? 'new-password' : 'current-password'
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-10 w-full rounded-xl border pr-10 pl-3.5 text-sm outline-none transition-all focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-input)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center transition-colors cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <motion.button
                    type="submit"
                    disabled={submitting}
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.985 }}
                    className="mt-2 flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold shadow-sm transition-shadow hover:shadow-md disabled:opacity-60 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--cta-bg)',
                      color: 'var(--cta-text)',
                    }}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {submitting ? (
                        <motion.span
                          key="loading"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                        >
                          <Loader2 className="h-4 w-4 animate-spin" />
                        </motion.span>
                      ) : (
                        <motion.span
                          key={view}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16 }}
                        >
                          {view === 'signin' ? 'Log In' : 'Create Account'}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </form>
              </motion.div>
            </main>

            <footer className="text-center">
              <button
                type="button"
                onClick={() => navigate('/b/acme')}
                className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span className="h-2 w-2 rounded-full bg-[#17c964]" />
                Explore live demo board /b/acme
              </button>
            </footer>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}

export default App;
