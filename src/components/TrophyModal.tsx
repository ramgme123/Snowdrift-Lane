import React, { useEffect } from 'react';
import { Award, Flame, Trophy, X } from 'lucide-react';
import { PlayerProgress } from '../types/game';

interface TrophyModalProps {
  progress: PlayerProgress;
  onClose: () => void;
}

interface TrophyDef {
  id: string;
  badge: string;
  title: string;
  current: number;
  target: number;
}

export const TrophyModal: React.FC<TrophyModalProps> = ({ progress, onClose }) => {
  const isDark = progress.darkMode;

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

  const trophies: TrophyDef[] = [
    { id: 'first_clear', badge: '🏁', title: 'First Clear', current: progress.levelsCompleted, target: 1 },
    { id: 'town_hero', badge: '🏘️', title: 'Town Hero', current: progress.levelsCompleted, target: 5 },
    { id: 'combo_spark', badge: '⚡', title: 'Combo x8', current: progress.highestCombo, target: 8 },
    { id: 'crate_hunter', badge: '📦', title: 'Crate Hunter', current: progress.cratesCollected ?? 0, target: 5 },
    { id: 'gate_racer', badge: '🌟', title: 'Gate Racer', current: progress.gatesPassed ?? 0, target: 5 },
    { id: 'air_captain', badge: '🛫', title: 'Ramp Jumper', current: progress.rampsJumped ?? 0, target: 5 },
    { id: 'boss_breaker', badge: '💎', title: 'Boss Breaker', current: progress.bossesCleared ?? 0, target: 3 },
    { id: 'coin_collector', badge: '🪙', title: 'Coin Chainer', current: progress.coinsCollected ?? 0, target: 30 },
    { id: 'gift_finder', badge: '🎁', title: 'Gift Finder', current: progress.giftsOpened, target: 5 },
    { id: 'flake_banker', badge: '❄️', title: 'Flake Collector', current: progress.snowflakes, target: 1000 },
    { id: 'spin_regular', badge: '🎡', title: 'Spin Streak', current: progress.spinStreakDays ?? 0, target: 3 },
  ];

  const unlockedCount = trophies.filter((t) => t.current >= t.target).length;
  const totalStars = Object.values(progress.levelStars ?? {}).reduce((a, b) => a + b, 0);

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-auto flex items-center justify-center p-3 sm:p-5 bg-slate-950/65"
      role="dialog"
      aria-modal="true"
      aria-label="Trophies and Streaks"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-2xl max-h-[86vh] overflow-y-auto cozy-scroll rounded-3xl border-2 shadow-2xl p-4 sm:p-5 space-y-4 ${
          isDark
            ? 'bg-[#0f172a] border-amber-400/50 text-white'
            : 'bg-[#fffdf8] border-[#dccab4] text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-500/20">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold leading-tight">Trophies &amp; Streaks</h2>
              <p className="text-xs font-mono-nums opacity-80">
                {unlockedCount}/{trophies.length} Earned · {totalStars} Stars
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Trophies"
            className={`p-2 rounded-xl border cursor-pointer ui-btn-tactile active:scale-95 ${
              isDark
                ? 'bg-slate-800 border-slate-600 hover:bg-slate-700'
                : 'bg-white border-[#dccab4] hover:bg-amber-50'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div
            className={`p-3 rounded-2xl border-2 flex items-center gap-3 ${
              isDark ? 'bg-slate-800/85 border-orange-400/40' : 'bg-orange-50 border-orange-200'
            }`}
          >
            <Flame className="w-7 h-7 text-orange-500 shrink-0" />
            <div>
              <div className="font-mono-nums text-xl font-bold leading-none">
                {progress.streakDays}d
              </div>
              <div className="text-[11px] font-bold opacity-75 mt-0.5">Play Streak</div>
            </div>
          </div>

          <div
            className={`p-3 rounded-2xl border-2 flex items-center gap-3 ${
              isDark ? 'bg-slate-800/85 border-amber-400/40' : 'bg-amber-50 border-amber-200'
            }`}
          >
            <Award className="w-7 h-7 text-amber-500 shrink-0" />
            <div>
              <div className="font-mono-nums text-xl font-bold leading-none">
                {progress.spinStreakDays ?? 0}d
              </div>
              <div className="text-[11px] font-bold opacity-75 mt-0.5">Spin Streak</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {trophies.map((tr) => {
            const done = tr.current >= tr.target;
            const pct = Math.min(100, Math.round((tr.current / tr.target) * 100));
            return (
              <div
                key={tr.id}
                className={`p-3 rounded-2xl border-2 flex flex-col gap-2 ${
                  done
                    ? isDark
                      ? 'bg-amber-500/15 border-amber-400/70'
                      : 'bg-amber-50 border-amber-400'
                    : isDark
                    ? 'bg-slate-800/70 border-slate-700'
                    : 'bg-white border-[#e5d8c6]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-2xl leading-none ${done ? '' : 'grayscale opacity-50'}`}>
                    {tr.badge}
                  </span>
                  <span
                    className={`font-mono-nums text-[10px] font-bold px-1.5 py-0.5 rounded-lg ${
                      done ? 'bg-emerald-500 text-white' : 'bg-slate-500/15 opacity-75'
                    }`}
                  >
                    {done ? '✓' : `${Math.min(tr.current, tr.target)}/${tr.target}`}
                  </span>
                </div>
                <div className="font-display font-bold text-xs truncate">{tr.title}</div>
                <div className="h-1.5 rounded-full bg-slate-900/20 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      done ? 'bg-amber-400' : 'bg-sky-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
