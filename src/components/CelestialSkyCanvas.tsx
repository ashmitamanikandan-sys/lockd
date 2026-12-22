import React, { useEffect, useRef } from 'react';

export type CelestialMode = 'startup' | 'ambient' | 'lockdown' | 'break';

interface CelestialSkyCanvasProps {
  mode: CelestialMode;
  reduceMotion?: boolean;
}

interface Star {
  nx: number; // normalized 0..1
  ny: number;
  layer: 0 | 1 | 2; // 0 far warm pinpoints, 1 mid, 2 bright diffraction hero
  radius: number;
  baseAlpha: number;
  spikeLen: number;
  tint: 'platinum' | 'champagne' | 'gold' | 'teal';
  phase: number;
  speed: number;
}

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateStars(): Star[] {
  const rand = mulberry32(84729);
  const stars: Star[] = [];

  // 1. Far deep-field pinpoints (warm gold + faint ivory dust)
  for (let i = 0; i < 220; i++) {
    stars.push({
      nx: rand(),
      ny: rand(),
      layer: 0,
      radius: 0.45 + rand() * 0.85,
      baseAlpha: 0.2 + rand() * 0.45,
      spikeLen: 0,
      tint: rand() > 0.35 ? 'gold' : 'champagne',
      phase: rand() * Math.PI * 2,
      speed: 0.25 + rand() * 0.4,
    });
  }

  // 2. Mid-field crisp photographic stars with delicate micro cross-flares
  for (let i = 0; i < 72; i++) {
    const r = 1.0 + rand() * 1.1;
    stars.push({
      nx: rand(),
      ny: rand(),
      layer: 1,
      radius: r,
      baseAlpha: 0.48 + rand() * 0.38,
      spikeLen: 6 + rand() * 12,
      tint: rand() > 0.55 ? 'platinum' : rand() > 0.3 ? 'champagne' : 'teal',
      phase: rand() * Math.PI * 2,
      speed: 0.3 + rand() * 0.45,
    });
  }

  // 3. Hero optical stars with authentic diagonal X diffraction spikes (matching reference framing)
  const heroAnchors: [number, number, number][] = [
    [0.68, 0.1, 1.45], // radiant primary upper-right star
    [0.56, 0.34, 1.15],
    [0.14, 0.82, 1.25],
    [0.39, 0.27, 0.92],
    [0.31, 0.21, 0.82],
    [0.88, 0.14, 0.88],
    [0.81, 0.54, 0.96],
    [0.84, 0.6, 0.78],
    [0.48, 0.57, 0.9],
    [0.35, 0.63, 0.85],
    [0.37, 0.67, 0.78],
    [0.24, 0.44, 0.76],
    [0.09, 0.31, 0.82],
    [0.92, 0.72, 0.9],
    [0.29, 0.88, 0.8],
    [0.61, 0.81, 0.74],
    [0.74, 0.39, 0.75],
    [0.19, 0.13, 0.72],
  ];

  heroAnchors.forEach(([nx, ny, mag], idx) => {
    stars.push({
      nx: nx + (rand() - 0.5) * 0.03,
      ny: ny + (rand() - 0.5) * 0.03,
      layer: 2,
      radius: 1.9 * mag,
      baseAlpha: 0.82 + Math.min(0.18, mag * 0.1),
      spikeLen: 34 * mag,
      tint: idx % 3 === 0 ? 'platinum' : idx % 3 === 1 ? 'champagne' : 'teal',
      phase: rand() * Math.PI * 2,
      speed: 0.2 + rand() * 0.25,
    });
  });

  return stars;
}

const ANGLE_A = (41 * Math.PI) / 180; // ~41 deg matching JWST/HST optical spider angle in reference
const ANGLE_B = ANGLE_A + Math.PI / 2;

export const CelestialSkyCanvas: React.FC<CelestialSkyCanvasProps> = ({
  mode,
  reduceMotion = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const starsRef = useRef<Star[] | null>(null);
  const modeRef = useRef<CelestialMode>(mode);
  const pointerRef = useRef({ targetX: 0.5, targetY: 0.5, curX: 0.5, curY: 0.5 });
  const brightnessRef = useRef<number>(mode === 'startup' ? 0.05 : 1);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    if (!starsRef.current) {
      starsRef.current = generateStars();
    }

    const onPointerMove = (e: PointerEvent) => {
      if (reduceMotion) return;
      pointerRef.current.targetX = e.clientX / Math.max(1, window.innerWidth);
      pointerRef.current.targetY = e.clientY / Math.max(1, window.innerHeight);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [reduceMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let rafId = 0;
    let lastDraw = 0;
    const startTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    const drawSpike = (
      x: number,
      y: number,
      angle: number,
      len: number,
      width: number,
      alpha: number,
      warmHex: string
    ) => {
      const dx = Math.cos(angle) * len;
      const dy = Math.sin(angle) * len;
      const grad = ctx.createLinearGradient(x - dx, y - dy, x + dx, y + dy);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.28, `rgba(${warmHex}, ${alpha * 0.24})`);
      grad.addColorStop(0.47, `rgba(247, 247, 250, ${alpha * 0.85})`);
      grad.addColorStop(0.5, `rgba(255, 255, 255, ${alpha})`);
      grad.addColorStop(0.53, `rgba(247, 247, 250, ${alpha * 0.85})`);
      grad.addColorStop(0.72, `rgba(${warmHex}, ${alpha * 0.24})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x - dx, y - dy);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
    };

    const render = (now: number) => {
      if (!reduceMotion && now - lastDraw < 28) {
        rafId = requestAnimationFrame(render);
        return;
      }
      lastDraw = now;

      const stars = starsRef.current || [];
      const w = canvas.width;
      const h = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const t = reduceMotion ? 1.5 : (now - startTime) * 0.001;

      const curMode = modeRef.current;
      const targetBright =
        curMode === 'startup'
          ? Math.min(1, (now - startTime) / 1800)
          : curMode === 'lockdown'
          ? 0.27
          : curMode === 'break'
          ? 1.24
          : 1.0;

      brightnessRef.current += (targetBright - brightnessRef.current) * 0.045;
      const globalBright = brightnessRef.current;

      // Damped pointer parallax
      const p = pointerRef.current;
      p.curX += (p.targetX - p.curX) * 0.06;
      p.curY += (p.targetY - p.curY) * 0.06;
      const offX = (p.curX - 0.5) * dpr;
      const offY = (p.curY - 0.5) * dpr;

      // 1. Near-pure obsidian black void
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#020204';
      ctx.fillRect(0, 0, w, h);

      // Extremely faint optical vignette depth (no purple nebulas!)
      const bgGrad = ctx.createRadialGradient(
        w * 0.42,
        h * 0.45,
        0,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      bgGrad.addColorStop(0, `rgba(18, 22, 25, ${0.14 * Math.min(1, globalBright)})`);
      bgGrad.addColorStop(0.55, `rgba(12, 11, 9, ${0.08 * Math.min(1, globalBright)})`);
      bgGrad.addColorStop(1, 'rgba(2, 2, 4, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Render stars with screen/lighter optical blending
      ctx.globalCompositeOperation = 'lighter';

      const cursorPxX = p.curX * w;
      const cursorPxY = p.curY * h;
      const cursorRadius = 210 * dpr;

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const parallaxFactor = s.layer === 0 ? -5 : s.layer === 1 ? -14 : -26;
        const driftX = reduceMotion ? 0 : Math.sin(t * 0.06 + s.phase) * (s.layer + 1) * 0.9 * dpr;
        const driftY = reduceMotion ? 0 : Math.cos(t * 0.05 + s.phase) * (s.layer + 1) * 0.6 * dpr;

        const x = s.nx * w + offX * parallaxFactor + driftX;
        const y = s.ny * h + offY * parallaxFactor + driftY;

        // Organic slow breathing brightness
        const pulse = reduceMotion
          ? 1
          : 0.86 + 0.14 * Math.sin(t * s.speed + s.phase);

        // Subtle cursor optical proximity illumination
        let cursorBoost = 1;
        if (!reduceMotion && curMode !== 'lockdown') {
          const dx = x - cursorPxX;
          const dy = y - cursorPxY;
          const distSq = dx * dx + dy * dy;
          if (distSq < cursorRadius * cursorRadius) {
            const proximity = 1 - Math.sqrt(distSq) / cursorRadius;
            cursorBoost = 1 + proximity * 0.35;
          }
        }

        const alpha = Math.min(1, s.baseAlpha * pulse * globalBright * cursorBoost);
        if (alpha <= 0.015) continue;

        const r = s.radius * dpr;

        if (s.layer === 0) {
          // Crisp warm-gold / champagne deep field pinpoint
          ctx.fillStyle =
            s.tint === 'gold'
              ? `rgba(205, 162, 102, ${alpha})`
              : `rgba(232, 220, 200, ${alpha})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        // Optical halo for Layer 1 & Layer 2
        const haloR = r * (s.layer === 2 ? 7.2 : 4.2);
        const halo = ctx.createRadialGradient(x, y, 0, x, y, haloR);
        if (s.tint === 'teal') {
          halo.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
          halo.addColorStop(0.2, `rgba(232, 238, 238, ${alpha * 0.55})`);
          halo.addColorStop(0.5, `rgba(134, 168, 170, ${alpha * 0.18})`);
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else {
          halo.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
          halo.addColorStop(0.22, `rgba(242, 229, 206, ${alpha * 0.56})`);
          halo.addColorStop(0.55, `rgba(196, 154, 98, ${alpha * 0.16})`);
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        }
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, y, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Diagonal X-shaped diffraction flares (signature photographic characteristic)
        if (s.spikeLen > 0) {
          const sl = s.spikeLen * dpr * (0.94 + 0.06 * pulse);
          const spikeWidth = s.layer === 2 ? 1.25 * dpr : 0.7 * dpr;
          const warmRgb = s.tint === 'teal' ? '168, 198, 198' : '223, 201, 166';
          drawSpike(x, y, ANGLE_A, sl, spikeWidth, alpha * 0.85, warmRgb);
          drawSpike(x, y, ANGLE_B, sl, spikeWidth, alpha * 0.85, warmRgb);
        }

        // Pure luminous core
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha * 1.1)})`;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduceMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [reduceMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
};
