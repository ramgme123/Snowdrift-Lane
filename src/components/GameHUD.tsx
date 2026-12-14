import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Circle,
  CloudSnow,
  Eye,
  EyeOff,
  Flame,
  Ghost,
  Home,
  Minus,
  Moon,
  Navigation2,
  Pause,
  Plus,
  Sparkles,
  Sun,
  Timer,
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
import { MissionProgressBar } from './MissionProgressBar';
import { WeatherAlertWidget } from './WeatherAlertWidget';
import {
  DynamicWeatherConditionSvg,
  formatInGameClock,
  WeatherInfoWidget,
} from './WeatherInfoWidget';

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
  onBoost: () => void;
  onJoystickMove: (nx: number, ny: number) => void;
  onZoom: (delta: number) => void;
  onToggleDark: () => void;
  onToggleMusic: () => void;
  onChangeLang: (lang: LanguageCode) => void;
  onChangeWeather: (mode: WeatherMode) => void;
  onChangeWorldTheme?: (theme: WorldTheme) => void;
  onChangeIntensity: (val: number) => void;
  onToggleHeavyBlizzard: () => void;
  onDismissTutorial: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  t,
  hud,
  progress,
  tutorial,
  missions = [],
  isPlaying = true,
  hudHidden = false,
  liveWeather,
  onToggleHudHidden,
  onPause,
  onBoost,
  onJoystickMove,
  onZoom,
  onToggleDark,
  onToggleMusic,
  onChangeLang,
  onChangeWeather,
  onChangeWorldTheme,
  onChangeIntensity,
  onToggleHeavyBlizzard,
  onDismissTutorial,
}) => {
  const isDark = progress.darkMode;
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const [weatherOpen, setWeatherOpen] = useState(false);

  // Subtle pulse/bounce animation + threshold screen-shake + fever entry transition
  const [comboPulse, setComboPulse] = useState(false);
  const [shakeClass, setShakeClass] = useState('');
  const [feverJustEntered, setFeverJustEntered] = useState(false);
  const [isIdleFaded, setIsIdleFaded] = useState(false);
  const prevComboRef = useRef(hud.combo);
  const prevFeverRef = useRef(hud.feverActive);
  const lastActivityMsRef = useRef<number>(Date.now());

  const wakeHud = () => {
    lastActivityMsRef.current = Date.now();
    setIsIdleFaded(false);
  };

  useEffect(() => {
    const onInputWake = () => wakeHud();
    window.addEventListener('keydown', onInputWake);
    window.addEventListener('pointerdown', onInputWake);
    window.addEventListener('touchstart', onInputWake, { passive: true });
    return () => {
      window.removeEventListener('keydown', onInputWake);
      window.removeEventListener('pointerdown', onInputWake);
      window.removeEventListener('touchstart', onInputWake);
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      setIsIdleFaded(false);
      return;
    }
    const timer = window.setInterval(() => {
      const idleMs = Date.now() - lastActivityMsRef.current;
      const criticalActive =
        weatherOpen ||
        hud.feverActive ||
        Boolean(hud.weatherWarning) ||
        hud.deepDriftSlowing ||
        knob.active;
      setIsIdleFaded(idleMs > 3000 && !criticalActive);
    }, 350);
    return () => clearInterval(timer);
  }, [isPlaying, weatherOpen, hud.feverActive, hud.weatherWarning, hud.deepDriftSlowing, knob.active]);

  useEffect(() => {
    if (!prevFeverRef.current && hud.feverActive) {
      setFeverJustEntered(true);
      wakeHud();
      const tEntry = window.setTimeout(() => setFeverJustEntered(false), 750);
      prevFeverRef.current = hud.feverActive;
      return () => clearTimeout(tEntry);
    }
    prevFeverRef.current = hud.feverActive;
  }, [hud.feverActive]);

  useEffect(() => {
    const prev = prevComboRef.current;
    if (hud.combo !== prev) {
      wakeHud();
    }
    if (hud.combo > prev) {
      setComboPulse(true);
      const tPulse = window.setTimeout(() => setComboPulse(false), 380);
      let tShake: number | undefined;
      if ((prev < 20 && hud.combo >= 20) || (prev < 10 && hud.combo >= 10) || (prev < 5 && hud.combo >= 5)) {
        const cls = hud.combo >= 20 ? 'hud-shake-20' : hud.combo >= 10 ? 'hud-shake-10' : 'hud-shake-5';
        setShakeClass(cls);
        tShake = window.setTimeout(() => setShakeClass(''), 620);
      }
      prevComboRef.current = hud.combo;
      return () => {
        clearTimeout(tPulse);
        if (tShake) clearTimeout(tShake);
      };
    }
    prevComboRef.current = hud.combo;
  }, [hud.combo]);

  const updateStick = (clientX: number, clientY: number) => {
    wakeHud();
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 12;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy, active: true });
    onJoystickMove(dx / maxR, dy / maxR);
  };

  const resetStick = () => {
    setKnob({ x: 0, y: 0, active: false });
    onJoystickMove(0, 0);
  };

  // Solid dark-slate translucent surfaces with zero backdrop blur for crisp contrast across all 5 themes
  const cardSurface =
    'bg-slate-900/80 rounded-xl text-white border border-white/20 shadow-xl';

  const pillBtn =
    'bg-slate-900/80 rounded-xl text-white border border-white/20 shadow-md hover:bg-slate-900/95 ui-btn-tactile active:scale-95';

  const resolvedToast = hud.toastMessage
    ? (t[hud.toastMessage as keyof Translations] as string) || hud.toastMessage
    : null;

  const weatherPhaseLabel: Record<typeof hud.weather.phase, string> = {
    morning: t.weatherMorning,
    flurry: t.weatherFlurry,
    sunset: t.weatherSunset,
    aurora: t.weatherAurora,
  };

  const comboTierColor =
    hud.combo >= 20
      ? 'ring-2 ring-cyan-400/90 border-cyan-400'
      : hud.combo >= 10
      ? 'ring-2 ring-rose-400/90 border-rose-400'
      : hud.combo >= 5
      ? 'ring-2 ring-amber-400/90 border-amber-400'
      : '';

  const windNorm = Math.min(1, hud.windSpeedKmh / 80);
  const windDifficultyPct = Math.round(Math.min(65, (hud.windSpeedKmh / 95) * 100));
  const skyInfo = formatInGameClock(hud.timeOfDay);

  // Dynamic Visibility Indicator Gauge (0..100%)
  const visibilityPct = Math.round(
    Math.max(
      18,
      Math.min(
        100,
        100 -
          Math.max(0, hud.weather.snowfallIntensity - 0.5) * 20 -
          (hud.heavyBlizzardMode ? 22 : 0) -
          (hud.climateEvent === 'blizzard' ? 18 : hud.climateEvent === 'sunshine' ? -10 : 0)
      )
    )
  );
  const visibilityColor =
    visibilityPct >= 70
      ? { text: 'text-emerald-300', bar: 'bg-emerald-400', label: 'Clear' }
      : visibilityPct >= 42
      ? { text: 'text-amber-300', bar: 'bg-amber-400', label: 'Hazy' }
      : { text: 'text-rose-300', bar: 'bg-rose-500', label: 'Low Vis' };

  const snowDepthCm = Math.max(0, Math.round(hud.localSnowDepthCm ?? 0));
  const snowDepthPct = Math.min(100, Math.round((snowDepthCm / 65) * 100));
  const snowDepthTier =
    snowDepthCm >= 40
      ? { text: 'text-cyan-300', bar: 'bg-cyan-400', label: 'Deep' }
      : snowDepthCm >= 22
      ? { text: 'text-sky-300', bar: 'bg-sky-400', label: 'Med' }
      : snowDepthCm > 0
      ? { text: 'text-slate-200', bar: 'bg-slate-300', label: 'Light' }
      : { text: 'text-slate-400', bar: 'bg-slate-500', label: 'Clear' };

  const liveTempC =
    liveWeather?.temperatureC ??
    (hud.weather.phase === 'aurora'
      ? -11
      : hud.weather.phase === 'sunset'
      ? -6
      : hud.weather.phase === 'flurry'
      ? -8
      : -3);

  const userHudOpacity = Math.max(0.35, Math.min(1.0, progress.hudOpacity ?? 0.92));
  const computedHudOpacity = isPlaying
    ? isIdleFaded
      ? Math.max(0.24, Number((userHudOpacity * 0.34).toFixed(2)))
      : userHudOpacity
    : 1;

  const nextTutorialStep = useMemo(() => {
    if (progress.tutorialCompleted) return null;
    if (!tutorial.moved) return t.tutStep1;
    if (!tutorial.clearedTen) return t.tutStep2;
    if (!tutorial.reachedCombo3) return t.tutStep3;
    if (!tutorial.litCottageOrBoosted) return t.tutStep4;
    return null;
  }, [
    progress.tutorialCompleted,
    tutorial.moved,
    tutorial.clearedTen,
    tutorial.reachedCombo3,
    tutorial.litCottageOrBoosted,
    t,
  ]);

  // Strictly transient perimeter-tucked status chip — never covers center playfield
  const topBannerMessage = useMemo(() => {
    if (resolvedToast) {
      return { tone: 'toast' as const, text: resolvedToast };
    }
    if (hud.feverActive) {
      return {
        tone: 'fever' as const,
        text: `${t.feverActiveLabel} · ${Math.ceil(hud.feverTimeLeft)}s`,
      };
    }
    if (hud.climateEvent !== 'none') {
      return {
        tone: hud.climateEvent === 'blizzard' ? ('blizzard' as const) : ('sun' as const),
        text: `${hud.climateEvent === 'blizzard' ? t.climateBlizzard : t.climateSunshine} · ${hud.climateTimeLeft}s`,
      };
    }
    return null;
  }, [
    hud.feverActive,
    hud.feverTimeLeft,
    hud.climateEvent,
    hud.climateTimeLeft,
    resolvedToast,
    t,
  ]);

  // Clean HUD-free start: zero HUD cards/text over playfield, with corner HUD/Pause toggle + mobile touch pads
  if (hudHidden && isPlaying) {
    return (
      <>
        <div className="fixed top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 z-10 pointer-events-none flex items-center gap-2">
          {onToggleHudHidden && (
            <button
              type="button"
              onClick={onToggleHudHidden}
              aria-label="Show HUD"
              title="Show Menu & Stats (H)"
              className={`pointer-events-auto px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer min-h-[40px] whitespace-nowrap ${pillBtn}`}
            >
              <Eye className="w-4 h-4 text-sky-300 shrink-0" />
              <span>{t.showHud}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause"
            title="Pause Game (Esc)"
            className={`pointer-events-auto px-3 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[40px] flex items-center justify-center gap-1.5 whitespace-nowrap ${pillBtn}`}
          >
            <Pause className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="hidden sm:inline">Pause</span>
          </button>
        </div>

        {/* Mobile/tablet corner touch joystick & boost so touch devices can steer immediately */}
        <div className="md:hidden fixed inset-x-0 bottom-3 z-10 px-3 flex items-end justify-between pointer-events-none">
          <div
            ref={padRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              updateStick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (knob.active) updateStick(e.clientX, e.clientY);
            }}
            onPointerUp={resetStick}
            onPointerCancel={resetStick}
            className={`pointer-events-auto relative w-20 h-20 rounded-full border-[3px] flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shadow-lg ${
              isDark
                ? 'bg-slate-950/75 border-slate-300/40'
                : 'bg-white/80 border-slate-900/25'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-full border-2 shadow-md transition-transform duration-75 ${
                isDark
                  ? 'bg-sky-400 border-sky-100'
                  : 'bg-[#f48b82] border-[#991b1b]'
              }`}
              style={{
                transform: `translate(${knob.x}px, ${knob.y}px)`,
              }}
            />
          </div>

          <button
            type="button"
            onClick={onBoost}
            disabled={hud.boostCharge < 0.99 && !hud.isBoosting}
            aria-label={t.boostReady}
            className={`pointer-events-auto relative w-16 h-16 rounded-full border-[3px] border-b-[5px] flex items-center justify-center font-display text-[11px] font-bold transition-all active:translate-y-0.5 active:border-b-[3px] cursor-pointer shadow-lg ${
              hud.isBoosting
                ? 'bg-amber-300 text-amber-950 border-amber-800'
                : hud.boostCharge >= 0.99
                ? 'bg-gradient-to-b from-[#ff7f75] to-[#e14d43] text-white border-[#881337]'
                : isDark
                ? 'bg-slate-950/85 text-slate-200 border-slate-400/40'
                : 'bg-white/88 text-slate-800 border-slate-900/25'
            }`}
          >
            <Zap className="w-5 h-5" />
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Fever Mode Glowing Border Container (entry scale pulse + continuous edge glow, never intercepts input) */}
      {hud.feverActive && isPlaying && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-[6] pointer-events-none border-[4px] border-amber-400/90 ${
            feverJustEntered ? 'fever-glow-entry' : 'fever-glow-border'
          }`}
        />
      )}

      <div
        style={{ opacity: computedHudOpacity }}
        className={`fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2 sm:p-3 transition-opacity duration-500 ${
          isPlaying ? shakeClass : ''
        }`}
      >
        {/* Top Perimeter Strip — corners ONLY, keeping 100% of center playfield clear */}
        <div className="relative z-10 flex items-start justify-between gap-2 w-full pointer-events-none">
          {/* Top-Left Compact Status Cluster */}
          <div className="flex flex-col gap-1 pointer-events-none max-w-[168px] sm:max-w-[218px]">
            <div
              className={`px-2.5 py-1.5 transition-colors duration-300 ${cardSurface} ${comboTierColor}`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                <span className="truncate font-display">
                  Lv.{progress.levelsCompleted + 1} · {hud.neighborhoodName}
                </span>
                <ThemeWorldBadge theme={hud.worldTheme} size="sm" />
              </div>

              <div className="mt-1 flex items-center gap-1.5">
                <div className="flex-1 h-2 rounded-full overflow-hidden border bg-slate-950/80 border-slate-600/60">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#34d399] to-[#0284c7] transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.round(hud.clearedPct))}%` }}
                  />
                </div>
                <span
                  className="font-mono-nums font-bold text-right text-emerald-300"
                  style={{ fontSize: 'clamp(0.68rem, 1.35vw, 0.88rem)' }}
                >
                  {Math.round(hud.clearedPct)}%
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between gap-1.5 font-bold">
                <span
                  className="font-mono-nums text-sky-200"
                  style={{ fontSize: 'clamp(0.66rem, 1.25vw, 0.85rem)' }}
                >
                  ❄️ {progress.snowflakes.toLocaleString()}
                </span>
                <span className="flex items-center gap-0.5 font-mono-nums text-[10px] text-amber-200">
                  <Home className="w-2.5 h-2.5 text-amber-300" />
                  {hud.cottagesLit}/{hud.totalCottages}
                </span>
                <span
                  className="font-mono-nums text-rose-300 font-bold"
                  style={{ fontSize: 'clamp(0.72rem, 1.45vw, 0.98rem)' }}
                >
                  {hud.runScore.toLocaleString()}
                </span>
              </div>

              {/* Compact Fever + Sky Clock Strip */}
              <div className="mt-1 flex items-center gap-1.5 text-[9px] font-bold">
                <Flame
                  className={`w-2.5 h-2.5 shrink-0 ${
                    hud.feverActive ? 'text-amber-300' : 'text-orange-300'
                  }`}
                />
                <div className="flex-1 h-1.5 rounded-full overflow-hidden bg-slate-950/85">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all duration-100"
                    style={{ width: `${Math.round(hud.feverMeter * 100)}%` }}
                  />
                </div>
                <span className="font-mono-nums shrink-0 text-slate-200">
                  {skyInfo.clock}
                </span>
              </div>
            </div>

            {/* Compact Combo Multiplier Badge with bounce transition */}
            {(hud.combo > 1 || hud.comboTimerPct > 0) && (
              <div
                key={`combo-badge-${hud.combo}`}
                className={`px-2.5 py-1 rounded-lg bg-slate-900/70 border border-amber-400/75 text-amber-100 flex flex-col gap-0.5 shadow-lg combo-update-bounce ${
                  comboPulse ? 'ring-2 ring-amber-300' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="font-display font-bold flex items-center gap-1 text-amber-300"
                    style={{ fontSize: 'clamp(0.75rem, 1.55vw, 1.05rem)' }}
                  >
                    <Sparkles className="w-3 h-3 text-amber-300" />
                    <span className="font-mono-nums">x{hud.combo}</span>
                  </span>
                  <span className="text-[9px] font-mono-nums font-bold text-slate-200">
                    {Math.round(hud.comboTimerPct * 100)}%
                  </span>
                </div>
                <div className="w-full h-1 rounded-full bg-slate-950/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 transition-all duration-75"
                    style={{ width: `${Math.round(hud.comboTimerPct * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Live HUD Daily Mission Progress Bars */}
            {missions.length > 0 && <MissionProgressBar missions={missions} t={t} />}

            {/* Compact Single-Line Active Tutorial Hint */}
            {nextTutorialStep && (
              <div className="pointer-events-auto px-2.5 py-1.5 rounded-xl bg-slate-900/80 border border-white/20 text-white text-[11px] font-semibold flex items-center justify-between gap-2 shadow-md">
                <span className="flex items-center gap-1.5 min-w-0">
                  <Circle className="w-2.5 h-2.5 shrink-0 text-sky-300" />
                  <span className="truncate">{nextTutorialStep}</span>
                </span>
                <button
                  type="button"
                  onClick={onDismissTutorial}
                  className="pointer-events-auto cursor-pointer shrink-0 text-slate-300 hover:text-white p-0.5"
                  aria-label={t.skipTutorial}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Ultra-slim Inline Micro-Chip for Challenge / Best Time / Ghost (only 1 compact row) */}
            {(hud.activeChallengeId || hud.bestSeedDurationSec !== null || hud.hasGhost) && (
              <div className="hidden sm:flex flex-wrap items-center gap-1 pointer-events-none">
                {hud.activeChallengeId && (
                  <span
                    className={`px-2 py-0.5 rounded-lg border text-[9px] font-bold flex items-center gap-1 shadow-sm ${
                      isDark
                        ? 'bg-rose-950/94 border-rose-400 text-rose-100'
                        : 'bg-rose-100/96 border-rose-400 text-rose-900'
                    }`}
                  >
                    <Flame className="w-2.5 h-2.5" />
                    {hud.activeChallengeId === 'speed_90s'
                      ? `${Math.max(0, 90 - Math.floor(hud.elapsedSec))}s`
                      : t.dailyChallengeTitle}
                  </span>
                )}
                {hud.bestSeedDurationSec !== null && (
                  <span
                    className={`px-2 py-0.5 rounded-lg border text-[9px] font-mono-nums font-bold flex items-center gap-1 shadow-sm ${
                      isDark
                        ? 'bg-emerald-950/94 border-emerald-400/75 text-emerald-100'
                        : 'bg-emerald-100/96 border-emerald-500 text-emerald-950'
                    }`}
                  >
                    <Timer className="w-2.5 h-2.5" />
                    {hud.elapsedSec}s/{hud.bestSeedDurationSec}s
                  </span>
                )}
                {hud.hasGhost && (
                  <span
                    className={`px-2 py-0.5 rounded-lg border text-[9px] font-bold flex items-center gap-0.5 shadow-sm ${
                      isDark
                        ? 'bg-cyan-950/94 border-cyan-400/75 text-cyan-100'
                        : 'bg-cyan-100/96 border-cyan-500 text-cyan-950'
                    }`}
                  >
                    <Ghost className="w-2.5 h-2.5" />
                    <span>Ghost</span>
                  </span>
                )}
              </div>
            )}

            {/* Compact 30s Mastery Trail Radar (wide desktop only, tucked top-left) */}
            {hud.comboTrailMarkers.length > 0 && (
              <div
                className={`hidden xl:flex px-2.5 py-1 rounded-xl border-2 items-center gap-2 text-[9px] font-bold w-fit shadow-md ${
                  isDark
                    ? 'bg-slate-950/94 border-amber-400/60 text-amber-100'
                    : 'bg-amber-50/96 border-amber-500/60 text-amber-950'
                }`}
              >
                <span className={`font-display ${isDark ? 'text-amber-300' : 'text-amber-800'}`}>
                  30s Trail
                </span>
                <svg
                  width="26"
                  height="26"
                  viewBox="-24 -24 48 48"
                  className="rounded bg-slate-900/70 shrink-0"
                  aria-label="Last 30s high-combo trail markers"
                >
                  {hud.comboTrailMarkers.map((m, idx) => {
                    const col = m.combo >= 20 ? '#38BDF8' : m.combo >= 10 ? '#FB7185' : '#FBBF24';
                    const fade = Math.max(0.35, 1 - m.ageSec / 30);
                    return (
                      <circle
                        key={idx}
                        cx={Math.max(-21, Math.min(21, m.x))}
                        cy={Math.max(-21, Math.min(21, m.z))}
                        r={m.combo >= 10 ? 2.6 : 1.9}
                        fill={col}
                        opacity={fade}
                      />
                    );
                  })}
                </svg>
              </div>
            )}
          </div>

          {/* Center Column Strictly Empty — guarantees 100% open 3D view on mobile & desktop */}
          <div aria-hidden="true" className="hidden" />

          {/* Top-Right Compact Controls + Floating Weather/Temp + Visibility Gauge */}
          <div className="relative flex flex-col items-end gap-1 pointer-events-none shrink-0">
            <div className="flex items-center justify-end gap-1 sm:gap-1.5 pointer-events-none">
              <button
                type="button"
                onClick={() => setWeatherOpen((o) => !o)}
                title={`Wind ${hud.windSpeedKmh} km/h · ${hud.windAngleDeg}° (+${windDifficultyPct}% combo decay)`}
                className={`pointer-events-auto flex items-center gap-1.5 px-2 py-1 rounded-2xl text-xs font-bold cursor-pointer min-h-[38px] ${
                  hud.heavyBlizzardMode ? 'ring-2 ring-sky-400/90 ' : ''
                }${pillBtn}`}
                aria-label={t.weatherLabel}
              >
                {/* Rotating Wind Direction & Speed SVG Gauge */}
                <svg width="28" height="28" viewBox="0 0 36 36" className="shrink-0" aria-hidden="true">
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.2"
                    strokeWidth="3"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    fill="none"
                    stroke={
                      hud.windSpeedKmh >= 45
                        ? '#F43F5E'
                        : hud.windSpeedKmh >= 25
                        ? '#F59E0B'
                        : '#0EA5E9'
                    }
                    strokeWidth="3"
                    strokeDasharray={`${Math.round(windNorm * 88)} 88`}
                    strokeLinecap="round"
                    transform="rotate(-90 18 18)"
                  />
                  {/* Wind Direction Needle rotating dynamically by windAngleDeg */}
                  <g
                    transform={`rotate(${hud.windAngleDeg} 18 18)`}
                    style={{ transition: 'transform 0.25s ease-out' }}
                  >
                    <line
                      x1="18"
                      y1="26"
                      x2="18"
                      y2="8"
                      stroke="#0284C7"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <polygon points="18,4 22,11 14,11" fill="#0284C7" />
                    <circle cx="18" cy="18" r="2.2" fill="#E11D48" />
                  </g>
                </svg>

                <div className="hidden sm:flex flex-col items-start leading-none text-white">
                  <span className="text-[11px] font-display font-bold text-white">
                    {hud.heavyBlizzardMode
                      ? t.heavyBlizzardActive
                      : weatherPhaseLabel[hud.weather.phase]}
                  </span>
                  <span className="font-mono-nums text-[10px] flex items-center gap-1 mt-0.5 font-bold text-sky-200">
                    <Navigation2
                      className="w-2.5 h-2.5 transition-transform duration-300 text-sky-300"
                      style={{ transform: `rotate(${hud.windAngleDeg}deg)` }}
                    />
                    <span>{hud.windSpeedKmh} km/h</span>
                    <span className="text-slate-300">
                      +{windDifficultyPct}%
                    </span>
                  </span>
                </div>
              </button>

              {weatherOpen && (
                <div className="absolute right-0 top-12 w-64 p-3 rounded-2xl z-30 space-y-2.5 text-xs pointer-events-auto bg-slate-900/95 border border-white/20 text-white shadow-2xl">
                  <div className="flex items-center justify-between font-bold">
                    <span className="font-display flex items-center gap-1.5 text-white">
                      <Wind className="w-3.5 h-3.5 text-sky-300" />
                      {t.weatherLabel} · {hud.windSpeedKmh} km/h ({hud.windAngleDeg}°)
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

                  <div className="text-[10px] font-bold px-2.5 py-1.5 rounded-lg bg-amber-500/20 text-amber-200 border border-amber-400/35">
                    Wind Resistance: +{windDifficultyPct}% combo decay speed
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
                                ? 'bg-sky-600 border-sky-400 text-white'
                                : 'border-slate-600 bg-slate-800/80 text-slate-100 hover:bg-slate-800'
                            }`}
                          >
                            <span>{def.badge}</span>
                            <span>{def.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {hud.liveWeatherLabel && (
                    <div className="text-[10px] font-bold px-2.5 py-1 rounded-lg truncate bg-sky-500/20 text-sky-200 border border-sky-400/35">
                      {hud.liveWeatherLabel}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onToggleHeavyBlizzard}
                    className={`w-full px-2.5 py-2 rounded-xl border text-left font-bold flex items-center justify-between gap-2 cursor-pointer ${
                      hud.heavyBlizzardMode
                        ? 'bg-sky-600 text-white border-sky-400 shadow-sm'
                        : 'bg-slate-800/80 border-slate-600 text-white hover:border-sky-400'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <CloudSnow className="w-3.5 h-3.5" />
                      <span>{t.heavyBlizzard}</span>
                    </span>
                    <span className="font-mono-nums text-[10px] px-1.5 py-0.5 rounded-md bg-black/30">
                      {hud.heavyBlizzardMode ? 'ON (+25% ❄️)' : 'OFF'}
                    </span>
                  </button>

                  <div className="grid grid-cols-1 gap-1">
                    {(
                      [
                        { mode: 'morning' as WeatherMode, label: t.weatherSunMorning, icon: '☀️' },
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
                              ? 'bg-sky-500/30 border-sky-400 text-sky-100'
                              : 'border-slate-700 bg-slate-800/50 text-slate-200 hover:bg-slate-800'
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

              <div className={`pointer-events-auto hidden sm:flex items-center rounded-xl p-0.5 min-h-[40px] ${pillBtn}`}>
                <button
                  type="button"
                  onClick={() => onZoom(-0.12)}
                  className="pointer-events-auto p-2 rounded-lg hover:bg-white/10 cursor-pointer"
                  aria-label="Zoom out"
                  title="Zoom Out"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onZoom(0.12)}
                  className="pointer-events-auto p-2 rounded-lg hover:bg-white/10 cursor-pointer"
                  aria-label="Zoom in"
                  title="Zoom In"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <select
                aria-label={t.language}
                value={progress.language}
                onChange={(e) => onChangeLang(e.target.value as LanguageCode)}
                className={`pointer-events-auto px-2.5 py-1.5 rounded-xl text-xs font-bold outline-none cursor-pointer min-h-[40px] ${pillBtn}`}
              >
                <option value="en" className="text-slate-900">EN</option>
                <option value="es" className="text-slate-900">ES</option>
                <option value="fr" className="text-slate-900">FR</option>
                <option value="ja" className="text-slate-900">JA</option>
                <option value="hi" className="text-slate-900">HI</option>
              </select>

              <button
                type="button"
                onClick={onToggleMusic}
                aria-label={t.music}
                title={t.music}
                className={`pointer-events-auto p-2 rounded-xl cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center ${pillBtn}`}
              >
                {progress.musicEnabled ? (
                  <Volume2 className="w-4 h-4 text-sky-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleDark}
                aria-label={t.darkMode}
                title={t.darkMode}
                className={`pointer-events-auto hidden sm:flex p-2 rounded-xl cursor-pointer min-h-[40px] min-w-[40px] items-center justify-center ${pillBtn}`}
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-amber-300" />
                ) : (
                  <Moon className="w-4 h-4 text-indigo-300" />
                )}
              </button>

              {onToggleHudHidden && isPlaying && (
                <button
                  type="button"
                  onClick={onToggleHudHidden}
                  aria-label="Hide HUD"
                  title="Hide HUD (H)"
                  className={`pointer-events-auto px-2.5 py-2 rounded-xl cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center gap-1 text-xs font-semibold ${pillBtn}`}
                >
                  <EyeOff className="w-4 h-4 text-slate-200 shrink-0" />
                  <span className="hidden lg:inline">{t.hideHud}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onPause}
                aria-label="Pause"
                title="Pause (Esc)"
                className={`pointer-events-auto px-2.5 py-2 rounded-xl cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center gap-1 text-xs font-semibold ${pillBtn}`}
              >
                <Pause className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="hidden sm:inline">Pause</span>
              </button>
            </div>

            {/* Perimeter-Anchored Floating Temp & Weather Icon + Visibility Indicator Gauge */}
            <div className="flex flex-wrap items-center justify-end gap-1.5 pointer-events-none">
              <div
                className="pointer-events-none px-2 py-1 rounded-lg bg-slate-900/70 border border-slate-400/35 text-white flex items-center gap-1.5 shadow-md"
                aria-label="Live Temperature and Weather"
              >
                <DynamicWeatherConditionSvg
                  phase={hud.weather.phase}
                  heavyBlizzard={hud.heavyBlizzardMode}
                  climateEvent={hud.climateEvent}
                  conditionText={liveWeather?.condition}
                  isDark={true}
                  className="w-3.5 h-3.5 shrink-0"
                />
                <span className="font-mono-nums text-[11px] font-bold text-amber-200">
                  {liveTempC}°C
                </span>
              </div>

              <div
                className="pointer-events-none px-2 py-1 rounded-lg bg-slate-900/70 border border-slate-400/35 text-white flex items-center gap-1.5 shadow-md"
                aria-label="Visibility Indicator"
              >
                <Eye className={`w-3 h-3 shrink-0 ${visibilityColor.text}`} />
                <div className="w-10 h-1.5 rounded-full bg-slate-950/85 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${visibilityColor.bar}`}
                    style={{ width: `${visibilityPct}%` }}
                  />
                </div>
                <span className={`font-mono-nums text-[10px] font-bold ${visibilityColor.text}`}>
                  {visibilityPct}%
                </span>
              </div>

              <div
                className="pointer-events-none px-2 py-1 rounded-lg bg-slate-900/70 border border-slate-400/35 text-white flex items-center gap-1.5 shadow-md"
                aria-label="Nearby Snow Depth"
                title={`Nearby snow depth: ${snowDepthCm} cm (${snowDepthTier.label})`}
              >
                <CloudSnow className={`w-3 h-3 shrink-0 ${snowDepthTier.text}`} />
                <div className="w-8 h-1.5 rounded-full bg-slate-950/85 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${snowDepthTier.bar}`}
                    style={{ width: `${snowDepthPct}%` }}
                  />
                </div>
                <span className={`font-mono-nums text-[10px] font-bold ${snowDepthTier.text}`}>
                  {snowDepthCm}cm · {snowDepthTier.label}
                </span>
              </div>

              <div className="hidden lg:block pointer-events-none">
                <WeatherInfoWidget
                  t={t}
                  hud={hud}
                  progress={progress}
                  liveWeather={liveWeather}
                />
              </div>
            </div>

            {/* Transient Weather Alert & Toast Chips tucked cleanly into Top-Right corner */}
            <WeatherAlertWidget hud={hud} isDark={isDark} />
            {topBannerMessage && (
              <div
                className={`pointer-events-none px-2.5 py-0.5 rounded-lg border text-[10px] font-bold shadow-md flex items-center gap-1 max-w-[240px] ${
                  topBannerMessage.tone === 'fever'
                    ? 'border-amber-300 bg-amber-400/90 text-amber-950'
                    : topBannerMessage.tone === 'blizzard'
                    ? 'bg-sky-900/85 border-sky-400 text-white'
                    : topBannerMessage.tone === 'sun'
                    ? 'bg-amber-900/85 border-amber-400 text-amber-100'
                    : 'bg-slate-900/80 border-amber-400/70 text-amber-100'
                }`}
              >
                <Sparkles className="w-3 h-3 shrink-0" />
                <span className="truncate">{topBannerMessage.text}</span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Flanks: Thumbstick (Left) + Boost Surge Button (Right) — center kept completely clear */}
        <div className="relative z-10 flex items-end justify-between pb-14 sm:pb-16 pointer-events-none">
          <div
            ref={padRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              updateStick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (knob.active) updateStick(e.clientX, e.clientY);
            }}
            onPointerUp={resetStick}
            onPointerCancel={resetStick}
            className={`pointer-events-auto relative w-20 h-20 sm:w-24 sm:h-24 rounded-full border-[3px] flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shadow-lg ${
              isDark
                ? 'bg-slate-950/82 border-slate-300/40'
                : 'bg-white/85 border-slate-900/25'
            }`}
          >
            <div
              className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 shadow-md transition-transform duration-75 ${
                isDark
                  ? 'bg-sky-400 border-sky-100'
                  : 'bg-[#f48b82] border-[#991b1b]'
              }`}
              style={{
                transform: `translate(${knob.x}px, ${knob.y}px)`,
              }}
            />
          </div>

          <button
            type="button"
            onClick={onBoost}
            disabled={hud.boostCharge < 0.99 && !hud.isBoosting}
            aria-label={t.boostReady}
            className={`pointer-events-auto relative w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 flex flex-col items-center justify-center gap-0.5 font-display text-[11px] sm:text-xs font-bold ui-btn-tactile active:scale-95 cursor-pointer shadow-xl ${
              hud.isBoosting
                ? 'bg-amber-300 text-amber-950 border-amber-600 ring-2 ring-amber-200'
                : hud.boostCharge >= 0.99
                ? 'bg-gradient-to-b from-[#ff7f75] to-[#e14d43] text-white border-[#881337] ring-2 ring-rose-300/60'
                : 'bg-slate-900/85 text-slate-200 border-white/25'
            }`}
          >
            <Zap className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="font-mono-nums">
              {hud.boostCharge >= 0.99 ? t.boostReady : `${Math.round(hud.boostCharge * 100)}%`}
            </span>
          </button>
        </div>
      </div>
    </>
  );
};
