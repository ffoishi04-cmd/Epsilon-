import { AnimatePresence, motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === 'dark';

  return (
    <motion.button
      type="button"
      onClick={onToggle}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.92 }}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="glass-pill inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors cursor-pointer"
      style={{ color: 'var(--text-primary)' }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="sun"
            initial={{ rotate: -45, opacity: 0, scale: 0.75 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            exit={{ rotate: 45, opacity: 0, scale: 0.75 }}
            transition={{ duration: 0.18 }}
          >
            <Sun className="h-4 w-4 text-[#60a5fa]" />
          </motion.span>
        ) : (
          <motion.span
            key="moon"
            initial={{ rotate: 45, opacity: 0, scale: 0.75 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            exit={{ rotate: -45, opacity: 0, scale: 0.75 }}
            transition={{ duration: 0.18 }}
          >
            <Moon className="h-4 w-4 text-[#2563eb]" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
