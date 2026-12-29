import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { BoardView } from './components/BoardView';
import { RoadmapView } from './components/RoadmapView';
import { LogoBox } from './components/LogoBox';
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
  return 'dark';
}

function Crosshair({ className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 ${className}`}
    >
      <span
        className="absolute top-1/2 left-0 h-[1.5px] w-full -translate-y-1/2"
        style={{ backgroundColor: 'var(--line-cross)' }}
      />
      <span
        className="absolute top-0 left-1/2 h-full w-[1.5px] -translate-x-1/2"
        style={{ backgroundColor: 'var(--line-cross)' }}
      />
    </span>
  );
}

function GridBand({
  children,
  className = '',
  withBottomLine = true,
  wide = false,
  extraWide = false,
}) {
  const colWidth = extraWide
    ? 'minmax(0,860px)'
    : wide
      ? 'minmax(0,680px)'
      : 'minmax(0,430px)';
  return (
    <div
      className={`relative grid w-full ${withBottomLine ? 'border-b-[1.5px]' : ''
        } ${className}`}
      style={{
        borderColor: 'var(--line-grid)',
        gridTemplateColumns: `1fr ${colWidth} 1fr`,
      }}
    >
      <div className="border-r-[1.5px]" style={{ borderColor: 'var(--line-grid)' }} />
      <div className="relative">
        {withBottomLine && (
          <>
            <Crosshair className="bottom-0 left-0 translate-y-1/2" />
            <Crosshair className="right-0 bottom-0 translate-x-1/2 translate-y-1/2" />
          </>
        )}
        {children}
      </div>
      <div className="border-l-[1.5px]" style={{ borderColor: 'var(--line-grid)' }} />
    </div>
  );
}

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
  const isRoadmap = showBoard && route.tab === 'roadmap';
  const isBoardAuth = route.kind === 'board' && Boolean(route.authMode);
  const isWide = showBoard || showTeam;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="relative flex min-h-screen flex-col"
        style={{ backgroundColor: 'var(--bg-canvas)' }}
      >
        {/* Floating Theme Toggle (no top bar) */}
        <div className="fixed top-4 right-4 z-30">
          <ThemeToggle
            theme={theme}
            onToggle={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          />
        </div>

        {/* Band 1: Top Spacer */}
        <GridBand wide={isWide} extraWide={isRoadmap} className="h-14 sm:h-16" />

        {/* Band 2: Brand Logo with Pixel Animation */}
        <GridBand wide={isWide} extraWide={isRoadmap}>
          <LogoBox theme={theme} />
        </GridBand>

        {checkingSession ? (
          <GridBand wide={isWide} extraWide={isRoadmap} withBottomLine={false} className="flex-1">
            <div className="flex items-center justify-center py-24">
              <Loader2 className="h-6 w-6 animate-spin text-[#fa5d19]" />
            </div>
          </GridBand>
        ) : showTeam ? (
          <>
            <GridBand wide>
              <TeamView
                slug={route.slug}
                user={user}
                workspace={workspace}
                onBack={() => navigate(`/b/${route.slug}`)}
                onRequireAuth={() => navigate(`/b/${route.slug}?view=signin`)}
              />
            </GridBand>
            <GridBand wide withBottomLine={false} className="flex-1" />
          </>
        ) : showBoard ? (
          <>
            <GridBand wide extraWide={isRoadmap}>
              {route.tab === 'roadmap' ? (
                <RoadmapView
                  slug={route.slug}
                  user={user}
                  workspace={workspace}
                  onNavigate={navigate}
                  onRequireAuth={() => navigate(`/b/${route.slug}?view=signin`)}
                  onSignOut={handleSignOut}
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
                />
              )}
            </GridBand>
            <GridBand wide extraWide={isRoadmap} withBottomLine={false} className="flex-1" />
          </>
        ) : (
          <>
            {/* Band 3: Split Log In / Sign Up Tabs */}
            <GridBand>
              <div className="grid grid-cols-2">
                {[
                  { id: 'signin', label: 'Log In' },
                  { id: 'signup', label: 'Sign Up' },
                ].map((tab, index) => {
                  const active = view === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => switchView(tab.id)}
                      className={`relative flex items-center justify-center py-4 text-xs font-medium transition-colors cursor-pointer ${index === 0 ? 'border-r-[1.5px]' : ''
                        }`}
                      style={{
                        borderColor: 'var(--line-grid)',
                        color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      <span className="relative z-10 px-5 py-2">
                        {active && (
                          <motion.span
                            layoutId="auth-tab-pill"
                            transition={{
                              type: 'spring',
                              stiffness: 460,
                              damping: 34,
                            }}
                            className="absolute inset-0 -z-10 rounded-full"
                            style={{ backgroundColor: 'var(--bg-pill)' }}
                          />
                        )}
                        {tab.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </GridBand>

            {/* Band 4: Auth Form */}
            <GridBand>
              <motion.form
                onSubmit={handleSubmit}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.35 }}
                className="space-y-4 px-5 py-8 sm:px-6"
              >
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
                        className="flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs"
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
                          className="mb-2 block text-xs font-medium"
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
                          className="h-10 w-full rounded-lg border px-3.5 text-sm outline-none transition-all focus:border-[#fa5d19] focus:ring-2 focus:ring-[#fa5d19]/20"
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
                          className="mb-2 block text-xs font-medium"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          Board URL Slug
                        </label>
                        <div className="flex items-center">
                          <span
                            className="font-mono-tech flex h-10 items-center rounded-l-lg border border-r-0 px-3 text-xs"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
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
                            className="h-10 w-full rounded-r-lg border px-3 text-sm outline-none transition-all focus:border-[#fa5d19] focus:ring-2 focus:ring-[#fa5d19]/20"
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
                        className="mb-2 block text-xs font-medium"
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
                        className="h-10 w-full rounded-lg border px-3.5 text-sm outline-none transition-all focus:border-[#fa5d19] focus:ring-2 focus:ring-[#fa5d19]/20"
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
                    className="mb-2 block text-xs font-medium"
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
                    className="h-10 w-full rounded-lg border px-3.5 text-sm outline-none transition-all focus:border-[#fa5d19] focus:ring-2 focus:ring-[#fa5d19]/20"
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
                    className="mb-2 block text-xs font-medium"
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
                      className="h-10 w-full rounded-lg border pr-10 pl-3.5 text-sm outline-none transition-all focus:border-[#fa5d19] focus:ring-2 focus:ring-[#fa5d19]/20"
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
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  className="mt-2 flex h-11 w-full items-center justify-center rounded-full bg-[#fa5d19] text-sm font-medium text-white transition-colors hover:bg-[#e04d0d] disabled:opacity-60 cursor-pointer"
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
              </motion.form>
            </GridBand>

            {/* Band 5: Footer Note */}
            <GridBand withBottomLine={false} className="flex-1">
              <div
                className="px-5 py-7 text-center text-[11px] leading-relaxed"
                style={{ color: 'var(--text-muted)' }}
              >
                <p>
                  Have a demo board?{' '}
                  <button
                    type="button"
                    onClick={() => navigate('/b/acme')}
                    className="underline underline-offset-2 transition-colors hover:opacity-80 cursor-pointer"
                  >
                    Open /b/acme
                  </button>
                </p>
              </div>
            </GridBand>
          </>
        )}
      </div>
    </MotionConfig>
  );
}

export default App;
