import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  Camera,
  Check,
  Compass,
  Download,
  Eye,
  EyeOff,
  Film,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Translations } from '../i18n/translations';
import {
  getDailyChallengeForDate,
  getLocalDateKey,
  getPlayerRank,
  GhostRecording,
  LiveHudState,
  PhotoFilterId,
  PlayerProgress,
  RunProgressSample,
  TEMP_COSMETICS,
} from '../types/game';

interface PauseVictoryModalProps {
  mode: 'paused' | 'victory';
  t: Translations;
  progress: PlayerProgress;
  hud: LiveHudState;
  postcardUrl: string | null;
  copiedToast: boolean;
  hasReplayGhost: boolean;
  clearedTimeline?: RunProgressSample[];
  onResume: () => void;
  onNextNeighborhood: () => void;
  onReplaySeed: () => void;
  onShare: () => void;
  onDownloadPostcard: () => void;
  onOpenPhotoMode: () => void;
  onOpenReplayEditor: () => void;
  onFastTravelSeed?: (seed: string) => void;
}

export const PauseVictoryModal: React.FC<PauseVictoryModalProps> = ({
  mode,
  t,
  progress,
  hud,
  postcardUrl,
  copiedToast,
  hasReplayGhost,
  clearedTimeline,
  onResume,
  onNextNeighborhood,
  onReplaySeed,
  onShare,
  onDownloadPostcard,
  onOpenPhotoMode,
  onOpenReplayEditor,
  onFastTravelSeed,
}) => {
  const isDark = progress.darkMode;
  const rank = getPlayerRank(progress.levelsCompleted, progress.highScore);
  const cardClass = isDark
    ? 'bg-[#1a2038] border border-[#3c4976] text-slate-100 shadow-2xl'
    : 'bg-[#fffdf8] border border-[#dccab4] text-slate-800 shadow-2xl';

  return (
    <div className="fixed inset-0 z-20 pointer-events-auto flex items-center justify-center p-3 sm:p-4 bg-slate-950/50">
      <div className={`w-full max-w-md max-h-[90vh] overflow-y-auto cozy-scroll rounded-3xl p-5 sm:p-6 text-center ${cardClass}`}>
        <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-400/50 text-amber-500 mb-2.5">
          {mode === 'victory' ? (
            <Award className="w-5 h-5" />
          ) : (
            <Sparkles className="w-5 h-5" />
          )}
        </div>

        {mode === 'victory' && (
          <div
            className={`text-xs font-bold mb-1 ${
              isDark ? 'text-emerald-300' : 'text-emerald-700'
            }`}
          >
            Level {Math.max(1, progress.levelsCompleted)} Complete · Next: Level{' '}
            {progress.levelsCompleted + 1}
          </div>
        )}

        <h2 className="font-display text-2xl font-bold tracking-tight">
          {mode === 'victory' ? t.victoryTitle : t.pauseTitle}
        </h2>
        <p className="text-xs opacity-75 mt-1 font-medium">
          {mode === 'victory'
            ? `${hud.neighborhoodName} · ${t.victorySubtitle}`
            : `Level ${progress.levelsCompleted + 1} · ${hud.neighborhoodName} · ${hud.seed} · ${rank.badge} ${rank.title}`}
        </p>

        {/* Primary CTA placed directly at the top so Next Level / Resume is immediately visible without scrolling */}
        <div className="mt-4">
          {mode === 'paused' ? (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 px-4 rounded-xl font-display font-bold text-base text-white bg-gradient-to-b from-[#ff8f85] to-[#e96a60] border border-[#b9453c] hover:brightness-105 ui-btn-tactile active:scale-95 flex items-center justify-center gap-2 cursor-pointer min-h-[48px] shadow-lg whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>{t.resumePlowing}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onNextNeighborhood}
              className="w-full py-3.5 px-4 rounded-xl font-display font-bold text-base text-white bg-gradient-to-b from-[#34d399] to-[#059669] border border-[#065f46] hover:brightness-105 ui-btn-tactile active:scale-95 flex items-center justify-center gap-2 cursor-pointer min-h-[50px] shadow-lg whitespace-nowrap"
            >
              <span>
                Next Level {progress.levelsCompleted + 1} · {t.nextNeighborhood}
              </span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>
          )}
        </div>

        <div
          className={`mt-3.5 grid grid-cols-3 divide-x p-2.5 rounded-2xl border text-xs ${
            isDark
              ? 'bg-slate-800/70 border-slate-700 divide-slate-700'
              : 'bg-white border-[#eadfd2] divide-[#eadfd2]'
          }`}
        >
          <div className="px-2">
            <div className="opacity-65 font-medium text-[11px]">{t.cleared}</div>
            <div className="font-mono-nums font-bold text-sm mt-0.5">
              {Math.round(hud.clearedPct)}%
            </div>
          </div>
          <div className="px-2">
            <div className="opacity-65 font-medium text-[11px]">{t.combo}</div>
            <div className="font-mono-nums font-bold text-sm mt-0.5">x{hud.combo}</div>
          </div>
          <div className="px-2">
            <div className="opacity-65 font-medium text-[11px]">Score</div>
            <div className="font-mono-nums font-bold text-sm text-rose-500 mt-0.5">
              {hud.runScore.toLocaleString()}
            </div>
          </div>
        </div>

        {hud.activeChallengeId && (() => {
          const ch = getDailyChallengeForDate(getLocalDateKey());
          const cosmetic = TEMP_COSMETICS[ch.tempCosmetic];
          if (hud.challengeCompleted) {
            return (
              <div className="mt-3 p-2.5 rounded-2xl border-2 border-emerald-400 bg-emerald-500/15 text-xs font-bold text-emerald-600 dark:text-emerald-300">
                <div>
                  {ch.badge} {t.dailyChallengeDone} · +{ch.rewardFlakes} ❄️
                </div>
                <div className="text-[11px] opacity-90 mt-0.5">
                  {cosmetic.badge} 24h {cosmetic.label} Unlocked!
                </div>
              </div>
            );
          }
          if (hud.challengeFailed) {
            return (
              <div className="mt-3 p-2 rounded-2xl border-2 border-rose-400 bg-rose-500/15 text-xs font-bold text-rose-500">
                {ch.badge} {t.dailyChallengeFailed}
              </div>
            );
          }
          return (
            <div className="mt-3 p-2 rounded-2xl border-2 border-amber-400/60 bg-amber-400/15 text-xs font-bold text-amber-600 dark:text-amber-300">
              {ch.badge} {ch.title}
            </div>
          );
        })()}

        <div className="mt-3 space-y-2.5">
          {/* Creative Tools: Photo Mode & Highlight Replay Editor */}
          <div className={`grid ${hasReplayGhost ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
            <button
              type="button"
              onClick={onOpenPhotoMode}
              className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px] ui-btn-tactile active:scale-95 whitespace-nowrap ${
                isDark
                  ? 'bg-sky-900/45 border-sky-500/50 text-sky-200 hover:bg-sky-900/65'
                  : 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100'
              }`}
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.photoMode}</span>
            </button>

            {hasReplayGhost && (
              <button
                type="button"
                onClick={onOpenReplayEditor}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px] ui-btn-tactile active:scale-95 whitespace-nowrap ${
                  isDark
                    ? 'bg-violet-900/45 border-violet-500/50 text-violet-200 hover:bg-violet-900/65'
                    : 'bg-violet-50 border-violet-300 text-violet-900 hover:bg-violet-100'
                }`}
              >
                <Film className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.replayEditor}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onReplaySeed}
              className={`py-2.5 px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer min-h-[40px] ui-btn-tactile active:scale-95 whitespace-nowrap ${
                isDark
                  ? 'border-slate-600 bg-slate-800/50 hover:bg-slate-800'
                  : 'border-[#e4d5c3] bg-white hover:bg-amber-50'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.replaySeed}</span>
            </button>

            <button
              type="button"
              onClick={onShare}
              className={`py-2.5 px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer min-h-[40px] ui-btn-tactile active:scale-95 whitespace-nowrap ${
                isDark
                  ? 'border-slate-600 bg-slate-800/50 hover:bg-slate-800'
                  : 'border-[#e4d5c3] bg-white hover:bg-amber-50'
              }`}
            >
              {copiedToast ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="truncate">{t.copiedToast}</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t.shareScore}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onDownloadPostcard}
              className={`py-2.5 px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer min-h-[40px] ui-btn-tactile active:scale-95 whitespace-nowrap ${
                isDark
                  ? 'border-slate-600 bg-slate-800/50 hover:bg-slate-800'
                  : 'border-[#e4d5c3] bg-white hover:bg-amber-50'
              }`}
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.downloadPostcard}</span>
            </button>
          </div>
          {mode === 'paused' && onFastTravelSeed && progress.unlockedSeeds.length > 0 && (
            <div
              className={`p-2.5 rounded-2xl border-2 text-left ${
                isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-[#fffaf0] border-[#e8d7c3]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
                <span className="font-display flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-sky-500" />
                  <span>{t.fastTravelTitle}</span>
                </span>
                <span
                  className={`font-mono-nums text-[10px] px-1.5 py-0.5 rounded ${
                    hud.runScore >= 500
                      ? 'bg-emerald-500/20 text-emerald-500'
                      : 'bg-amber-500/20 text-amber-500'
                  }`}
                >
                  {hud.runScore >= 500 ? 'Unlocked' : `${hud.runScore}/500`}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto cozy-scroll">
                {progress.unlockedSeeds.map((seed) => {
                  const canTravel = hud.runScore >= 500 && seed !== hud.seed;
                  return (
                    <button
                      key={seed}
                      type="button"
                      disabled={!canTravel}
                      onClick={() => onFastTravelSeed(seed)}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-mono-nums font-bold transition-all ${
                        seed === hud.seed
                          ? 'bg-sky-500/20 border-sky-400 text-sky-500'
                          : canTravel
                          ? 'bg-sky-500 border-sky-700 text-white hover:brightness-105 cursor-pointer'
                          : 'opacity-45 border-slate-400/40 cursor-not-allowed'
                      }`}
                    >
                      {seed}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {postcardUrl && (
            <div className="mt-3 p-2 rounded-2xl bg-white border-2 border-[#e6d5c2] shadow-md">
              <img
                src={postcardUrl}
                alt={hud.neighborhoodName}
                className="w-full h-32 object-cover rounded-xl"
              />
              <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] font-bold text-slate-700">
                <span className="font-display">{hud.neighborhoodName}</span>
                <span className="font-mono-nums text-rose-500">
                  {hud.runScore.toLocaleString()} pts
                </span>
              </div>
            </div>
          )}

          {mode === 'victory' && clearedTimeline && clearedTimeline.length >= 2 && (
            <div
              className={`mt-3 p-2.5 rounded-2xl border-2 text-left ${
                isDark ? 'bg-slate-900/75 border-slate-700' : 'bg-white border-[#eadfd2]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className="font-display">Snow Cleared Over Time</span>
                <span className="font-mono-nums text-sky-500">
                  {clearedTimeline[clearedTimeline.length - 1]?.t ?? 0}s shift
                </span>
              </div>
              <div className="w-full h-28">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={clearedTimeline} margin={{ top: 4, right: 6, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="snowClearedGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.55} />
                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.05} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.14)'}
                    />
                    <XAxis
                      dataKey="t"
                      tick={{ fontSize: 10, fill: isDark ? '#cbd5e1' : '#475569' }}
                      unit="s"
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 10, fill: isDark ? '#cbd5e1' : '#475569' }}
                      unit="%"
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#0f172a' : '#fffdf8',
                        borderColor: isDark ? '#334155' : '#e2d5c4',
                        borderRadius: '10px',
                        fontSize: '11px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="pct"
                      name="Cleared %"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      fill="url(#snowClearedGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Photo Mode Overlay (Free 3D Camera Pan/Orbit + DOF Vignette + UI Toggle)   */
/* -------------------------------------------------------------------------- */

const PHOTO_FILTER_OPTIONS: Array<{ id: PhotoFilterId; label: string }> = [
  { id: 'none', label: 'Natural HD' },
  { id: 'warm_sepia', label: 'Warm Sepia' },
  { id: 'cold_arctic', label: 'Cold Arctic' },
  { id: 'vintage_polaroid', label: 'Vintage Polaroid' },
];

interface PhotoModeOverlayProps {
  t: Translations;
  isDark: boolean;
  photoFilter: PhotoFilterId;
  onChangeFilter: (filter: PhotoFilterId) => void;
  onPan: (dx: number, dz: number) => void;
  onOrbit: (dYaw: number, dPitch: number) => void;
  onZoom: (delta: number) => void;
  onReset: () => void;
  onSnapPhoto: () => void;
  onExit: () => void;
}

export const PhotoModeOverlay: React.FC<PhotoModeOverlayProps> = ({
  t,
  isDark,
  photoFilter,
  onChangeFilter,
  onPan,
  onOrbit,
  onZoom,
  onReset,
  onSnapPhoto,
  onExit,
}) => {
  const [uiVisible, setUiVisible] = useState(true);
  const [dofBlur, setDofBlur] = useState(0);
  const dragRef = useRef<{ active: boolean; x: number; y: number; button: number }>({
    active: false,
    x: 0,
    y: 0,
    button: 0,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyU') {
        setUiVisible((v) => !v);
      } else if (e.code === 'Escape') {
        onExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit]);

  const panelClass = isDark
    ? 'bg-[#1a2038]/95 border-2 border-[#3c4976] border-b-4 text-slate-100 shadow-xl'
    : 'bg-[#fffdf8]/95 border-2 border-[#e6d5c2] border-b-4 text-slate-800 shadow-xl';

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-auto select-none"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button, input')) return;
        dragRef.current = { active: true, x: e.clientX, y: e.clientY, button: e.button };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.x;
        const dy = e.clientY - dragRef.current.y;
        dragRef.current.x = e.clientX;
        dragRef.current.y = e.clientY;
        if (e.shiftKey || dragRef.current.button === 2) {
          onOrbit(-dx * 0.008, dy * 0.006);
        } else {
          onPan(-dx * 0.04, -dy * 0.04);
        }
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
    >
      {/* Soft Lens DOF Vignette Frame (no CSS backdrop-filter over canvas) */}
      {dofBlur > 0 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 ${Math.round(dofBlur * 28)}px ${Math.round(
              dofBlur * 10
            )}px rgba(255, 255, 255, ${Math.min(0.45, dofBlur * 0.09)})`,
          }}
        />
      )}

      {/* Always-accessible minimal unhide button when UI overlay is toggled off */}
      {!uiVisible ? (
        <div className="fixed top-4 right-4 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={() => setUiVisible(true)}
            className={`px-3 py-2 rounded-2xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${panelClass}`}
          >
            <Eye className="w-4 h-4 text-sky-500" />
            <span>{t.toggleUiLabel}</span>
          </button>
        </div>
      ) : (
        <div className="fixed inset-0 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pointer-events-auto">
            <div className={`px-4 py-2 rounded-2xl flex items-center gap-2.5 text-xs ${panelClass}`}>
              <Camera className="w-4 h-4 text-sky-500 shrink-0" />
              <div>
                <div className="font-display font-bold text-sm">{t.photoMode}</div>
                <div className="text-[11px] opacity-75 font-medium">{t.photoModeHint}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setUiVisible(false)}
                className={`px-3 py-2 rounded-2xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${panelClass}`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>{t.toggleUiLabel}</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className={`px-3 py-2 rounded-2xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${panelClass}`}
              >
                <X className="w-3.5 h-3.5 text-rose-500" />
                <span>{t.exitPhotoMode}</span>
              </button>
            </div>
          </div>

          {/* Bottom Photo Studio Controls */}
          <div className="flex flex-wrap items-end justify-center gap-3 pointer-events-auto">
            <div className={`p-3 rounded-3xl flex flex-wrap items-center gap-3 text-xs ${panelClass}`}>
              {/* D-Pad Pan */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onPan(-2, 2)}
                  className="p-2 rounded-xl border border-slate-500/30 hover:bg-sky-500/15 cursor-pointer"
                  aria-label="Pan left"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onPan(-2, -2)}
                  className="p-2 rounded-xl border border-slate-500/30 hover:bg-sky-500/15 cursor-pointer"
                  aria-label="Pan up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onPan(2, 2)}
                  className="p-2 rounded-xl border border-slate-500/30 hover:bg-sky-500/15 cursor-pointer"
                  aria-label="Pan down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onPan(2, -2)}
                  className="p-2 rounded-xl border border-slate-500/30 hover:bg-sky-500/15 cursor-pointer"
                  aria-label="Pan right"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Orbit & Zoom */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOrbit(-0.22, 0)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-500/30 hover:bg-sky-500/15 font-bold cursor-pointer"
                >
                  ⟲ Orbit
                </button>
                <button
                  type="button"
                  onClick={() => onOrbit(0.22, 0)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-500/30 hover:bg-sky-500/15 font-bold cursor-pointer"
                >
                  Orbit ⟳
                </button>
                <button
                  type="button"
                  onClick={() => onZoom(0.15)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-500/30 hover:bg-sky-500/15 font-bold cursor-pointer"
                >
                  Zoom+
                </button>
                <button
                  type="button"
                  onClick={() => onZoom(-0.15)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-500/30 hover:bg-sky-500/15 font-bold cursor-pointer"
                >
                  Zoom-
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-500/30 hover:bg-sky-500/15 font-bold cursor-pointer"
                >
                  Reset
                </button>
              </div>

              {/* Soft Lens / Blur DOF */}
              <label className="flex items-center gap-2 font-bold">
                <span>{t.blurDofLabel}</span>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.5}
                  value={dofBlur}
                  onChange={(e) => setDofBlur(Number(e.target.value))}
                  className="w-24 accent-sky-500 cursor-pointer"
                />
              </label>

              {/* Post-Processing Lens Filters */}
              <div className="flex flex-wrap items-center gap-1">
                {PHOTO_FILTER_OPTIONS.map((opt) => {
                  const active = photoFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeFilter(opt.id)}
                      className={`px-2 py-1 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                        active
                          ? 'bg-sky-500 border-sky-400 text-white'
                          : 'border-slate-500/30 hover:bg-sky-500/15'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Capture Photo */}
              <button
                type="button"
                onClick={onSnapPhoto}
                className="px-4 py-2 rounded-2xl font-display font-bold text-white bg-gradient-to-b from-[#ff8f85] to-[#e96a60] border-2 border-[#b9453c] border-b-4 hover:brightness-105 active:translate-y-0.5 active:border-b-2 flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t.capturePhoto}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Ghost Highlight Replay Editor Modal                                        */
/* -------------------------------------------------------------------------- */

interface ReplayEditorModalProps {
  t: Translations;
  isDark: boolean;
  ghost: GhostRecording;
  onStartPlayback: (startSec: number, endSec: number, speed: number) => void;
  onUpdatePlayback: (startSec: number, endSec: number, speed: number, playing: boolean) => void;
  onSeek: (tSec: number) => void;
  onStartCaptureStream: (fps: number) => MediaStream;
  onSnapFrame: () => string | undefined;
  onClose: () => void;
}

export const ReplayEditorModal: React.FC<ReplayEditorModalProps> = ({
  t,
  isDark,
  ghost,
  onStartPlayback,
  onUpdatePlayback,
  onSeek,
  onStartCaptureStream,
  onSnapFrame,
  onClose,
}) => {
  const maxT = useMemo(() => {
    const last = ghost.frames[ghost.frames.length - 1]?.t ?? ghost.durationSec;
    return Math.max(2, Number(last.toFixed(1)));
  }, [ghost]);

  // Detect peak clearing/speed segment automatically
  const defaultWindow = useMemo(() => {
    if (ghost.frames.length < 4) return { start: 0, end: maxT };
    let bestStart = 0;
    let bestDist = -1;
    for (let i = 0; i < ghost.frames.length - 2; i++) {
      const f0 = ghost.frames[i];
      let j = i;
      let dist = 0;
      while (j < ghost.frames.length - 1 && ghost.frames[j].t - f0.t <= 8) {
        dist += Math.hypot(
          ghost.frames[j + 1].x - ghost.frames[j].x,
          ghost.frames[j + 1].z - ghost.frames[j].z
        );
        j++;
      }
      if (dist > bestDist) {
        bestDist = dist;
        bestStart = f0.t;
      }
    }
    const start = Number(bestStart.toFixed(1));
    const end = Number(Math.min(maxT, start + 8).toFixed(1));
    return { start, end: Math.max(start + 1, end) };
  }, [ghost.frames, maxT]);

  const [startSec, setStartSec] = useState(defaultWindow.start);
  const [endSec, setEndSec] = useState(defaultWindow.end);
  const [speed, setSpeed] = useState<number>(1);
  const [playing, setPlaying] = useState(true);
  const [recording, setRecording] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    onStartPlayback(startSec, endSec, speed);
    return () => {
      // Close handled explicitly
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncChanges = (s: number, e: number, sp: number, pl: boolean) => {
    setStartSec(s);
    setEndSec(e);
    setSpeed(sp);
    setPlaying(pl);
    onUpdatePlayback(s, e, sp, pl);
  };

  const handleExportClip = () => {
    if (recording) return;
    setRecording(true);
    setStatusMsg('Recording highlight clip...');
    syncChanges(startSec, endSec, speed, true);
    onSeek(startSec);

    const clipDurationMs = Math.min(10000, Math.max(1500, ((endSec - startSec) / speed) * 1000));

    try {
      const stream = onStartCaptureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';

      if (!mimeType || typeof MediaRecorder === 'undefined') {
        throw new Error('MediaRecorder unavailable');
      }

      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `snowdrift-highlight-${ghost.seed}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setRecording(false);
        setStatusMsg('Highlight clip downloaded (.webm)!');
      };

      recorder.start();
      window.setTimeout(() => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      }, clipDurationMs);
    } catch {
      // Fallback: save high-res highlight PNG frame
      const snap = onSnapFrame();
      if (snap) {
        const a = document.createElement('a');
        a.href = snap;
        a.download = `snowdrift-highlight-${ghost.seed}.png`;
        a.click();
      }
      setRecording(false);
      setStatusMsg('Saved highlight snapshot (.png)!');
    }
  };

  const cardClass = isDark
    ? 'bg-[#1a2038]/95 border-2 border-[#3c4976] border-b-[6px] text-slate-100 shadow-2xl'
    : 'bg-[#fffdf8]/95 border-2 border-[#e6d5c2] border-b-[6px] text-slate-800 shadow-2xl';

  return (
    <div className="fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 pointer-events-none">
      <div className={`pointer-events-auto w-full max-w-xl rounded-3xl p-4 space-y-3 ${cardClass}`}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold flex items-center gap-2">
              <Film className="w-4 h-4 text-violet-500" />
              {t.replayEditor} · {ghost.seed}
            </h3>
            <p className="text-[11px] opacity-75 font-medium">{t.replayEditorDesc}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-500/15 cursor-pointer"
            aria-label="Close replay editor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Trim Start & End Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
          <label className="space-y-1">
            <div className="flex justify-between font-mono-nums">
              <span>Trim Start</span>
              <span className="text-sky-500">{startSec.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0.5, endSec - 1)}
              step={0.5}
              value={startSec}
              onChange={(e) => {
                const s = Number(e.target.value);
                syncChanges(s, endSec, speed, playing);
                onSeek(s);
              }}
              className="w-full accent-sky-500 cursor-pointer"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between font-mono-nums">
              <span>Trim End</span>
              <span className="text-rose-500">{endSec.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={Math.min(maxT, startSec + 1)}
              max={maxT}
              step={0.5}
              value={endSec}
              onChange={(e) => {
                const en = Number(e.target.value);
                syncChanges(startSec, en, speed, playing);
              }}
              className="w-full accent-rose-500 cursor-pointer"
            />
          </label>
        </div>

        {/* Playback Controls + Speed + Export */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => syncChanges(startSec, endSec, speed, !playing)}
              className="px-3 py-1.5 rounded-xl bg-sky-500 border-2 border-sky-700 border-b-4 text-white font-bold flex items-center gap-1 cursor-pointer active:translate-y-0.5 active:border-b-2"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{playing ? 'Pause' : 'Preview'}</span>
            </button>

            {[0.5, 1, 2].map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => syncChanges(startSec, endSec, sp, playing)}
                className={`px-2.5 py-1.5 rounded-xl border-2 font-mono-nums font-bold cursor-pointer ${
                  speed === sp
                    ? 'bg-violet-500/20 border-violet-400 text-violet-500'
                    : 'border-slate-500/30 opacity-75 hover:opacity-100'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={recording}
            onClick={handleExportClip}
            className="px-4 py-1.5 rounded-xl font-display font-bold text-white bg-gradient-to-b from-[#ff8f85] to-[#e96a60] border-2 border-[#b9453c] border-b-4 hover:brightness-105 disabled:opacity-60 flex items-center gap-1.5 cursor-pointer active:translate-y-0.5 active:border-b-2"
          >
            <Video className="w-3.5 h-3.5" />
            <span>{recording ? 'Recording...' : t.exportHighlightClip}</span>
          </button>
        </div>

        {statusMsg && (
          <div className="text-[11px] font-bold text-emerald-500 text-center">{statusMsg}</div>
        )}
      </div>
    </div>
  );
};

interface OfflineRewardModalProps {
  t: Translations;
  isDark: boolean;
  offlineMinutes: number;
  rewardFlakes: number;
  onClaim: () => void;
}

export const OfflineRewardModal: React.FC<OfflineRewardModalProps> = ({
  t,
  isDark,
  offlineMinutes,
  rewardFlakes,
  onClaim,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-auto flex items-center justify-center p-4 bg-slate-950/45">
      <div
        className={`w-full max-w-sm rounded-[2rem] border-[3px] border-b-[7px] p-6 text-center shadow-2xl ${
          isDark
            ? 'bg-[#1a2038] border-[#3c4976] text-slate-100'
            : 'bg-[#fffdf8] border-[#e6d5c2] text-slate-800'
        }`}
      >
        <div className="text-3xl mb-2">❄️</div>
        <h2 className="font-display text-xl font-bold">{t.welcomeBackTitle}</h2>
        <p className="text-xs opacity-80 mt-1.5 leading-relaxed font-medium">
          {t.welcomeBackDesc}
        </p>
        <div
          className={`mt-4 py-3 px-4 rounded-2xl border-2 font-mono-nums ${
            isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-sky-50 border-sky-200'
          }`}
        >
          <div className="text-[11px] opacity-70 font-bold">{offlineMinutes}m away</div>
          <div className="text-2xl font-bold text-sky-500 mt-0.5">
            +{rewardFlakes.toLocaleString()} ❄️
          </div>
        </div>

        <button
          type="button"
          onClick={onClaim}
          className="mt-5 w-full py-3 rounded-2xl font-display font-bold text-white bg-gradient-to-b from-[#ff8f85] to-[#e96a60] border-2 border-[#b9453c] border-b-[5px] hover:brightness-105 active:translate-y-0.5 active:border-b-2 cursor-pointer"
        >
          {t.claimReward}
        </button>
      </div>
    </div>
  );
};
