import React from 'react';
import { Award, CheckCircle2, Flame, Gift, Sparkles, X } from 'lucide-react';
import { Translations } from '../i18n/translations';
import { PlayerProgress } from '../types/game';
import { YukiAvatar } from './AnimeMascotSprites';

interface DailyLoginModalProps {
  t: Translations;
  progress: PlayerProgress;
  open: boolean;
  onClose: () => void;
  onClaimDay: (dayNum: number) => void;
}

export const DAILY_REWARDS = [
  { day: 1, flakes: 50, badge: '❄️' },
  { day: 2, flakes: 90, badge: '☕' },
  { day: 3, flakes: 140, badge: '⛄' },
  { day: 4, flakes: 200, badge: '🎁' },
  { day: 5, flakes: 280, badge: '✨' },
  { day: 6, flakes: 380, badge: '💎' },
  { day: 7, flakes: 550, badge: '👑' },
];

export const DailyLoginModal: React.FC<DailyLoginModalProps> = ({
  t,
  progress,
  open,
  onClose,
  onClaimDay,
}) => {
  if (!open) return null;
  const isDark = progress.darkMode;
  const claimedCount = Math.min(7, progress.dailyLoginClaimedDays || 0);
  const nextClaimDay = claimedCount + 1;

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center p-4 bg-slate-950/70">
      <div
        className={`w-full max-w-lg rounded-3xl p-6 border-4 shadow-2xl ${
          isDark
            ? 'bg-[#1a2038] border-slate-700 text-slate-100'
            : 'bg-[#FFFDF9] border-[#e8d7c3] text-slate-800'
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <YukiAvatar className="w-11 h-11 shrink-0" mood="excited" />
            <div>
              <h2 className="font-display text-xl font-bold flex items-center gap-2">
                <Flame className="w-5 h-5 text-amber-500 fill-amber-400" />
                {t.dailyChallengeTitle || '7-Day Winter Login Streak'}
              </h2>
              <p className="text-xs opacity-75 font-medium">
                Open Snowdrift Lane daily for escalating snowflake bonuses!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-500/20 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
          {DAILY_REWARDS.map((rew) => {
            const isClaimed = rew.day <= claimedCount;
            const isToday = rew.day === nextClaimDay;
            return (
              <div
                key={rew.day}
                className={`p-3 rounded-2xl border-2 flex flex-col items-center justify-between text-center gap-2 ${
                  isClaimed
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-600 dark:text-emerald-300 opacity-85'
                    : isToday
                    ? 'bg-amber-400/20 border-amber-400 ring-2 ring-amber-400/60 scale-105 shadow-md'
                    : isDark
                    ? 'bg-slate-800/60 border-slate-700 opacity-60'
                    : 'bg-white border-[#eadfd2] opacity-60'
                }`}
              >
                <div className="text-[11px] font-bold font-mono-nums">Day {rew.day}</div>
                <div className="text-2xl">{rew.badge}</div>
                <div className="font-mono-nums font-bold text-xs text-sky-500">
                  +{rew.flakes} ❄️
                </div>
                {isClaimed ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-500">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Claimed
                  </span>
                ) : isToday ? (
                  <button
                    type="button"
                    onClick={() => onClaimDay(rew.day)}
                    className="w-full py-1.5 px-2 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 to-rose-400 border-2 border-amber-700 text-white shadow hover:brightness-105 active:scale-95 transition cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    Claim
                  </button>
                ) : (
                  <span className="text-[10px] opacity-60 font-medium">Locked</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-500/15">
          <div className="text-xs opacity-75 font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>Day {nextClaimDay} of 7 ready to claim</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-sky-500 border-2 border-sky-700 border-b-4 text-white hover:brightness-105 active:translate-y-0.5 active:border-b-2 cursor-pointer"
          >
            Got It!
          </button>
        </div>
      </div>
    </div>
  );
};
