import { useEffect, useState } from 'react';
import { motion } from 'motion/react';

const FLAME_FRAMES = [
  [
    '    (   )    ',
    '   ( ( ) )   ',
    '  (  ) (  )  ',
    '  |=======|  ',
    '   \\_____/   ',
  ],
  [
    '   )   (     ',
    '  ( ) ( )    ',
    '  (  (  ) )  ',
    '  |=======|  ',
    '   \\_____/   ',
  ],
  [
    '     (   )   ',
    '   (  ) ( )  ',
    '  ( (   ) )  ',
    '  |=======|  ',
    '   \\_____/   ',
  ],
  [
    '    ) ( )    ',
    '  (  (   )   ',
    '  (  )  ( )  ',
    '  |=======|  ',
    '   \\_____/   ',
  ],
];

export function AsciiFlame() {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = setInterval(() => {
      setFrame((prev) => (prev + 1) % FLAME_FRAMES.length);
    }, 220);

    return () => clearInterval(timer);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="inline-flex items-center justify-center rounded-xl border px-3.5 py-2.5 select-none"
      style={{
        backgroundColor: 'var(--heat-soft)',
        borderColor: 'var(--heat-border)',
      }}
      aria-hidden="true"
    >
      <pre
        className="font-mono-tech m-0 text-[11px] leading-[1.15] font-semibold tracking-tight"
        style={{ color: 'var(--heat-500)' }}
      >
        {FLAME_FRAMES[frame].join('\n')}
      </pre>
    </motion.div>
  );
}

