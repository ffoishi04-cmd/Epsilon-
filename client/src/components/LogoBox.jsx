import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';

export function EpsilonMark({ size = 28 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="14"
        cy="14"
        r="12.5"
        fill="var(--bg-nav-pill)"
      />
      <path
        d="M17.8 9.2H12.4C10.5 9.2 9.3 10.35 9.3 11.85C9.3 13.05 10.15 13.8 11.35 14C10.15 14.2 9.3 14.95 9.3 16.15C9.3 17.65 10.5 18.8 12.4 18.8H17.8"
        stroke="var(--text-nav-pill)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.6 14H16.2"
        stroke="#2563eb"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LogoBox({ theme }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pixelSize = 5;
    const gap = 4;
    const step = pixelSize + gap;

    let animationId = 0;
    let pixels = [];

    function setup() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cols = Math.ceil(rect.width / step);
      const rows = Math.ceil(rect.height / step);
      pixels = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          pixels.push({
            x: c * step + 2,
            y: r * step + 2,
            phase: Math.random() * Math.PI * 2,
            speed: 0.015 + Math.random() * 0.028,
            isAccent: Math.random() < 0.12,
          });
        }
      }
    }

    function draw(time) {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const isDark = theme === 'dark';

      for (let i = 0; i < pixels.length; i++) {
        const p = pixels[i];
        const wave = prefersReduced
          ? 0.45
          : 0.5 + 0.5 * Math.sin(p.phase + time * p.speed * 0.06);

        const dx = (p.x - w / 2) / (w * 0.5);
        const dy = (p.y - h / 2) / (h * 0.55);
        const dist = Math.sqrt(dx * dx + dy * dy);
        const edgeFade = Math.max(0.14, 1 - Math.max(0, dist - 0.5) * 1.15);

        if (p.isAccent) {
          const alpha = (0.05 + wave * 0.22) * edgeFade;
          ctx.fillStyle = `rgba(250, 93, 25, ${alpha.toFixed(3)})`;
        } else {
          const alpha = (0.02 + wave * (isDark ? 0.075 : 0.055)) * edgeFade;
          ctx.fillStyle = isDark
            ? `rgba(255, 255, 255, ${alpha.toFixed(3)})`
            : `rgba(17, 17, 19, ${alpha.toFixed(3)})`;
        }

        ctx.fillRect(p.x, p.y, pixelSize, pixelSize);
      }

      if (!prefersReduced) {
        animationId = requestAnimationFrame(draw);
      }
    }

    setup();
    animationId = requestAnimationFrame(draw);

    const observer = new ResizeObserver(() => {
      setup();
      if (prefersReduced) draw(0);
    });
    observer.observe(canvas);

    return () => {
      cancelAnimationFrame(animationId);
      observer.disconnect();
    };
  }, [theme]);

  return (
    <div className="relative flex items-center justify-center overflow-hidden py-8 sm:py-10">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(240px 68px at 50% 50%, var(--bg-canvas) 35%, transparent 100%)',
          opacity: 0.85,
        }}
      />
      <motion.div
        initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex items-center gap-3 select-none"
      >
        <EpsilonMark size={34} />
        <span
          className="font-display text-2xl tracking-tight sm:text-3xl"
          style={{ color: 'var(--text-primary)' }}
        >
          Epsilon
        </span>
      </motion.div>
    </div>
  );
}
