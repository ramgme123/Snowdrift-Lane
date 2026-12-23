import React from 'react';
import { CheckCircle2, Target } from 'lucide-react';
import { Translations } from '../i18n/translations';
import { DailyMission } from '../types/game';

interface MissionProgressBarProps {
  missions: DailyMission[];
  t: Translations;
}

export const MissionProgressBar: React.FC<MissionProgressBarProps> = ({ missions, t }) => {
  if (!missions || missions.length === 0) return null;

  // Prioritize active/incomplete missions first, keeping HUD ultra-compact (max 2 bars visible)
  const prioritized = [...missions]
    .sort((a, b) => Number(a.claimed) - Number(b.claimed))
    .slice(0, 2);

  return (
    <div
      className="pointer-events-none px-2 py-1.5 rounded-lg bg-slate-900/70 border border-slate-400/30 text-white shadow-md space-y-1"
      aria-label={t.missions}
    >
      <div className="flex items-center justify-between gap-1 text-[9px] font-bold uppercase tracking-wider text-sky-200">
        <span className="flex items-center gap-1">
          <Target className="w-2.5 h-2.5 text-amber-300 shrink-0" />
          <span>{t.missions}</span>
        </span>
        <span className="font-mono-nums text-amber-300">
          {missions.filter((m) => m.progress >= m.target).length}/{missions.length}
        </span>
      </div>

      {prioritized.map((m) => {
        const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
        const done = m.progress >= m.target;
        const label = (t[m.titleKey as keyof Translations] as string) || m.titleKey;
        const unit = m.unitLabel === 'm³' ? ' m³' : '';

        return (
          <div key={m.id} className="space-y-0.5">
            <div className="flex items-center justify-between gap-1.5 text-[9px] font-semibold leading-tight">
              <span className="truncate flex items-center gap-1 text-slate-100">
                {done && <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" />}
                <span className="truncate">{label}</span>
              </span>
              <span className="font-mono-nums shrink-0 text-[9px] text-slate-200">
                {Math.min(m.progress, m.target)}/{m.target}{unit}
              </span>
            </div>
            <div className="h-1 w-full rounded-full bg-slate-950/85 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  done
                    ? 'bg-emerald-400'
                    : 'bg-gradient-to-r from-sky-400 to-amber-300'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
