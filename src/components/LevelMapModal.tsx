import React, { useEffect } from 'react';
import { Lock, Map as MapIcon, Play, Star, X } from 'lucide-react';
import { PlayerProgress, WeatherMode } from '../types/game';

export interface MapStage {
  index: number;
  seed: string;
  label: string;
  weather: WeatherMode;
  badge: string;
}

export const MAP_STAGES: MapStage[] = [
  { index: 1, seed: 'FROST-101', label: 'Frost Lane', weather: 'morning', badge: '❄️' },
  { index: 2, seed: 'PINE-204', label: 'Pine Hollow', weather: 'morning_fog', badge: '🌲' },
  { index: 3, seed: 'COCOA-309', label: 'Cocoa Square', weather: 'flurry', badge: '☕' },
  { index: 4, seed: 'AMBER-412', label: 'Amber Ridge', weather: 'sunset', badge: '🌅' },
  { index: 5, seed: 'AURORA-515', label: 'Aurora Cove', weather: 'aurora', badge: '🌌' },
  { index: 6, seed: 'CEDAR-618', label: 'Cedar Bend', weather: 'morning', badge: '🦌' },
  { index: 7, seed: 'DRIFT-721', label: 'Drift Crossing', weather: 'flurry', badge: '🌬️' },
  { index: 8, seed: 'MAPLE-824', label: 'Maple Terrace', weather: 'sunset', badge: '🏡' },
  { index: 9, seed: 'CRYSTAL-927', label: 'Crystal Run', weather: 'aurora', badge: '💎' },
  { index: 10, seed: 'SUMMIT-1030', label: 'Summit Pass', weather: 'flurry', badge: '⛰️' },
  { index: 11, seed: 'STAR-1133', label: 'Starlight Way', weather: 'aurora', badge: '🌟' },
  { index: 12, seed: 'CROWN-1236', label: 'Crown Peak', weather: 'sunset', badge: '👑' },
];

interface LevelMapModalProps {
  progress: PlayerProgress;
  onClose: () => void;
  onSelectStage: (seed: string, weather: WeatherMode) => void;
}

export const LevelMapModal: React.FC<LevelMapModalProps> = ({
  progress,
  onClose,
  onSelectStage,
}) => {
  const isDark = progress.darkMode;
  const unlockedCount = Math.max(1, Math.min(MAP_STAGES.length, progress.levelsCompleted + 1));
  const totalStars = MAP_STAGES.reduce(
    (sum, st) => sum + (progress.levelStars?.[st.seed] ?? 0),
    0
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-auto flex items-center justify-center p-3 sm:p-5 bg-slate-950/65"
      role="dialog"
      aria-modal="true"
      aria-label="Level Map"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-2xl max-h-[86vh] overflow-y-auto cozy-scroll rounded-3xl border-2 shadow-2xl p-4 sm:p-5 space-y-4 ${
          isDark
            ? 'bg-[#0f172a] border-sky-400/50 text-white'
            : 'bg-[#fffdf8] border-[#dccab4] text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-500/20">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/15 border border-sky-400/50 flex items-center justify-center shrink-0">
              <MapIcon className="w-5 h-5 text-sky-500" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold leading-tight">Trail Map</h2>
              <p className="text-xs font-mono-nums opacity-80 flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>
                  {totalStars} / {MAP_STAGES.length * 3} Stars · {unlockedCount}/{MAP_STAGES.length}{' '}
                  Unlocked
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Trail Map"
            className={`p-2 rounded-xl border cursor-pointer ui-btn-tactile active:scale-95 ${
              isDark
                ? 'bg-slate-800 border-slate-600 hover:bg-slate-700'
                : 'bg-white border-[#dccab4] hover:bg-amber-50'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {MAP_STAGES.map((stage) => {
            const unlocked = stage.index <= unlockedCount;
            const stars = progress.levelStars?.[stage.seed] ?? 0;
            return (
              <button
                key={stage.seed}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  onSelectStage(stage.seed, stage.weather);
                  onClose();
                }}
                className={`p-3 rounded-2xl border-2 text-left transition-all flex flex-col gap-2 ${
                  unlocked
                    ? isDark
                      ? 'bg-slate-800/90 border-sky-400/45 hover:border-sky-300 hover:bg-slate-800 cursor-pointer ui-btn-tactile active:scale-95'
                      : 'bg-white border-[#e2d4c0] hover:border-sky-500 hover:bg-sky-50/60 cursor-pointer ui-btn-tactile active:scale-95'
                    : isDark
                    ? 'bg-slate-900/60 border-slate-800 opacity-55 cursor-not-allowed'
                    : 'bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg leading-none" aria-hidden="true">
                    {unlocked ? stage.badge : ''}
                    {!unlocked && <Lock className="w-4 h-4 text-slate-400" />}
                  </span>
                  <span className="font-mono-nums text-[11px] font-bold px-1.5 py-0.5 rounded-lg bg-sky-500/15 text-sky-400">
                    #{stage.index}
                  </span>
                </div>

                <div className="min-w-0">
                  <div className="font-display font-bold text-sm truncate">{stage.label}</div>
                  <div className="font-mono-nums text-[10px] opacity-65 truncate">{stage.seed}</div>
                </div>

                <div className="flex items-center justify-between pt-0.5">
                  <div className="flex items-center gap-0.5" aria-label={`${stars} of 3 stars`}>
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`w-3.5 h-3.5 ${
                          stars >= n
                            ? 'fill-amber-400 text-amber-400'
                            : isDark
                            ? 'text-slate-600'
                            : 'text-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                  {unlocked && (
                    <span className="w-6 h-6 rounded-lg bg-emerald-500 text-white flex items-center justify-center shadow-sm">
                      <Play className="w-3 h-3 fill-current" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
