import React, { useEffect, useRef } from 'react';
import { SNOW_TRAIL_CATALOG, TRUCK_PALETTE, TruckColor } from '../types/game';

interface SnowTrailPreviewProps {
  snowTrail: string;
  truckColor: TruckColor;
  snowflakes: number;
  isDark: boolean;
}

interface PreviewParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  hue: number;
  color: string;
}

export const SnowTrailPreview: React.FC<SnowTrailPreviewProps> = ({
  snowTrail,
  truckColor,
  snowflakes,
  isDark,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trailDef =
    SNOW_TRAIL_CATALOG.find((t) => t.id === snowTrail) || SNOW_TRAIL_CATALOG[0];
  const truckPal = TRUCK_PALETTE[truckColor] || TRUCK_PALETTE.coral;

  // Higher snowflake balance subtly enriches particle density & shimmer speed
  const densityTier = Math.min(4, 1 + Math.floor(Math.max(0, snowflakes) / 800));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    const particles: PreviewParticle[] = [];

    const trailColors: Record<string, string[]> = {
      classic_white: ['#ffffff', '#e0f2fe', '#bae6fd'],
      sparkle_gold: ['#fde047', '#fbbf24', '#fffbeb'],
      rainbow_aurora: ['#f472b6', '#38bdf8', '#4ade80', '#a78bfa'],
      frost_cyan: ['#22d3ee', '#38bdf8', '#e0f2fe'],
      candy_trail: ['#fb7185', '#ffffff', '#fda4af'],
    };
    const palette = trailColors[snowTrail] || trailColors.classic_white;

    const spawn = (originX: number, originY: number, burst = false) => {
      const col = palette[Math.floor(Math.random() * palette.length)];
      particles.push({
        x: originX + (Math.random() - 0.5) * 6,
        y: originY + (Math.random() - 0.5) * (burst ? 14 : 9),
        vx: -(1.2 + Math.random() * (burst ? 2.4 : 1.5)),
        vy: (Math.random() - 0.5) * (burst ? 1.4 : 0.6),
        size: (burst ? 3.5 : 2.2) + Math.random() * (1.8 + densityTier * 0.45),
        alpha: 0.95,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.55,
        hue: Math.random() * 360,
        color: col,
      });
    };

    const handleClick = () => {
      for (let i = 0; i < 10; i++) {
        spawn(canvas.width * 0.68, canvas.height * 0.54, true);
      }
    };
    canvas.addEventListener('click', handleClick);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const w = canvas.width;
      const h = canvas.height;

      // Backdrop lane gradient
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      if (isDark) {
        bgGrad.addColorStop(0, '#0f172a');
        bgGrad.addColorStop(1, '#1e293b');
      } else {
        bgGrad.addColorStop(0, '#e0f2fe');
        bgGrad.addColorStop(1, '#f8fafc');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Lane stripe
      ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(51, 65, 85, 0.08)';
      ctx.fillRect(0, h * 0.58, w, h * 0.24);

      // Animated snowplow silhouette gliding gently up and down
      const truckX = w * 0.72;
      const truckY = h * 0.52 + Math.sin(now * 0.004) * 3;

      // Spawn trail particles behind truck
      const emitCount = densityTier >= 3 ? 2 : 1;
      for (let e = 0; e < emitCount; e++) {
        if (particles.length < 48 + densityTier * 12 && Math.random() < 0.72) {
          spawn(truckX - 18, truckY + 4, false);
        }
      }

      // Update & draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife || p.x < -10) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * (dt * 60);
        p.y += p.vy * (dt * 60);
        const fade = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, fade * p.alpha);
        ctx.fillStyle =
          snowTrail === 'rainbow_aurora'
            ? `hsl(${(p.hue + now * 0.12) % 360}, 90%, 66%)`
            : p.color;
        ctx.beginPath();
        if (snowTrail === 'sparkle_gold') {
          const r = p.size * fade;
          ctx.moveTo(p.x, p.y - r);
          ctx.lineTo(p.x + r * 0.75, p.y);
          ctx.lineTo(p.x, p.y + r);
          ctx.lineTo(p.x - r * 0.75, p.y);
          ctx.closePath();
        } else {
          ctx.arc(p.x, p.y, Math.max(1, p.size * fade), 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }

      // Draw miniature stylized snowplow body in progress.truckColor
      ctx.save();
      ctx.translate(truckX, truckY);
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 18, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Chassis & cab
      ctx.fillStyle = truckPal.body;
      ctx.strokeStyle = isDark ? '#e2e8f0' : '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-16, -6, 28, 13, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = truckPal.accent;
      ctx.beginPath();
      ctx.roundRect(-8, -14, 15, 9, 3);
      ctx.fill();
      ctx.stroke();
      // Front V-blade
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(12, -3, 6, 12, 2);
      ctx.fill();
      ctx.stroke();
      // Wheels
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-9, 8, 4, 0, Math.PI * 2);
      ctx.arc(6, 8, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('click', handleClick);
    };
  }, [snowTrail, truckPal.body, truckPal.accent, isDark, densityTier]);

  return (
    <div
      className={`p-2 rounded-xl border space-y-1.5 ${
        isDark ? 'bg-slate-900/60 border-slate-700' : 'bg-sky-50/75 border-sky-200'
      }`}
    >
      <div className="flex items-center justify-between text-[10px] font-bold">
        <span className="flex items-center gap-1 truncate">
          <span>{trailDef.badge}</span>
          <span>Live Trail Preview · {trailDef.label}</span>
        </span>
        <span className="font-mono-nums opacity-70 shrink-0">
          Tier {densityTier} ({snowflakes.toLocaleString()} ❄️)
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={320}
        height={72}
        title="Click to test burst particles"
        className="w-full h-[72px] rounded-lg border border-black/10 cursor-pointer block"
      />
    </div>
  );
};
