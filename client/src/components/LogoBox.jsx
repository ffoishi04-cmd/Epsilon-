import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';

function EpsilonMark() {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className="h-7 w-7"
      aria-hidden="true"
    >
      {/* Architectural Epsilon emblem */}
      <rect
        x="2"
        y="2"
        width="24"
        height="24"
        rx="6"
        fill="var(--heat-soft)"
        stroke="var(--heat-border)"
        strokeWidth="1.25"
      />
      <path
        d="M18.5 8.5H12.2C10.1 8.5 8.75 9.75 8.75 11.45C8.75 12.85 9.7 13.75 11.1 14C9.7 14.25 8.75 15.15 8.75 16.55C8.75 18.25 10.1 19.5 12.2 19.5H18.5"
        stroke="var(--heat-500)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 14H16.5"
        stroke="var(--heat-500)"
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
    const pixelSize = 6;
    const gap = 3;
    const step = pixelSize + gap;

    let animationId = 0;
    let pixels = [];
    let cols = 0;
    let rows = 0;

    function setup() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(rect.width / step);
      rows = Math.ceil(rect.height / step);
      pixels = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const isAccent = Math.random() < 0.14;
          pixels.push({
            x: c * step + 2,
            y: r * step + 2,
            phase: Math.random() * Math.PI * 2,
            speed: 0.015 + Math.random() * 0.03,
            isAccent,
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

        // Soft radial falloff from center so logo stays crisp & readable
        const dx = (p.x - w / 2) / (w * 0.5);
        const dy = (p.y - h / 2) / (h * 0.55);
        const dist = Math.sqrt(dx * dx + dy * dy);
        const edgeFade = Math.max(0.18, 1 - Math.max(0, dist - 0.55) * 1.1);

        if (p.isAccent) {
          const alpha = (0.06 + wave * 0.24) * edgeFade;
          ctx.fillStyle = `rgba(250, 93, 25, ${alpha.toFixed(3)})`;
        } else {
          const alpha = (0.02 + wave * (isDark ? 0.08 : 0.065)) * edgeFade;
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
    <div className="relative flex items-center justify-center overflow-hidden py-10 sm:py-12">
      {/* Pixel animation strictly inside the logo box */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Soft center vignette behind wordmark for contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(220px 64px at 50% 50%, var(--bg-canvas) 35%, transparent 100%)',
          opacity: 0.78,
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex items-center gap-2.5 select-none"
      >
        <EpsilonMark />
        <span
          className="text-2xl font-semibold tracking-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          Epsilon
        </span>
      </motion.div>
    </div>
  );
}

