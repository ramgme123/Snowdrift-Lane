import React, { useEffect, useState } from 'react';
import { Gift, Play, Sparkles, Volume2, X, Zap } from 'lucide-react';
import { RenMechanicAvatar, SoraCaptainAvatar } from './AnimeMascotSprites';

interface AndroidAdBridge {
  logAdImpression?: (placement: string) => void;
  showRewardedAd?: (kind: string) => void;
  showInterstitialAd?: () => void;
}

function notifyAndroidAd(action: 'impression' | 'rewarded' | 'interstitial', detail = '') {
  try {
    const bridge = (window as unknown as { AndroidBridge?: AndroidAdBridge }).AndroidBridge;
    if (!bridge) return;
    if (action === 'impression') bridge.logAdImpression?.(detail);
    else if (action === 'rewarded') bridge.showRewardedAd?.(detail);
    else if (action === 'interstitial') bridge.showInterstitialAd?.();
  } catch {
    // Web fallback operates cleanly without native WebView bridge
  }
}

interface BannerProps {
  darkMode: boolean;
  worldLabel: string;
  onWatchRewarded: () => void;
}

export const AdMobBannerBar: React.FC<BannerProps> = ({
  darkMode,
  worldLabel,
  onWatchRewarded,
}) => {
  const [slotIdx, setSlotIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSlotIdx((prev) => (prev + 1) % 3);
    }, 9000);
    return () => window.clearInterval(id);
  }, []);

  const promos = [
    {
      sponsor: 'Cocoa Express',
      headline: `Warm Brew Boost for ${worldLabel} Drivers`,
      cta: 'Watch +150 ❄️',
      accent: 'from-rose-400 to-amber-400',
    },
    {
      sponsor: 'Aurora Audio',
      headline: 'Spatial 8D Cozy Beats · Try Headphones Mode',
      cta: 'Earn 2x Surge',
      accent: 'from-violet-500 to-sky-400',
    },
    {
      sponsor: 'SnowPup Garage',
      headline: 'Zero-Cost Sponsor Crate · Instant Flake Drop',
      cta: 'Open Crate',
      accent: 'from-emerald-400 to-teal-500',
    },
  ];
  const promo = promos[slotIdx];

  return (
    <div
      className={`mt-2 flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl border text-[11px] ${
        darkMode
          ? 'bg-slate-900/75 border-slate-700/80 text-slate-200'
          : 'bg-white/75 border-white/80 text-slate-700 shadow-sm'
      }`}
      role="region"
      aria-label="Sponsored reward banner"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider text-white bg-gradient-to-r ${promo.accent} shrink-0`}
        >
          Ad
        </span>
        <span className="font-black truncate">{promo.sponsor}</span>
        <span className="hidden sm:inline opacity-75 truncate">· {promo.headline}</span>
      </div>
      <button
        type="button"
        onClick={onWatchRewarded}
        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-gradient-to-r from-amber-400 to-rose-400 text-white font-black text-[10px] shadow hover:brightness-105 active:scale-95 transition"
      >
        <Play className="w-2.5 h-2.5 fill-current" />
        {promo.cta}
      </button>
    </div>
  );
};

export interface NativeAdCardProps {
  darkMode: boolean;
  placement: 'garage' | 'victory' | 'pause';
  worldLabel: string;
  onAction: () => void;
}

export const AdMobNativeAdCard: React.FC<NativeAdCardProps> = ({
  darkMode,
  placement,
  worldLabel,
  onAction,
}) => {
  useEffect(() => {
    notifyAndroidAd('impression', `native_${placement}`);
  }, [placement]);

  const copy =
    placement === 'victory'
      ? {
          sponsor: 'FrostWorks Partner',
          title: `Double Shift Rewards for ${worldLabel}`,
          body: 'Watch a short partner spot to activate 2x Flake Surge on your next run.',
          cta: 'Activate 2x Surge',
          gradient: 'from-emerald-500 to-sky-500',
        }
      : placement === 'pause'
      ? {
          sponsor: 'SnowPup Express',
          title: 'Mid-Shift Fuel Drop (+150 ❄️)',
          body: 'Grab extra snowflakes before resuming your route with zero interruptions.',
          cta: 'Claim +150 ❄️',
          gradient: 'from-amber-400 to-rose-500',
        }
      : {
          sponsor: 'FrostWorks Garage Partner',
          title: 'Boost Blade & Engine Upgrades Faster',
          body: `Sponsor crate ready for ${worldLabel} fleet operators.`,
          cta: 'Open Bonus Crate',
          gradient: 'from-sky-500 to-indigo-500',
        };

  return (
    <div
      className={`p-3 rounded-2xl border-2 flex items-center gap-3 text-left ${
        darkMode
          ? 'bg-slate-900/90 border-slate-700 text-slate-100'
          : 'bg-[#fffaf2] border-[#e6d5c0] text-slate-800 shadow-sm'
      }`}
      role="region"
      aria-label="Native sponsor recommendation"
    >
      <div
        className={`w-11 h-11 rounded-xl bg-gradient-to-br ${copy.gradient} flex items-center justify-center shrink-0 shadow`}
      >
        <RenMechanicAvatar className="w-9 h-9" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase tracking-wider shrink-0">
            Ad
          </span>
          <span className="text-[10px] font-bold opacity-70 truncate">{copy.sponsor}</span>
        </div>
        <div className="font-display font-bold text-xs leading-tight truncate mt-0.5">
          {copy.title}
        </div>
        <p className="text-[10px] opacity-75 truncate mt-0.5">{copy.body}</p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className={`shrink-0 px-3 py-2 rounded-xl bg-gradient-to-r ${copy.gradient} text-white font-bold text-[11px] shadow hover:brightness-105 active:scale-95 cursor-pointer flex items-center gap-1 whitespace-nowrap`}
      >
        <Play className="w-3 h-3 fill-current" />
        <span>{copy.cta}</span>
      </button>
    </div>
  );
};

interface RewardedModalProps {
  open: boolean;
  darkMode: boolean;
  rewardType: 'flakes' | 'surge';
  onClose: () => void;
  onClaimReward: (rewardType: 'flakes' | 'surge') => void;
}

export const AdMobRewardedModal: React.FC<RewardedModalProps> = ({
  open,
  darkMode,
  rewardType,
  onClose,
  onClaimReward,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [selectedReward, setSelectedReward] = useState<'flakes' | 'surge'>(rewardType);

  useEffect(() => {
    if (!open) return;
    notifyAndroidAd('rewarded', rewardType);
    setSelectedReward(rewardType);
    setSecondsLeft(5);
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, rewardType]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center p-4 bg-slate-950/65">
      <div
        className={`w-full max-w-md rounded-3xl p-5 border-4 shadow-2xl ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-slate-100'
            : 'bg-[#FFFDF9] border-white text-slate-800'
        }`}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-400 text-slate-900">
              Sponsored Reward
            </span>
            <span className="text-xs font-bold opacity-70">Snowdrift Partner Network</span>
          </div>
          {secondsLeft === 0 && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-slate-500/20"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="rounded-2xl p-4 bg-gradient-to-br from-sky-500 via-indigo-500 to-rose-400 text-white shadow-inner mb-4 flex items-center gap-4">
          <RenMechanicAvatar className="w-16 h-16 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-black uppercase tracking-wider opacity-90">
              FrostWorks Turbo Tune-Up
            </div>
            <h3 className="text-lg font-black leading-tight mt-0.5">
              Supercharge Your Next Drift Shift!
            </h3>
            <p className="text-[11px] opacity-90 mt-1">
              {secondsLeft > 0
                ? `Sponsor spotlight finishing in ${secondsLeft}s...`
                : 'Reward unlocked! Pick your bonus drop below.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            type="button"
            onClick={() => setSelectedReward('flakes')}
            className={`p-3 rounded-2xl border-2 text-left transition ${
              selectedReward === 'flakes'
                ? 'border-sky-400 bg-sky-500/15'
                : darkMode
                ? 'border-slate-700 bg-slate-800/50'
                : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-1.5 font-black text-sm">
              <Gift className="w-4 h-4 text-sky-400" />
              +150 ❄️
            </div>
            <div className="text-[11px] opacity-75 mt-0.5">Instant Snowflake Pack</div>
          </button>
          <button
            type="button"
            onClick={() => setSelectedReward('surge')}
            className={`p-3 rounded-2xl border-2 text-left transition ${
              selectedReward === 'surge'
                ? 'border-amber-400 bg-amber-500/15'
                : darkMode
                ? 'border-slate-700 bg-slate-800/50'
                : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-1.5 font-black text-sm">
              <Zap className="w-4 h-4 text-amber-400" />
              2x Surge (60s)
            </div>
            <div className="text-[11px] opacity-75 mt-0.5">Double Flake Multiplier</div>
          </button>
        </div>

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-2xl text-xs font-bold opacity-75 hover:opacity-100"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={secondsLeft > 0}
            onClick={() => onClaimReward(selectedReward)}
            className={`flex-1 py-2.5 px-4 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition ${
              secondsLeft > 0
                ? 'bg-slate-400/40 text-slate-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-emerald-400 to-sky-500 text-white shadow-lg hover:brightness-105 active:scale-95'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            {secondsLeft > 0
              ? `Unlocking in ${secondsLeft}s...`
              : selectedReward === 'flakes'
              ? 'Claim +150 Snowflakes'
              : 'Activate 2x Surge (60s)'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface InterstitialProps {
  open: boolean;
  darkMode: boolean;
  onClose: () => void;
}

export const AdMobInterstitialModal: React.FC<InterstitialProps> = ({
  open,
  darkMode,
  onClose,
}) => {
  const [skipWait, setSkipWait] = useState(3);

  useEffect(() => {
    if (!open) return;
    notifyAndroidAd('interstitial', 'victory');
    setSkipWait(3);
    const id = window.setInterval(() => {
      setSkipWait((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center p-4 bg-slate-950/70">
      <div
        className={`w-full max-w-sm rounded-3xl p-5 border-4 shadow-2xl text-center ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-slate-100'
            : 'bg-[#FFFDF9] border-white text-slate-800'
        }`}
      >
        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider opacity-70 mb-3">
          <span>Interstitial Spotlight</span>
          <span>AdMob Partner</span>
        </div>

        <div className="rounded-2xl p-5 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 text-white mb-4 flex flex-col items-center">
          <SoraCaptainAvatar className="w-20 h-20 mb-2" />
          <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase bg-white/20 px-2.5 py-0.5 rounded-full mb-1">
            <Volume2 className="w-3.5 h-3.5" />
            8D Spatial Beats
          </div>
          <h3 className="text-lg font-black">Aurora Chill Radio</h3>
          <p className="text-xs opacity-90 mt-1">
            Switch between 5 winter chill stations & 5 3D worlds anytime in the Dock!
          </p>
        </div>

        <button
          type="button"
          disabled={skipWait > 0}
          onClick={onClose}
          className={`w-full py-2.5 rounded-2xl font-black text-sm transition ${
            skipWait > 0
              ? 'bg-slate-400/35 text-slate-400 cursor-not-allowed'
              : 'bg-sky-500 text-white shadow-lg hover:bg-sky-400 active:scale-95'
          }`}
        >
          {skipWait > 0 ? `Continue in ${skipWait}s...` : 'Skip Ad & Continue'}
        </button>
      </div>
    </div>
  );
};
