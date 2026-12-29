import { LogOut, Plus, Users } from 'lucide-react';
import { motion } from 'motion/react';

const NAV_TABS = [
  { id: 'board', label: 'Board', path: (slug) => `/b/${slug}` },
  { id: 'roadmap', label: 'Roadmap', path: (slug) => `/b/${slug}/roadmap` },
];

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
}) {
  const currentSlug = board?.slug || slug;

  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className="font-mono-tech text-[11px] uppercase tracking-wider"
            style={{ color: 'var(--heat-500)' }}
          >
            /b/{currentSlug}
          </p>
          <h1
            className="truncate text-lg font-semibold tracking-tight sm:text-xl"
            style={{ color: 'var(--text-primary)' }}
          >
            {board?.name ? `${board.name} Feedback Board` : 'Feedback Board'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isBoardMember ? (
            <>
              {isOwner && onOpenTeam && (
                <button
                  type="button"
                  onClick={onOpenTeam}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium cursor-pointer"
                  style={{
                    borderColor: 'var(--border-input)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Users className="h-3.5 w-3.5" />
                  Team
                </button>
              )}
              {onNewIdea && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={onNewIdea}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#fa5d19] px-3.5 text-xs font-medium text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Idea
                </motion.button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                className="inline-flex h-9 max-w-[160px] items-center gap-1.5 rounded-full border px-3 text-xs cursor-pointer"
                style={{
                  borderColor: 'var(--border-input)',
                  color: 'var(--text-secondary)',
                }}
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{user.name}</span>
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

      {/* Navigation tabs: Board / Roadmap */}
      <nav
        aria-label="Board sections"
        className="mt-4 flex items-center gap-1 border-b pb-3"
        style={{ borderColor: 'var(--line-grid)' }}
      >
        {NAV_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.path(currentSlug))}
              className="relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
              style={{
                color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                backgroundColor: isActive ? 'var(--bg-pill)' : 'transparent',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
