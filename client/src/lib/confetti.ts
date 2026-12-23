/**
 * Lightweight confetti burst respecting prefers-reduced-motion.
 */
export function launchGentleConfetti(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '60';
  canvas.setAttribute('aria-hidden', 'true');

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const colors = ['#227A52', '#3FA374', '#F5A524', '#F8C46B', '#8BCBA9'];
  const pieces = Array.from({ length: 42 }, (_, i) => ({
    x: w * 0.5 + (Math.random() - 0.5) * 140,
    y: h * 0.35 + (Math.random() - 0.5) * 40,
    vx: (Math.random() - 0.5) * 7,
    vy: -4 - Math.random() * 6,
    size: 5 + Math.random() * 5,
    color: colors[i % colors.length],
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.25,
    life: 1,
  }));

  const start = performance.now();
  const maxMs = 1900;

  const frame = (now: number) => {
    const elapsed = now - start;
    ctx.clearRect(0, 0, w, h);
    let alive = false;

    for (const p of pieces) {
      p.vy += 0.16;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.life = Math.max(0, 1 - elapsed / maxMs);
      if (p.life > 0) alive = true;

      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      ctx.restore();
    }

    if (alive && elapsed < maxMs) {
      window.requestAnimationFrame(frame);
    } else {
      canvas.remove();
    }
  };

  window.requestAnimationFrame(frame);
}
