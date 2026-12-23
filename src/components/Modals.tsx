import React from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Compass,
  Home,
  Play,
  RotateCcw,
  Settings,
  Share2,
  Sparkles,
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
  getDailyPuzzleForDate,
  getLocalDateKey,
  getPlayerRank,
  LiveHudState,
  PlayerProgress,
  RunProgressSample,
  TEMP_COSMETICS,
  WORLD_THEMES,
} from '../types/game';
import { AdMobNativeAdCard } from './AdMobManager';

interface PauseVictoryModalProps {
  mode: 'paused' | 'victory';
  t: Translations;
  progress: PlayerProgress;
  hud: LiveHudState;
  copiedToast: boolean;
  clearedTimeline?: RunProgressSample[];
  onResume: () => void;
  onMainMenu: () => void;
  onNextNeighborhood: () => void;
  onReplaySeed: () => void;
  onShare: () => void;
  onOpenSettings?: () => void;
  onFastTravelSeed?: (seed: string) => void;
  onWatchRewardedAd?: (kind: 'flakes' | 'surge') => void;
}

export const PauseVictoryModal: React.FC<PauseVictoryModalProps> = ({
  mode,
  t,
  progress,
  hud,
  copiedToast,
  clearedTimeline,
  onResume,
  onMainMenu,
  onNextNeighborhood,
  onReplaySeed,
  onShare,
  onOpenSettings,
  onFastTravelSeed,
  onWatchRewardedAd,
}) => {
  const isDark = progress.darkMode;
  const rank = getPlayerRank(progress.levelsCompleted, progress.highScore);
  const cardClass = isDark
    ? 'bg-[#1a2038] border border-[#3c4976] text-slate-100 shadow-2xl'
    : 'bg-[#fffdf8] border border-[#dccab4] text-slate-800 shadow-2xl';

  return (
    <div className="fixed inset-0 z-20 pointer-events-auto flex items-center justify-center p-3 sm:p-4 bg-slate-950/55">
      <div className={`w-full max-w-md max-h-[90vh] overflow-y-auto cozy-scroll rounded-3xl p-5 sm:p-6 text-center ${cardClass}`}>
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-400/45 text-amber-500 mb-2.5">
          {mode === 'victory' ? (
            <Award className="w-6 h-6" />
          ) : (
            <Sparkles className="w-6 h-6" />
          )}
        </div>

        {mode === 'victory' && (
          <div className="text-xs font-bold text-emerald-500 mb-1 tracking-wide">
            Level {Math.max(1, progress.levelsCompleted)} Complete · Next: Level {progress.levelsCompleted + 1}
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

        {/* Primary CTA Stack with Main Menu directly below Resume / Next Level */}
        <div className="mt-4 space-y-2.5">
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

          <button
            type="button"
            onClick={onMainMenu}
            className={`w-full py-2.5 px-4 rounded-xl border text-sm font-display font-bold flex items-center justify-center gap-2 cursor-pointer min-h-[44px] ui-btn-tactile active:scale-95 whitespace-nowrap ${
              isDark
                ? 'bg-slate-800/85 border-slate-600 text-slate-100 hover:bg-slate-800'
                : 'bg-white border-[#dccab4] text-slate-800 hover:bg-amber-50'
            }`}
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>{t.mainMenu}</span>
          </button>
        </div>

        {/* Clean Tabular Run Summary */}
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

        {mode === 'victory' && (() => {
          const dailyPuzzle = getDailyPuzzleForDate(getLocalDateKey());
          if (hud.seed !== dailyPuzzle.seed) return null;
          return (
            <div className="mt-3 p-2.5 rounded-2xl border border-sky-400 bg-sky-500/15 text-xs font-bold text-sky-600 dark:text-sky-300">
              {dailyPuzzle.badge} {t.dailyPuzzleDone} · +{dailyPuzzle.bonusFlakes} ❄️
            </div>
          );
        })()}

        {hud.activeChallengeId && (() => {
          const ch = getDailyChallengeForDate(getLocalDateKey());
          const cosmetic = TEMP_COSMETICS[ch.tempCosmetic];
          if (hud.challengeCompleted) {
            return (
              <div className="mt-3 p-2.5 rounded-2xl border border-emerald-400 bg-emerald-500/15 text-xs font-bold text-emerald-600 dark:text-emerald-300">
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
              <div className="mt-3 p-2 rounded-2xl border border-rose-400 bg-rose-500/15 text-xs font-bold text-rose-500">
                {ch.badge} {t.dailyChallengeFailed}
              </div>
            );
          }
          return (
            <div className="mt-3 p-2 rounded-2xl border border-amber-400/60 bg-amber-400/15 text-xs font-bold text-amber-600 dark:text-amber-300">
              {ch.badge} {ch.title}
            </div>
          );
        })()}

        <div className="mt-3 space-y-2.5">
          {/* Replay Lane, Share & Settings Actions */}
          <div className={`grid gap-2 ${onOpenSettings ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <button
              type="button"
              onClick={onReplaySeed}
              className={`py-2.5 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px] ui-btn-tactile active:scale-95 whitespace-nowrap ${
                isDark
                  ? 'border-slate-600 bg-slate-800/60 hover:bg-slate-800'
                  : 'border-[#e4d5c3] bg-white hover:bg-amber-50'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.replaySeed}</span>
            </button>

            <button
              type="button"
              onClick={onShare}
              className={`py-2.5 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px] ui-btn-tactile active:scale-95 whitespace-nowrap ${
                isDark
                  ? 'border-slate-600 bg-slate-800/60 hover:bg-slate-800'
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

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className={`py-2.5 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px] ui-btn-tactile active:scale-95 whitespace-nowrap ${
                  isDark
                    ? 'border-slate-600 bg-slate-800/60 hover:bg-slate-800'
                    : 'border-[#e4d5c3] bg-white hover:bg-amber-50'
                }`}
              >
                <Settings className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span className="truncate">{t.settings}</span>
              </button>
            )}
          </div>

          {mode === 'paused' && onFastTravelSeed && progress.unlockedSeeds.length > 0 && (
            <div
              className={`p-2.5 rounded-2xl border text-left ${
                isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-[#fffaf0] border-[#e8d7c3]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
                <span className="font-display flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-sky-500" />
                  <span>{t.fastTravelTitle}</span>
                </span>
                <span
                  className={`font-mono-nums text-[10px] font-bold ${
                    hud.runScore >= 500 ? 'text-emerald-500' : 'text-amber-500'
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

          {mode === 'victory' && clearedTimeline && clearedTimeline.length >= 2 && (
            <div
              className={`mt-3 p-2.5 rounded-2xl border text-left ${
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

          {onWatchRewardedAd && (
            <div className="mt-3">
              <AdMobNativeAdCard
                darkMode={isDark}
                placement={mode === 'victory' ? 'victory' : 'pause'}
                worldLabel={WORLD_THEMES[progress.worldTheme].label}
                onAction={() => onWatchRewardedAd(mode === 'victory' ? 'surge' : 'flakes')}
              />
            </div>
          )}
        </div>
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
        className={`w-full max-w-sm rounded-3xl border p-6 text-center shadow-2xl ${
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
          className={`mt-4 py-3 px-4 rounded-2xl border font-mono-nums ${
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
          className="mt-5 w-full py-3 rounded-2xl font-display font-bold text-white bg-gradient-to-b from-[#ff8f85] to-[#e96a60] border border-[#b9453c] hover:brightness-105 ui-btn-tactile active:scale-95 cursor-pointer"
        >
          {t.claimReward}
        </button>
      </div>
    </div>
  );
};
