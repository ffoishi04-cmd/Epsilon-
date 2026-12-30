import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronUp, LogOut, Plus } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

export function BoardNav({
  board,
  slug,
  activeTab,
  user,
  isBoardMember,
  onNavigate,
  onRequireAuth,
  onSignOut,
  onNewIdea,
  isOwner = false,
  onOpenTeam,
  theme,
  onToggleTheme,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const currentSlug = board?.slug || slug;

  const navItems = [
    { id: 'board', label: 'Board', action: () => onNavigate(`/b/${currentSlug}`) },
    {
      id: 'roadmap',
      label: 'Roadmap',
      action: () => onNavigate(`/b/${currentSlug}/roadmap`),
    },
    ...(isOwner && onOpenTeam
      ? [{ id: 'team', label: 'Team', action: onOpenTeam }]
      : []),
  ];

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') setDrawerOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="mb-8">
      {/* Editorial Top Nav */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center justify-between gap-3"
      >
        {/* Left: Editorial Serif Logo */}
        <button
          type="button"
          onClick={() => onNavigate(`/b/${currentSlug}`)}
          className="serif text-[28px] leading-none tracking-[-0.06em] cursor-pointer sm:text-[32px]"
          style={{ color: 'var(--text-primary)' }}
        >
          Epsilon
          <sup className="font-sans text-[13px] font-semibold not-italic tracking-normal -top-[0.35em]">
            ®
          </sup>
        </button>

        {/* Center: Frosted Glass Nav Pill (Desktop) */}
        <nav
          aria-label="Board sections"
          className="glass-pill hidden h-11 items-center gap-1 rounded-full px-2.5 md:flex"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                className="relative rounded-full px-4 py-1.5 text-[13.5px] font-medium transition-colors cursor-pointer"
                style={{
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-full bg-[#2563eb]"
                  />
                )}
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Primary Pill + Theme Toggle + Menu Drawer Trigger */}
        <div className="flex items-center gap-2">
          {isBoardMember ? (
            <>
              {onNewIdea && (
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={onNewIdea}
                  className="hidden h-10 items-center gap-1.5 rounded-full px-4 text-[13.5px] font-semibold shadow-sm transition-shadow hover:shadow-md md:inline-flex cursor-pointer"
                  style={{
                    backgroundColor: 'var(--cta-bg)',
                    color: 'var(--cta-text)',
                  }}
                >
                  <Plus className="h-4 w-4" />
                  New Idea
                </motion.button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                className="glass-pill hidden h-10 max-w-[140px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium md:inline-flex cursor-pointer"
                style={{ color: 'var(--text-primary)' }}
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{user.name}</span>
              </button>
            </>
          ) : (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={onRequireAuth}
              className="hidden h-10 items-center rounded-full px-5 text-[13.5px] font-semibold shadow-sm md:inline-flex cursor-pointer"
              style={{
                backgroundColor: 'var(--cta-bg)',
                color: 'var(--cta-text)',
              }}
            >
              Log in to post
            </motion.button>
          )}

          {onToggleTheme && <ThemeToggle theme={theme} onToggle={onToggleTheme} />}

          {/* Reference-style Menu Pill with rotating chevron */}
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-expanded={drawerOpen}
            className="relative z-[201] inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13.5px] font-medium md:hidden cursor-pointer"
            style={{
              backgroundColor: 'var(--cta-bg)',
              color: 'var(--cta-text)',
            }}
          >
            <span>Menu</span>
            <ChevronUp
              className={`h-4 w-4 transition-transform duration-300 ${
                drawerOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </motion.header>

      {/* Full-screen Editorial Drawer (Mobile) */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.nav
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-3 px-6 md:hidden"
            style={{ backgroundColor: 'var(--bg-canvas)' }}
          >
            {navItems.map((item, idx) => (
              <motion.button
                key={item.id}
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                onClick={() => {
                  setDrawerOpen(false);
                  item.action();
                }}
                className="text-4xl font-medium tracking-[-0.04em] cursor-pointer"
                style={{
                  color:
                    activeTab === item.id
                      ? 'var(--accent-blue)'
                      : 'var(--text-primary)',
                }}
              >
                {item.label}
              </motion.button>
            ))}

            <div className="mt-6 flex flex-col items-center gap-3">
              {isBoardMember ? (
                <>
                  {onNewIdea && (
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onNewIdea();
                      }}
                      className="rounded-full bg-[#2563eb] px-7 py-3 text-sm font-semibold text-white cursor-pointer"
                    >
                      + New Idea
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onSignOut();
                    }}
                    className="text-sm font-medium cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Sign out ({user.name})
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onRequireAuth();
                  }}
                  className="rounded-full bg-[#2563eb] px-7 py-3 text-sm font-semibold text-white cursor-pointer"
                >
                  Log in to post
                </button>
              )}
            </div>

            <small
              className="absolute bottom-7 text-xs"
              style={{ color: 'var(--text-muted)' }}
            >
              © 2026 Epsilon. All rights reserved.
            </small>
          </motion.nav>
        )}
      </AnimatePresence>

      {/* Editorial Board Headline */}
      <div className="mt-9 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span
            className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg-pill)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-muted)',
            }}
          >
            <span className="h-2 w-2 rounded-full bg-[#17c964]" />
            /b/{currentSlug}
          </span>
          <h1
            className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-5xl"
            style={{ color: 'var(--text-primary)' }}
          >
            {board?.name || 'Feedback'}{' '}
            <span className="serif font-semibold">board</span>
            <sup className="font-sans text-sm font-semibold not-italic tracking-normal -top-[0.7em]">
              ®
            </sup>
          </h1>
        </div>
      </div>
    </div>
  );
}
