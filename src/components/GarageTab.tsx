import React from 'react';
import { Check, Lock, Sparkles, Truck, Zap } from 'lucide-react';
import { Translations } from '../i18n/translations';
import {
  PlayerProgress,
  SNOW_TRAIL_CATALOG,
  TRUCK_PALETTE,
  TruckColor,
} from '../types/game';
import { RenMechanicAvatar, ThemeWorldBadge } from './AnimeMascotSprites';
import { getUpgradeCost, UpgradeField } from '../utils/upgrades';
import { SnowTrailPreview } from './SnowTrailPreview';

interface GarageTabProps {
  t: Translations;
  progress: PlayerProgress;
  onBuyUpgrade: (field: UpgradeField) => void;
  onSelectColor: (color: TruckColor) => void;
  onSelectTrail: (trail: string) => void;
  onOpenRewardedAd: (kind: 'flakes' | 'surge') => void;
}

export const GarageTab: React.FC<GarageTabProps> = ({
  t,
  progress,
  onBuyUpgrade,
  onSelectColor,
  onSelectTrail,
  onOpenRewardedAd,
}) => {
  const isDark = progress.darkMode;
  const currentPal = TRUCK_PALETTE[progress.truckColor] || TRUCK_PALETTE.coral;
  const currentTrail = progress.snowTrail || 'classic_white';
  const unlockedTrails = progress.unlockedTrails || ['classic_white'];

  const upgradeFields: Array<{
    field: UpgradeField;
    label: string;
    desc: string;
    statVal: string;
    max: number;
  }> = [
    {
      field: 'bladeLevel',
      label: t.upgradeBlade || 'Blade Width & Clearing',
      desc: t.upgradeBladeDesc || 'Wider clearing radius per sweep',
      statVal: `${(2.2 + progress.bladeLevel * 0.28).toFixed(1)}m sweep`,
      max: 10,
    },
    {
      field: 'speedLevel',
      label: t.upgradeSpeed || 'Engine Speed & Torque',
      desc: t.upgradeSpeedDesc || 'Maximum driving velocity & acceleration',
      statVal: `${(7.5 + progress.speedLevel * 0.65).toFixed(1)} km/h`,
      max: 10,
    },
    {
      field: 'magnetLevel',
      label: t.upgradeMagnet || 'Flake Magnet Radius',
      desc: t.upgradeMagnetDesc || 'Attracts distant snowflakes & gold chimes',
      statVal: `${(3.0 + progress.magnetLevel * 0.45).toFixed(1)}m radius`,
      max: 10,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header & Snowflake Balance */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <RenMechanicAvatar className="w-11 h-11 shrink-0" />
          <div>
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <Truck className="w-4 h-4 text-rose-500" />
              Snowplow Garage & Workshop
            </h3>
            <ThemeWorldBadge theme={progress.worldTheme} size="sm" />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenRewardedAd('flakes')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 to-rose-400 border-2 border-amber-700 text-white shadow hover:brightness-105 active:scale-95 transition cursor-pointer flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>+150 ❄️ Ad</span>
          </button>
          <div className="font-mono-nums font-bold text-xs px-3 py-1.5 rounded-xl bg-sky-500/15 text-sky-500">
            ❄️ {progress.snowflakes.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Interactive Upgrade Nodes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {upgradeFields.map((item) => {
          const lvl = progress[item.field];
          const isMax = lvl >= item.max;
          const cost = getUpgradeCost(item.field, lvl);
          const canAfford = !isMax && progress.snowflakes >= cost;

          return (
            <div
              key={item.field}
              className={`p-3.5 rounded-2xl border-2 flex flex-col justify-between gap-3 ${
                isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-white border-[#eadfd2]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="font-display">{item.label}</span>
                  <span className="font-mono-nums text-sky-500">
                    Lv.{lvl}/{item.max}
                  </span>
                </div>
                <div className="mt-1 font-mono-nums text-xs font-bold text-rose-500">
                  {item.statVal}
                </div>
                <p className="text-[11px] opacity-75 mt-1 leading-snug">{item.desc}</p>
              </div>

              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onBuyUpgrade(item.field)}
                className={`w-full py-2 rounded-xl text-xs font-bold font-mono-nums border-2 border-b-4 transition-all active:translate-y-0.5 active:border-b-2 ${
                  isMax
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-500 cursor-default'
                    : canAfford
                    ? 'bg-[#ff8b80] border-[#b9453c] text-white hover:brightness-105 cursor-pointer'
                    : 'bg-slate-500/15 border-slate-400/30 opacity-55 cursor-not-allowed'
                }`}
              >
                {isMax ? 'MAXED' : `❄️ ${cost.toLocaleString()}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Truck Paint Finish & Snow Trails Cosmetic Category */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-500/15">
        {/* Paint Finishes */}
        <div
          className={`p-3 rounded-2xl border-2 space-y-2.5 ${
            isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-[#eadfd2]'
          }`}
        >
          <div className="text-xs font-bold flex items-center justify-between">
            <span>{t.truckFinish || 'Truck Body Paint'}</span>
            <span className="text-[11px] text-sky-500">{currentPal.label}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(TRUCK_PALETTE) as TruckColor[]).map((cKey) => {
              const pal = TRUCK_PALETTE[cKey];
              const selected = progress.truckColor === cKey;
              return (
                <button
                  key={cKey}
                  type="button"
                  onClick={() => onSelectColor(cKey)}
                  title={pal.label}
                  className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                    selected ? 'scale-110 border-sky-400 ring-2 ring-sky-300' : 'border-black/20'
                  }`}
                  style={{ backgroundColor: pal.body }}
                  aria-label={pal.label}
                />
              );
            })}
          </div>
        </div>

        {/* Snow Trails Cosmetic Category */}
        <div
          className={`p-3 rounded-2xl border-2 space-y-2 ${
            isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-[#eadfd2]'
          }`}
        >
          <div className="text-xs font-bold flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>{t.snowTrailsLabel || 'Snow Trails'}</span>
            </span>
            <span className="text-[10px] opacity-70 font-mono-nums">
              {unlockedTrails.length}/{SNOW_TRAIL_CATALOG.length} Unlocked
            </span>
          </div>
          <SnowTrailPreview
            snowTrail={currentTrail}
            truckColor={progress.truckColor}
            snowflakes={progress.snowflakes}
            isDark={isDark}
          />
          <div className="grid grid-cols-1 gap-1.5">
            {SNOW_TRAIL_CATALOG.map((trail) => {
              const unlocked = trail.cost === 0 || unlockedTrails.includes(trail.id);
              const active = currentTrail === trail.id;
              const canAfford = progress.snowflakes >= trail.cost;
              return (
                <button
                  key={trail.id}
                  type="button"
                  disabled={!unlocked && !canAfford}
                  onClick={() => onSelectTrail(trail.id)}
                  className={`px-2.5 py-2 rounded-xl border-2 text-left text-xs font-bold flex items-center justify-between gap-2 transition ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-sky-500 cursor-default'
                      : unlocked
                      ? isDark
                        ? 'border-slate-700 hover:bg-slate-800 cursor-pointer'
                        : 'border-[#eadfd2] hover:bg-amber-50 cursor-pointer'
                      : canAfford
                      ? 'border-rose-400/70 bg-rose-500/10 hover:bg-rose-500/20 cursor-pointer'
                      : 'border-slate-500/25 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                      style={{ background: trail.previewCss }}
                    />
                    <span className="shrink-0">{trail.badge}</span>
                    <div className="min-w-0">
                      <div className="truncate leading-tight">{trail.label}</div>
                      <div className="text-[10px] opacity-70 font-normal truncate">
                        {trail.desc}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-mono-nums">
                    {active ? (
                      <span className="inline-flex items-center gap-0.5 text-sky-500">
                        <Check className="w-3 h-3" />
                        {t.equippedLabel || 'EQUIPPED'}
                      </span>
                    ) : unlocked ? (
                      <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-500">
                        {t.equipLabel || 'Equip'}
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg ${
                          canAfford
                            ? 'bg-rose-500 text-white'
                            : 'bg-slate-500/20 text-slate-400'
                        }`}
                      >
                        <Lock className="w-2.5 h-2.5" />
                        ❄️ {trail.cost}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
