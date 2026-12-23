import React, { useEffect, useRef, useState } from 'react';
import {
  CloudSnow,
  Eye,
  EyeOff,
  Flame,
  Ghost,
  Home,
  Minus,
  Navigation,
  Pause,
  Plus,
  Settings,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import {
  DailyMission,
  LanguageCode,
  LiveHudState,
  LiveWeatherForecast,
  PlayerProgress,
  TutorialProgress,
  WeatherMode,
  WORLD_THEMES,
  WorldTheme,
} from '../types/game';
import { ThemeWorldBadge } from './AnimeMascotSprites';
import { DynamicWeatherConditionSvg } from './WeatherInfoWidget';

interface GameHUDProps {
  t: Translations;
  hud: LiveHudState;
  progress: PlayerProgress;
  tutorial: TutorialProgress;
  missions?: DailyMission[];
  isPlaying?: boolean;
  hudHidden?: boolean;
  liveWeather?: LiveWeatherForecast | null;
  onToggleHudHidden?: () => void;
  onPause: () => void;
  onOpenSettings?: () => void;
  onBoost: () => void;
  onBoostHoldChange?: (held: boolean) => void;
  onJoystickMove: (nx: number, ny: number) => void;
  onZoom: (delta: number) => void;
  onToggleDark: () => void;
  onToggleMusic: () => void;
  onChangeLang: (lang: LanguageCode) => void;
  onChangeWeather: (mode: WeatherMode) => void;
  onChangeWorldTheme?: (theme: WorldTheme) => void;
  onChangeIntensity: (val: number) => void;
  onToggleHeavyBlizzard: () => void;
  onToggleAutoSteer?: () => void;
  onDismissTutorial: () => void;
}

const CornerSnowRadar: React.FC<{ radar: LiveHudState['radarData'] }> = ({ radar }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !radar) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = 84;
    const dpr = 2;
    const r = size / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    // Subtle polar grid
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.fillStyle = '#08101f';
    ctx.fill();
    ctx.clip();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(r, r, r * 0.52, 0, Math.PI * 2);
    ctx.stroke();

    const scale = (r - 8) / Math.max(8, radar.halfExtent);
    const toPx = (wx: number, wz: number) => ({
      px: r + (wx - radar.truckX) * scale,
      py: r + (wz - radar.truckZ) * scale,
    });

    // Coins (tiny gold dots)
    ctx.fillStyle = '#fde047';
    for (const c of radar.coins) {
      const { px, py } = toPx(c.x, c.z);
      ctx.beginPath();
      ctx.arc(px, py, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Power-up crates (cyan dots)
    for (const cr of radar.crates) {
      const { px, py } = toPx(cr.x, cr.z);
      ctx.fillStyle = cr.kind === 'frozen' ? '#67e8f9' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cabins (amber unlit / emerald lit squares)
    for (const cab of radar.cabins) {
      const { px, py } = toPx(cab.x, cab.z);
      ctx.fillStyle = cab.lit ? '#34d399' : '#fbbf24';
      ctx.fillRect(px - 2.6, py - 2.6, 5.2, 5.2);
    }

    // Boss snowdrifts (bold rose/gold rings)
    for (const b of radar.bosses) {
      const { px, py } = toPx(b.x, b.z);
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(px, py, 4.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Player truck center chevron
    ctx.translate(r, r);
    ctx.rotate(-radar.truckYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.8, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-3.8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Rim border & nearest-objective arrow chevron
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.stroke();

    if (radar.nearestArrowAngleDeg !== null && radar.nearestArrowKind) {
      const rad = (radar.nearestArrowAngleDeg * Math.PI) / 180;
      const ax = r + Math.sin(rad) * (r - 4);
      const ay = r + Math.cos(rad) * (r - 4);
      ctx.fillStyle =
        radar.nearestArrowKind === 'boss'
          ? '#f43f5e'
          : radar.nearestArrowKind === 'cabin'
          ? '#fbbf24'
          : radar.nearestArrowKind === 'crate'
          ? '#22d3ee'
          : '#e0f2fe';
      ctx.beginPath();
      ctx.arc(ax, ay, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [radar]);

  if (!radar) return null;
  return (
    <canvas
      ref={canvasRef}
      width={168}
      height={168}
      aria-label="Radar"
      className="w-[62px] h-[62px] sm:w-[80px] sm:h-[80px] rounded-full shadow-[0_8px_20px_rgba(2,6,23,0.62)] pointer-events-none"
    />
  );
};

export const GameHUD: React.FC<GameHUDProps> = ({
  t,
  hud,
  progress,
  isPlaying = true,
  hudHidden = false,
  liveWeather,
  onToggleHudHidden,
  onPause,
  onOpenSettings,
  onBoost,
  onBoostHoldChange,
  onJoystickMove,
  onZoom,
  onToggleMusic,
  onChangeWeather,
  onChangeWorldTheme,
  onChangeIntensity,
  onToggleHeavyBlizzard,
  onToggleAutoSteer,
}) => {
  const isDark = progress.darkMode;
  const padRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const padRectRef = useRef<DOMRect | null>(null);
  const stickActiveRef = useRef(false);
  const [weatherOpen, setWeatherOpen] = useState(false);

  const [comboPulse, setComboPulse] = useState(false);
  const [shakeClass, setShakeClass] = useState('');
  const [feverJustEntered, setFeverJustEntered] = useState(false);
  const prevComboRef = useRef(hud.combo);
  const prevFeverRef = useRef(hud.feverActive);

  useEffect(() => {
    if (!prevFeverRef.current && hud.feverActive) {
      setFeverJustEntered(true);
      const tEntry = window.setTimeout(() => setFeverJustEntered(false), 750);
      prevFeverRef.current = hud.feverActive;
      return () => clearTimeout(tEntry);
    }
    prevFeverRef.current = hud.feverActive;
  }, [hud.feverActive]);

  useEffect(() => {
    const prev = prevComboRef.current;
    if (hud.combo > prev) {
      setComboPulse(true);
      const tPulse = window.setTimeout(() => setComboPulse(false), 360);
      let tShake: number | undefined;
      if ((prev < 20 && hud.combo >= 20) || (prev < 10 && hud.combo >= 10) || (prev < 5 && hud.combo >= 5)) {
        const cls = hud.combo >= 20 ? 'hud-shake-20' : hud.combo >= 10 ? 'hud-shake-10' : 'hud-shake-5';
        setShakeClass(cls);
        tShake = window.setTimeout(() => setShakeClass(''), 600);
      }
      prevComboRef.current = hud.combo;
      return () => {
        clearTimeout(tPulse);
        if (tShake) clearTimeout(tShake);
      };
    }
    prevComboRef.current = hud.combo;
  }, [hud.combo]);

  // Direct DOM transform update (zero React re-render overhead during thumb drag = ultra-low Android latency!)
  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = padRectRef.current ?? el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(12, rect.width / 2 - 12);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    }
    onJoystickMove(dx / maxR, dy / maxR);
  };

  const resetStick = () => {
    stickActiveRef.current = false;
    padRectRef.current = null;
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
    onJoystickMove(0, 0);
  };

  const cardSurface =
    'bg-[#08101f] rounded-2xl text-white border-2 border-slate-300/80 shadow-[0_8px_24px_rgba(2,6,23,0.58)]';

  const iconBtn =
    'bg-[#08101f] rounded-xl text-white border-2 border-slate-300/75 shadow-[0_4px_14px_rgba(2,6,23,0.48)] hover:bg-[#13223e] hover:border-sky-300 ui-btn-tactile active:scale-95 flex items-center justify-center cursor-pointer';

  const comboTierRing =
    hud.combo >= 20
      ? 'ring-2 ring-cyan-300 border-cyan-300'
      : hud.combo >= 10
      ? 'ring-2 ring-rose-400 border-rose-400'
      : hud.combo >= 5
      ? 'ring-2 ring-amber-300 border-amber-300'
      : '';

  const windNorm = Math.min(1, hud.windSpeedKmh / 80);

  const liveTempC =
    liveWeather?.temperatureC ??
    (hud.weather.phase === 'aurora'
      ? -11
      : hud.weather.phase === 'sunset'
      ? -6
      : hud.weather.phase === 'flurry'
      ? -8
      : hud.weather.phase === 'morning_fog'
      ? -2
      : -3);

  const hudOpacity = Math.max(0.7, Math.min(1.0, progress.hudOpacity ?? 1.0));
  const touchSize = progress.touchControlSize ?? 'md';
  const joystickSizeCls =
    progress.kidMode || touchSize === 'lg'
      ? 'w-24 h-24 sm:w-28 sm:h-28'
      : touchSize === 'sm'
      ? 'w-16 h-16 sm:w-20 sm:h-20'
      : 'w-20 h-20 sm:w-24 sm:h-24';
  const knobSizeCls =
    progress.kidMode || touchSize === 'lg'
      ? 'w-11 h-11 sm:w-12 sm:h-12'
      : touchSize === 'sm'
      ? 'w-7 h-7 sm:w-9 sm:h-9'
      : 'w-9 h-9 sm:w-11 sm:h-11';
  const boostSizeCls =
    progress.kidMode || touchSize === 'lg'
      ? 'w-20 h-20 sm:w-24 sm:h-24 text-sm'
      : touchSize === 'sm'
      ? 'w-14 h-14 sm:w-16 sm:h-16 text-[10px]'
      : 'w-16 h-16 sm:w-20 sm:h-20 text-[11px] sm:text-xs';

  const renderJoystick = (mobileOnly: boolean) => (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        padRectRef.current = e.currentTarget.getBoundingClientRect();
        stickActiveRef.current = true;
        updateStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (stickActiveRef.current) updateStick(e.clientX, e.clientY);
      }}
      onPointerUp={resetStick}
      onPointerCancel={resetStick}
      className={`${mobileOnly ? 'md:hidden ' : ''}pointer-events-auto relative ${joystickSizeCls} rounded-full border-[3px] flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shadow-2xl select-none ${
        isDark ? 'bg-[#08101f]/94 border-sky-200/80' : 'bg-white/96 border-slate-800/75'
      }`}
    >
      <div
        ref={knobRef}
        className={`${knobSizeCls} rounded-full border-2 shadow-md will-change-transform ${
          isDark ? 'bg-sky-400 border-white' : 'bg-[#ef4444] border-[#7f1d1d]'
        }`}
        style={{ transform: 'translate3d(0px, 0px, 0px)' }}
      />
    </div>
  );

  const renderBoostButton = () => (
    <button
      type="button"
      onClick={onBoost}
      onPointerDown={() => onBoostHoldChange?.(true)}
      onPointerUp={() => onBoostHoldChange?.(false)}
      onPointerLeave={() => onBoostHoldChange?.(false)}
      onPointerCancel={() => onBoostHoldChange?.(false)}
      disabled={hud.boostCharge < 0.08 && !hud.isBoosting}
      aria-label={t.boostReady}
      className={`pointer-events-auto relative ${boostSizeCls} rounded-full border-[3px] flex flex-col items-center justify-center gap-0.5 font-display font-bold ui-btn-tactile active:scale-95 cursor-pointer shadow-2xl touch-none select-none ${
        hud.isBoosting
          ? 'bg-amber-300 text-amber-950 border-amber-700 ring-4 ring-amber-200/90'
          : hud.boostCharge >= 0.99
          ? 'bg-gradient-to-b from-[#ff7b72] to-[#dc2626] text-white border-[#7f1d1d] ring-4 ring-rose-300/80 animate-pulse'
          : 'bg-[#08101f]/95 text-white border-slate-200/75'
      }`}
    >
      <Zap className={progress.kidMode || touchSize === 'lg' ? 'w-6 h-6' : 'w-5 h-5'} />
      <span className="font-mono-nums leading-none">
        {hud.boostCharge >= 0.99 ? 'GO' : `${Math.round(hud.boostCharge * 100)}%`}
      </span>
    </button>
  );

  if (hudHidden && isPlaying) {
    return (
      <>
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[4px] z-20 pointer-events-none bg-slate-950/45"
        >
          <div
            className="h-full bg-gradient-to-r from-emerald-400 via-sky-400 to-indigo-400 transition-all duration-150"
            style={{ width: `${Math.min(100, Math.max(0, hud.clearedPct))}%` }}
          />
        </div>

        <div className="fixed top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 z-10 pointer-events-none flex items-center gap-1.5">
          {onToggleHudHidden && (
            <button
              type="button"
              onClick={onToggleHudHidden}
              aria-label="Show HUD"
              title="Show HUD (H)"
              className={`pointer-events-auto w-10 h-10 ${iconBtn}`}
            >
              <Eye className="w-4 h-4 text-sky-300" />
            </button>
          )}
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={t.settings}
              title={t.settings}
              className={`pointer-events-auto w-10 h-10 ${iconBtn}`}
            >
              <Settings className="w-4 h-4 text-sky-300" />
            </button>
          )}
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause"
            title="Pause (Esc)"
            className={`pointer-events-auto w-10 h-10 ${iconBtn}`}
          >
            <Pause className="w-4 h-4 text-amber-300" />
          </button>
        </div>

        <div
          className={`md:hidden fixed inset-x-0 bottom-3 z-10 px-3 flex items-end justify-between pointer-events-none ${
            progress.leftHandedControls ? 'flex-row-reverse' : ''
          }`}
        >
          {renderJoystick(false)}
          {renderBoostButton()}
        </div>
      </>
    );
  }

  return (
    <>
      {hud.feverActive && isPlaying && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-[6] pointer-events-none border-[4px] border-amber-400/90 ${
            feverJustEntered ? 'fever-glow-entry' : 'fever-glow-border'
          }`}
        />
      )}

      {isPlaying && (
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[4px] z-20 pointer-events-none bg-slate-950/45"
        >
          <div
            className={`h-full transition-all duration-150 ${
              hud.activeCrateBuff?.kind === 'frozen'
                ? 'bg-gradient-to-r from-cyan-300 via-white to-sky-400'
                : hud.sledRunActive
                ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500'
                : hud.feverActive
                ? 'bg-gradient-to-r from-amber-400 via-rose-400 to-amber-300'
                : 'bg-gradient-to-r from-emerald-400 via-sky-400 to-indigo-400'
            }`}
            style={{ width: `${Math.min(100, Math.max(0, hud.clearedPct))}%` }}
          />
        </div>
      )}

      <div
        style={{ opacity: isPlaying ? hudOpacity : 1 }}
        className={`fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2 sm:p-3 ${
          isPlaying ? shakeClass : ''
        }`}
      >
        {/* Top Perimeter Corners ONLY — zero floating text over gameplay */}
        <div className="relative z-10 flex items-start justify-between gap-2 w-full pointer-events-none">
          <div className="flex flex-col gap-1 pointer-events-none max-w-[156px] sm:max-w-[230px]">
            <div className={`px-2.5 py-1.5 sm:px-3 sm:py-2 min-w-[120px] sm:min-w-[172px] ${cardSurface} ${comboTierRing}`}>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <ThemeWorldBadge theme={hud.worldTheme} size="sm" />
                <span className="font-mono-nums text-[10px] sm:text-[11px] font-bold text-sky-300 shrink-0">
                  L{progress.levelsCompleted + 1}
                </span>
                <div className="flex-1 h-2 sm:h-2.5 rounded-full overflow-hidden border border-slate-500/70 bg-slate-950">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#34d399] to-[#38bdf8] transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.round(hud.clearedPct))}%` }}
                  />
                </div>
                <span className="font-mono-nums text-[11px] sm:text-sm font-bold text-emerald-300 min-w-[28px] sm:min-w-[34px] text-right">
                  {Math.round(hud.clearedPct)}%
                </span>
              </div>

              <div className="mt-1 sm:mt-1.5 flex items-center justify-between gap-2 text-[11px] sm:text-xs font-bold">
                <span className="font-mono-nums text-sky-200 flex items-center gap-0.5 sm:gap-1">
                  <span aria-hidden="true">❄️</span>
                  <span>{progress.snowflakes.toLocaleString()}</span>
                </span>
                <span className="font-mono-nums text-amber-200 flex items-center gap-0.5 sm:gap-1">
                  <Home className="w-3 h-3 text-amber-300 shrink-0" />
                  <span>
                    {hud.cottagesLit}/{hud.totalCottages}
                  </span>
                </span>
                <span className="font-mono-nums text-rose-300 flex items-center gap-0.5 sm:gap-1">
                  <Trophy className="w-3 h-3 text-rose-400 shrink-0" />
                  <span>{hud.runScore.toLocaleString()}</span>
                </span>
              </div>

              <div className="mt-1 sm:mt-1.5 flex items-center gap-1.5">
                <Flame
                  className={`w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 ${
                    hud.feverActive ? 'text-amber-300 animate-pulse' : 'text-orange-400'
                  }`}
                />
                <div className="flex-1 h-1 sm:h-1.5 rounded-full overflow-hidden bg-slate-950 border border-slate-700/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all duration-100"
                    style={{ width: `${Math.round(hud.feverMeter * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {(hud.combo > 1 ||
              (hud.coinChain && hud.coinChain > 1) ||
              hud.activeCrateBuff ||
              hud.climateEvent === 'ice_storm' ||
              hud.sledRunActive ||
              hud.feverActive ||
              (hud.hasGhost && hud.ghostAheadSec !== undefined && hud.ghostAheadSec !== null)) && (
              <div className="flex flex-wrap items-center gap-1 pointer-events-none">
                {hud.combo > 1 && (
                  <span
                    key={`combo-${hud.combo}`}
                    className={`px-2.5 py-0.5 rounded-xl bg-[#08101f]/96 border-2 border-amber-400 text-amber-300 font-mono-nums text-xs sm:text-sm font-bold shadow-lg flex items-center gap-1 combo-update-bounce ${
                      comboPulse ? 'ring-2 ring-amber-200' : ''
                    }`}
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>x{hud.combo}</span>
                  </span>
                )}
                {hud.coinChain !== undefined && hud.coinChain > 1 && (
                  <span className="px-2 py-0.5 rounded-xl bg-amber-500/95 border-2 border-yellow-200 text-slate-950 font-mono-nums text-xs font-bold shadow-lg flex items-center gap-0.5">
                    <span>🪙</span>
                    <span>×{hud.coinChain}</span>
                  </span>
                )}
                {hud.activeCrateBuff && (
                  <span
                    className={`px-2 py-0.5 rounded-xl border-2 font-mono-nums text-xs font-bold shadow-lg flex items-center gap-1 ${
                      hud.activeCrateBuff.kind === 'frozen'
                        ? 'bg-cyan-400 border-white text-slate-950'
                        : hud.activeCrateBuff.kind === 'turbo'
                        ? 'bg-amber-500 border-amber-200 text-amber-950'
                        : hud.activeCrateBuff.kind === 'magnet'
                        ? 'bg-sky-500 border-sky-200 text-white'
                        : 'bg-emerald-500 border-emerald-200 text-white'
                    }`}
                  >
                    <span>
                      {hud.activeCrateBuff.kind === 'frozen'
                        ? '🧊'
                        : hud.activeCrateBuff.kind === 'turbo'
                        ? '⚡'
                        : hud.activeCrateBuff.kind === 'magnet'
                        ? '🧲'
                        : '🛡️'}
                    </span>
                    <span>
                      {hud.activeCrateBuff.kind === 'frozen'
                        ? `1.65× ${hud.activeCrateBuff.timeLeft}s`
                        : `${hud.activeCrateBuff.timeLeft}s`}
                    </span>
                  </span>
                )}
                {hud.climateEvent === 'ice_storm' && (
                  <span className="px-2 py-0.5 rounded-xl bg-cyan-950/96 border-2 border-cyan-300 text-cyan-100 font-mono-nums text-xs font-bold shadow-lg flex items-center gap-1">
                    <span>🌨️</span>
                    <span>{hud.climateTimeLeft}s</span>
                  </span>
                )}
                {hud.sledRunActive && (
                  <span className="px-2 py-0.5 rounded-xl bg-amber-400 border-2 border-amber-700 text-amber-950 font-mono-nums text-xs font-bold shadow-lg flex items-center gap-1">
                    <span>🛷</span>
                    <span>{hud.sledRunTimeLeft ?? 0}s</span>
                  </span>
                )}
                {hud.feverActive && (
                  <span className="px-2 py-0.5 rounded-xl bg-rose-500 border-2 border-rose-800 text-white font-mono-nums text-xs font-bold shadow-lg flex items-center gap-1">
                    <Flame className="w-3 h-3" />
                    <span>2× {Math.ceil(hud.feverTimeLeft)}s</span>
                  </span>
                )}
                {hud.hasGhost && hud.ghostAheadSec !== undefined && hud.ghostAheadSec !== null && (
                  <span
                    className={`px-2 py-0.5 rounded-xl border-2 font-mono-nums text-xs font-bold shadow-lg flex items-center gap-1 ${
                      hud.ghostAheadSec >= 0
                        ? 'bg-emerald-950/96 border-emerald-400 text-emerald-100'
                        : 'bg-cyan-950/96 border-cyan-400 text-cyan-100'
                    }`}
                  >
                    <Ghost className="w-3 h-3" />
                    <span>
                      {hud.ghostAheadSec >= 0 ? `+${hud.ghostAheadSec}s` : `${hud.ghostAheadSec}s`}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="relative flex flex-col items-end gap-1.5 pointer-events-none shrink-0">
            <div className="flex items-center justify-end gap-1 sm:gap-1.5 pointer-events-none">
              <button
                type="button"
                onClick={() => setWeatherOpen((o) => !o)}
                title={`${hud.windSpeedKmh} km/h`}
                className={`pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 ${
                  hud.heavyBlizzardMode ? 'ring-2 ring-sky-300 ' : ''
                }${iconBtn}`}
                aria-label={t.weatherLabel}
              >
                <svg width="24" height="24" viewBox="0 0 36 36" aria-hidden="true">
                  <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="3" />
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    fill="none"
                    stroke={hud.windSpeedKmh >= 45 ? '#fb7185' : hud.windSpeedKmh >= 25 ? '#fbbf24' : '#38bdf8'}
                    strokeWidth="3.2"
                    strokeDasharray={`${Math.round(windNorm * 88)} 88`}
                    strokeLinecap="round"
                    transform="rotate(-90 18 18)"
                  />
                  <g transform={`rotate(${hud.windAngleDeg} 18 18)`}>
                    <line x1="18" y1="26" x2="18" y2="8" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
                    <polygon points="18,4 22,11 14,11" fill="#38bdf8" />
                    <circle cx="18" cy="18" r="2.2" fill="#fb7185" />
                  </g>
                </svg>
              </button>

              {weatherOpen && (
                <div className="absolute right-0 top-11 w-60 sm:w-64 max-h-[58vh] overflow-y-auto cozy-scroll p-3 rounded-2xl z-30 space-y-2.5 text-xs pointer-events-auto bg-[#08101f]/98 border-2 border-slate-200/70 text-white shadow-2xl">
                  <div className="flex items-center justify-between font-bold">
                    <span className="font-display flex items-center gap-1.5 text-white">
                      <Wind className="w-3.5 h-3.5 text-sky-300" />
                      {t.weatherLabel} · {hud.windSpeedKmh} km/h
                    </span>
                    <button
                      type="button"
                      onClick={() => setWeatherOpen(false)}
                      className="cursor-pointer text-slate-300 hover:text-white p-1"
                      aria-label="Close weather panel"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Mobile quick action strip tucked cleanly inside corner popover */}
                  <div className="grid grid-cols-3 gap-1 sm:hidden">
                    {onToggleAutoSteer && (
                      <button
                        type="button"
                        onClick={onToggleAutoSteer}
                        className={`px-2 py-1.5 rounded-xl border text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                          progress.autoSteerAssist
                            ? 'bg-cyan-500/25 border-cyan-300 text-cyan-200'
                            : 'bg-slate-800 border-slate-600 text-slate-200'
                        }`}
                      >
                        <Navigation className="w-3 h-3" />
                        <span>Auto</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onToggleMusic}
                      className={`px-2 py-1.5 rounded-xl border text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        progress.musicEnabled
                          ? 'bg-sky-500/25 border-sky-300 text-sky-200'
                          : 'bg-slate-800 border-slate-600 text-slate-300'
                      }`}
                    >
                      {progress.musicEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                      <span>Audio</span>
                    </button>
                    {onToggleHudHidden && (
                      <button
                        type="button"
                        onClick={() => {
                          setWeatherOpen(false);
                          onToggleHudHidden();
                        }}
                        className="px-2 py-1.5 rounded-xl border border-slate-600 bg-slate-800 text-slate-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <EyeOff className="w-3 h-3" />
                        <span>Clean</span>
                      </button>
                    )}
                  </div>

                  {onChangeWorldTheme && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {(Object.keys(WORLD_THEMES) as WorldTheme[]).map((wKey) => {
                        const def = WORLD_THEMES[wKey];
                        const active = progress.worldTheme === wKey;
                        return (
                          <button
                            key={wKey}
                            type="button"
                            onClick={() => onChangeWorldTheme(wKey)}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer flex items-center gap-1 ${
                              active
                                ? 'bg-sky-600 border-sky-300 text-white'
                                : 'border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700'
                            }`}
                          >
                            <span>{def.badge}</span>
                            <span>{def.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onToggleHeavyBlizzard}
                    className={`w-full px-2.5 py-2 rounded-xl border text-left font-bold flex items-center justify-between gap-2 cursor-pointer ${
                      hud.heavyBlizzardMode
                        ? 'bg-sky-600 text-white border-sky-300 shadow-sm'
                        : 'bg-slate-800 border-slate-600 text-white hover:border-sky-400'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <CloudSnow className="w-3.5 h-3.5" />
                      <span>{t.heavyBlizzard}</span>
                    </span>
                    <span className="font-mono-nums text-[10px] px-1.5 py-0.5 rounded-md bg-black/30">
                      {hud.heavyBlizzardMode ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <div className="grid grid-cols-1 gap-1">
                    {(
                      [
                        { mode: 'morning' as WeatherMode, label: t.weatherSunMorning, icon: '☀️' },
                        { mode: 'morning_fog' as WeatherMode, label: t.weatherMorningFog, icon: '🌫️' },
                        { mode: 'flurry' as WeatherMode, label: t.weatherBlizzardPreset, icon: '🌨️' },
                        { mode: 'sunset' as WeatherMode, label: t.weatherSunset, icon: '🌅' },
                        { mode: 'aurora' as WeatherMode, label: t.weatherAurora, icon: '🌌' },
                        { mode: 'auto' as WeatherMode, label: t.weatherAuto, icon: '🕒' },
                      ]
                    ).map((preset) => {
                      const active = progress.weatherMode === preset.mode;
                      return (
                        <button
                          key={preset.mode}
                          type="button"
                          onClick={() => onChangeWeather(preset.mode)}
                          className={`px-2.5 py-1.5 rounded-xl border text-left font-bold flex items-center gap-2 cursor-pointer ${
                            active
                              ? 'bg-sky-500/35 border-sky-300 text-sky-100'
                              : 'border-slate-700 bg-slate-800/70 text-slate-100 hover:bg-slate-800'
                          }`}
                        >
                          <span>{preset.icon}</span>
                          <span className="truncate">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-1 border-t border-slate-700">
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      <span>{t.blizzardIntensity}</span>
                      <span className="font-mono-nums text-sky-300">
                        {Math.round(progress.blizzardIntensity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={2.0}
                      step={0.05}
                      value={progress.blizzardIntensity}
                      onChange={(e) => onChangeIntensity(Number(e.target.value))}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>
                </div>
              )}

              <div className="pointer-events-auto hidden sm:flex items-center bg-[#08101f]/96 rounded-xl border-2 border-slate-200/70 shadow-md p-0.5 h-10">
                <button
                  type="button"
                  onClick={() => onZoom(-0.12)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-white cursor-pointer"
                  aria-label="Zoom out"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onZoom(0.12)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-white cursor-pointer"
                  aria-label="Zoom in"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {onToggleAutoSteer && (
                <button
                  type="button"
                  onClick={onToggleAutoSteer}
                  aria-label="Auto Steer Assist"
                  title="Auto-Steer"
                  className={`hidden sm:flex pointer-events-auto w-10 h-10 ${
                    progress.autoSteerAssist ? 'ring-2 ring-cyan-300 border-cyan-300 ' : ''
                  }${iconBtn}`}
                >
                  <Navigation
                    className={`w-4 h-4 ${
                      progress.autoSteerAssist ? 'text-cyan-300 fill-cyan-400/40' : 'text-slate-300'
                    }`}
                  />
                </button>
              )}

              <button
                type="button"
                onClick={onToggleMusic}
                aria-label={t.music}
                title={t.music}
                className={`hidden sm:flex pointer-events-auto w-10 h-10 ${iconBtn}`}
              >
                {progress.musicEnabled ? (
                  <Volume2 className="w-4 h-4 text-sky-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {onToggleHudHidden && isPlaying && (
                <button
                  type="button"
                  onClick={onToggleHudHidden}
                  aria-label="Hide HUD"
                  title="Hide HUD (H)"
                  className={`hidden sm:flex pointer-events-auto w-10 h-10 ${iconBtn}`}
                >
                  <EyeOff className="w-4 h-4 text-slate-200" />
                </button>
              )}

              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label={t.settings}
                  title={t.settings}
                  className={`pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 ${iconBtn}`}
                >
                  <Settings className="w-4 h-4 text-sky-300" />
                </button>
              )}

              <button
                type="button"
                onClick={onPause}
                aria-label="Pause"
                title="Pause (Esc)"
                className={`pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 ${iconBtn}`}
              >
                <Pause className="w-4 h-4 text-amber-300" />
              </button>
            </div>

            <div className="flex items-start gap-1.5 pointer-events-none">
              <div className="pointer-events-none px-2 py-0.5 rounded-xl bg-[#08101f]/96 border-2 border-slate-200/70 text-white flex items-center gap-1 shadow-md">
                <DynamicWeatherConditionSvg
                  phase={hud.weather.phase}
                  heavyBlizzard={hud.heavyBlizzardMode}
                  climateEvent={hud.climateEvent}
                  conditionText={liveWeather?.condition}
                  isDark={true}
                  className="w-3.5 h-3.5 shrink-0"
                />
                <span className="font-mono-nums text-[10px] sm:text-[11px] font-bold text-amber-200">
                  {liveTempC}°C
                </span>
              </div>
            </div>
            {isPlaying && hud.radarData && <CornerSnowRadar radar={hud.radarData} />}
          </div>
        </div>

        <div
          className={`relative z-10 flex items-end justify-between pb-3 sm:pb-6 pointer-events-none ${
            progress.leftHandedControls ? 'flex-row-reverse' : ''
          }`}
        >
          {renderJoystick(false)}
          {renderBoostButton()}
        </div>
      </div>
    </>
  );
};
