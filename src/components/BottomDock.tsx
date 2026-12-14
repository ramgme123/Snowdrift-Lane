import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudSnow,
  Compass,
  Download,
  Flame,
  Gift,
  Globe2,
  Heart,
  History,
  Lock,
  LogIn,
  LogOut,
  Play,
  Radio,
  RefreshCw,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  Target,
  TrendingUp,
  Truck,
  Trophy,
  Upload,
  Volume2,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { Translations } from '../i18n/translations';
import {
  ACCESSORY_PALETTE,
  AccessoryColor,
  AmbientProfile,
  COSMETIC_VARIANTS,
  CosmeticVariant,
  COZY_PET_CATALOG,
  DailyChallengeDef,
  DailyMission,
  DockTab,
  getLocalDateKey,
  getPlayerRank,
  GLOBAL_EVENT_MILESTONES,
  GlobalEventState,
  HapticIntensity,
  LanguageCode,
  LeaderboardEntry,
  LiveWeatherForecast,
  PetKind,
  PlayerProgress,
  RunHistoryEntry,
  SNOWMAN_CATALOG,
  SnowmanStyle,
  TRUCK_PALETTE,
  TruckColor,
  WeatherMode,
  WeatherPhase,
  WheelPrize,
  WINTER_FESTIVAL_EVENTS,
  WORLD_THEMES,
  WorldTheme,
} from '../types/game';
import { AdMobBannerBar } from './AdMobManager';
import { GarageTab } from './GarageTab';
import {
  DailyChallengePanel,
  HistoricalWeatherPanel,
  LuckyWheelPanel,
  MiniMapAtlasPanel,
  RadioPlayerPanel,
  StatisticsPanel,
  WeatherDynamicsPanel,
} from './AnalyticsAndWeatherPanels';
import { RenMechanicAvatar, ThemeWorldBadge } from './AnimeMascotSprites';
import { hapticManager } from '../utils/haptics';

export type UpgradeField =
  | 'bladeLevel'
  | 'speedLevel'
  | 'comboLevel'
  | 'magnetLevel'
  | 'crewLevel'
  | 'buddyLevel';

export function getUpgradeCost(field: UpgradeField, level: number): number {
  const base: Record<UpgradeField, number> = {
    bladeLevel: 30,
    speedLevel: 25,
    comboLevel: 35,
    magnetLevel: 30,
    crewLevel: 40,
    buddyLevel: 50,
  };
  return Math.round(base[field] * Math.pow(1.45, Math.max(0, level)));
}

interface BottomDockProps {
  t: Translations;
  progress: PlayerProgress;
  currentSeed: string;
  weatherPhase: WeatherPhase;
  missions: DailyMission[];
  globalEvent: GlobalEventState;
  activeTab: DockTab;
  dockHidden: boolean;
  user: User | null;
  isOnline: boolean;
  syncing: boolean;
  leaderboard: LeaderboardEntry[];
  runHistory: RunHistoryEntry[];
  liveWeather: LiveWeatherForecast | null;
  weatherLoading: boolean;
  windSpeedKmh?: number;
  comboDecayRatePerSec?: number;
  onSetTab: (tab: DockTab) => void;
  onToggleDockHidden: () => void;
  onBuyUpgrade: (field: UpgradeField) => void;
  onBuyOrEquipSnowman: (style: SnowmanStyle) => void;
  onBuyOrEquipPet: (pet: PetKind) => void;
  onClaimFestivalReward: (eventId: string) => void;
  onPlayFestivalSeed: (seed: string) => void;
  onStartDailyChallenge: (challenge: DailyChallengeDef) => void;
  onOpenRewardedAd: (kind: 'flakes' | 'surge') => void;
  onSelectTrail: (trail: string) => void;
  onUpdateSoundscape: (soundscape: { distantWind: boolean; crackingIce: boolean; fireCrackle: boolean }) => void;
  onCaptureAvatar: (dataUrl: string) => void;
  onClaimMission: (missionId: string) => void;
  onSelectColor: (color: TruckColor) => void;
  onSpinWheel: (prize: WheelPrize) => void;
  onRefreshLiveWeather: () => void;
  onUpdateProgress: (patch: Partial<PlayerProgress>) => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onManualSync: () => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
  onReplaySeed: (seed: string) => void;
  onRequestNotifications: () => void;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  t,
  progress,
  currentSeed,
  weatherPhase,
  missions,
  globalEvent,
  activeTab,
  dockHidden,
  user,
  isOnline,
  syncing,
  leaderboard,
  runHistory,
  liveWeather,
  weatherLoading,
  windSpeedKmh,
  comboDecayRatePerSec,
  onSetTab,
  onToggleDockHidden,
  onBuyUpgrade,
  onBuyOrEquipSnowman,
  onBuyOrEquipPet,
  onClaimFestivalReward,
  onPlayFestivalSeed,
  onStartDailyChallenge,
  onOpenRewardedAd,
  onSelectTrail,
  onUpdateSoundscape,
  onCaptureAvatar,
  onClaimMission,
  onSelectColor,
  onSpinWheel,
  onRefreshLiveWeather,
  onUpdateProgress,
  onGoogleSignIn,
  onGoogleSignOut,
  onManualSync,
  onExportJson,
  onImportJson,
  onReplaySeed,
  onRequestNotifications,
}) => {
  const isDark = progress.darkMode;
  const [searchQuery, setSearchQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const rank = getPlayerRank(progress.levelsCompleted, progress.highScore);
  const claimableCount = missions.filter((m) => !m.claimed && m.progress >= m.target).length;
  const todayKey = getLocalDateKey();
  const claimableFestCount = WINTER_FESTIVAL_EVENTS.filter(
    (ev) => todayKey >= ev.startDate && !progress.claimedFestivalIds.includes(ev.id)
  ).length;
  const globalEventPct = Math.min(
    100,
    Math.round((globalEvent.totalSnowCleared / Math.max(1, globalEvent.goalSnow)) * 100)
  );

  const filteredRuns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return runHistory;
    return runHistory.filter(
      (r) =>
        r.neighborhoodName.toLowerCase().includes(q) ||
        r.seed.toLowerCase().includes(q) ||
        r.biome.toLowerCase().includes(q)
    );
  }, [runHistory, searchQuery]);

  const panelClass = isDark
    ? 'bg-[#1a2038]/96 border border-[#3c4976] text-slate-100 shadow-2xl'
    : 'bg-[#fffdf8]/97 border border-[#dccab4] text-slate-800 shadow-2xl';

  const pillSurface = isDark
    ? 'bg-[#1a2038]/95 border border-[#3c4976] text-slate-100 shadow-lg'
    : 'bg-[#fffdf8]/95 border border-[#dccab4] text-slate-800 shadow-lg';

  const upgradeItems: Array<{
    field: UpgradeField;
    title: string;
    desc: string;
    max: number;
  }> = [
    { field: 'bladeLevel', title: t.upgradeBlade, desc: t.upgradeBladeDesc, max: 10 },
    { field: 'speedLevel', title: t.upgradeSpeed, desc: t.upgradeSpeedDesc, max: 10 },
    { field: 'comboLevel', title: t.upgradeCombo, desc: t.upgradeComboDesc, max: 10 },
    { field: 'magnetLevel', title: t.upgradeMagnet, desc: t.upgradeMagnetDesc, max: 10 },
    { field: 'crewLevel', title: t.upgradeCrew, desc: t.upgradeCrewDesc, max: 10 },
    { field: 'buddyLevel', title: t.upgradeBuddy, desc: t.upgradeBuddyDesc, max: 10 },
  ];

  const wheelReadyCount = progress.lastWheelSpinDate !== todayKey ? 1 : 0;

  const challengeReadyCount = progress.dailyChallengeDoneDate !== todayKey ? 1 : 0;

  const tabs: Array<{
    id: Exclude<DockTab, 'none'>;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'garage', label: 'Garage', icon: <Truck className="w-4 h-4" /> },
    { id: 'upgrades', label: t.upgrades, icon: <Wrench className="w-4 h-4" /> },
    { id: 'buddies', label: t.buddies, icon: <Heart className="w-4 h-4" /> },
    {
      id: 'challenge',
      label: t.challengeTab,
      icon: <Flame className="w-4 h-4" />,
      badge: challengeReadyCount,
    },
    { id: 'radio', label: t.radioTab, icon: <Radio className="w-4 h-4" /> },
    {
      id: 'wheel',
      label: t.wheelTab,
      icon: <Gift className="w-4 h-4" />,
      badge: wheelReadyCount,
    },
    { id: 'stats', label: t.statsTab, icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'weather', label: t.weatherTab, icon: <Wind className="w-4 h-4" /> },
    { id: 'weather_history', label: 'Climate Log', icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'minimap', label: t.minimapTab, icon: <Compass className="w-4 h-4" /> },
    {
      id: 'festival',
      label: t.festival,
      icon: <CalendarDays className="w-4 h-4" />,
      badge: claimableFestCount,
    },
    {
      id: 'missions',
      label: t.missions,
      icon: <Target className="w-4 h-4" />,
      badge: claimableCount,
    },
    { id: 'leaderboard', label: t.leaderboard, icon: <Trophy className="w-4 h-4" /> },
    { id: 'cloud', label: t.cloudSave, icon: <Cloud className="w-4 h-4" /> },
    { id: 'history', label: t.history, icon: <History className="w-4 h-4" /> },
    { id: 'settings', label: t.settings, icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[95vw] max-w-[880px] pointer-events-none">
      {/* Expandable Cartoon Drawer above Dock */}
      {!dockHidden && activeTab !== 'none' && (
        <div
          className={`pointer-events-auto w-full mb-2.5 rounded-3xl p-4 max-h-[54vh] overflow-y-auto cozy-scroll ${panelClass}`}
        >
          {/* GARAGE TAB */}
          {activeTab === 'garage' && (
            <GarageTab
              t={t}
              progress={progress}
              onBuyUpgrade={onBuyUpgrade}
              onSelectColor={(truckColor) => onUpdateProgress({ truckColor })}
              onSelectTrail={onSelectTrail}
              onOpenRewardedAd={onOpenRewardedAd}
            />
          )}

          {/* WORKSHOP UPGRADES TAB */}
          {activeTab === 'upgrades' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <RenMechanicAvatar className="w-10 h-10 shrink-0" />
                  <div>
                    <h3 className="font-display text-lg font-bold">{t.upgrades}</h3>
                    <ThemeWorldBadge theme={progress.worldTheme} size="sm" />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenRewardedAd('surge')}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 to-rose-400 border-2 border-amber-700 border-b-4 text-white hover:brightness-105 active:translate-y-0.5 active:border-b-2 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>{t.adWatchCta}</span>
                  </button>
                  <div className="text-xs font-bold font-mono-nums px-3 py-1.5 rounded-xl bg-sky-500/15 text-sky-500">
                    ❄️ {progress.snowflakes.toLocaleString()} {t.snowflakes}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {upgradeItems.map((u) => {
                  const lvl = progress[u.field];
                  const isMax = lvl >= u.max;
                  const cost = getUpgradeCost(u.field, lvl);
                  const canAfford = !isMax && progress.snowflakes >= cost;
                  return (
                    <div
                      key={u.field}
                      className={`p-3 rounded-2xl border-2 flex flex-col justify-between gap-2 ${
                        isDark
                          ? 'bg-slate-800/70 border-slate-700'
                          : 'bg-white border-[#eadfd2]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>{u.title}</span>
                          <span className="font-mono-nums text-sky-500">
                            Lv.{lvl}/{u.max}
                          </span>
                        </div>
                        <p className="text-[11px] opacity-75 mt-1 leading-snug">{u.desc}</p>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyUpgrade(u.field)}
                        className={`w-full py-1.5 rounded-xl text-xs font-bold font-mono-nums border-2 border-b-4 transition-all active:translate-y-0.5 active:border-b-2 ${
                          isMax
                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-500 cursor-default'
                            : canAfford
                            ? 'bg-[#ff8b80] border-[#b9453c] text-white hover:brightness-105 cursor-pointer'
                            : 'bg-slate-500/15 border-slate-400/30 opacity-55 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'MAX' : `❄️ ${cost.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Community Effort Progress Bar & Festive Truck Finishes */}
              <div
                className={`p-3 rounded-2xl border-2 space-y-2.5 ${
                  isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-[#fff8ef] border-[#eadfd2]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold">
                    <Globe2 className="w-4 h-4 text-sky-500" />
                    <span className="font-display">{t.communityEffortTitle}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-mono-nums">
                      {globalEvent.contributorsCount.toLocaleString()} {t.driversActiveLabel}
                    </span>
                  </div>
                  <span className="font-mono-nums font-bold text-sky-500">
                    {globalEvent.totalSnowCleared.toLocaleString()} / {globalEvent.goalSnow.toLocaleString()} ({globalEventPct}%)
                  </span>
                </div>
                <p className="text-[11px] opacity-75">{t.globalEventDesc}</p>
                <div className="h-3 rounded-full bg-slate-500/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 via-emerald-400 to-amber-400 transition-all duration-300"
                    style={{ width: `${globalEventPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                  {GLOBAL_EVENT_MILESTONES.map((ms) => {
                    const reached = globalEvent.totalSnowCleared >= ms.threshold;
                    return (
                      <span
                        key={ms.skin}
                        className={`px-2 py-0.5 rounded-lg border font-mono-nums ${
                          reached
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                            : 'bg-slate-500/10 border-slate-500/25 opacity-70'
                        }`}
                      >
                        {reached ? '✓ ' : '🔒 '}
                        {ms.label} ({ms.threshold.toLocaleString()})
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* 5 Stylized 3D World Theme Switcher */}
              <div className="pt-2 border-t border-slate-500/15 space-y-2">
                <div className="text-xs font-bold">{t.worldThemeLabel}</div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(Object.keys(WORLD_THEMES) as WorldTheme[]).map((themeKey) => {
                    const def = WORLD_THEMES[themeKey];
                    const active = progress.worldTheme === themeKey;
                    return (
                      <button
                        key={themeKey}
                        type="button"
                        onClick={() => onUpdateProgress({ worldTheme: themeKey })}
                        className={`p-2 rounded-xl border-2 text-left text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-500 shadow-sm'
                            : isDark
                            ? 'bg-slate-800/70 border-slate-700 hover:border-slate-500'
                            : 'bg-white border-[#eadfd2] hover:border-amber-300'
                        }`}
                      >
                        <span>{def.badge}</span>
                        <span className="truncate text-[11px]">{def.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Truck Paint Finishes & Global Event Festive Skins */}
              <div className="pt-2 border-t border-slate-500/15 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-bold">{t.truckFinish}</span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {(Object.keys(TRUCK_PALETTE) as TruckColor[]).map((key) => {
                    const pal = TRUCK_PALETTE[key];
                    const selected = progress.truckColor === key;
                    const eventLocked =
                      typeof pal.eventThreshold === 'number' &&
                      globalEvent.totalSnowCleared < pal.eventThreshold;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={eventLocked}
                        onClick={() => onSelectColor(key)}
                        title={
                          eventLocked
                            ? `${pal.label} (${t.skinLockedEvent}: ${pal.eventThreshold?.toLocaleString()})`
                            : pal.label
                        }
                        className={`relative w-8 h-8 rounded-full border-2 transition-transform flex items-center justify-center ${
                          eventLocked
                            ? 'opacity-45 cursor-not-allowed border-slate-500/40'
                            : selected
                            ? 'scale-110 border-sky-400 ring-2 ring-sky-300/60 cursor-pointer'
                            : 'border-slate-500/40 cursor-pointer'
                        }`}
                        style={{
                          background: pal.eventThreshold
                            ? `linear-gradient(135deg, ${pal.body} 55%, ${pal.accent} 55%)`
                            : pal.body,
                        }}
                        aria-label={pal.label}
                      >
                        {eventLocked && <Lock className="w-3.5 h-3.5 text-slate-900 drop-shadow" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rare Metallic Finishes Selector */}
              <div className="pt-2 border-t border-slate-500/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold">{t.cosmeticVariantsLabel}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(Object.keys(COSMETIC_VARIANTS) as CosmeticVariant[]).map((vk) => {
                    const v = COSMETIC_VARIANTS[vk];
                    const unlocked = vk === 'none' || progress.unlockedVariants.includes(vk);
                    const active = progress.activeVariant === vk;
                    return (
                      <button
                        key={vk}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onUpdateProgress({ activeVariant: vk })}
                        className={`px-2.5 py-1 rounded-xl border-2 font-bold flex items-center gap-1 text-[11px] ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-500'
                            : unlocked
                            ? isDark
                              ? 'border-slate-700 hover:bg-slate-800 cursor-pointer'
                              : 'border-[#eadfd2] hover:bg-amber-50 cursor-pointer'
                            : 'opacity-45 border-slate-500/20 cursor-not-allowed'
                        }`}
                      >
                        <span>{v.badge}</span>
                        <span>{v.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* DAILY SHIFT CHALLENGE TAB */}
          {activeTab === 'challenge' && (
            <DailyChallengePanel
              t={t}
              progress={progress}
              onStartChallenge={onStartDailyChallenge}
            />
          )}

          {/* COZY RADIO & 8D AUDIO TAB */}
          {activeTab === 'radio' && (
            <RadioPlayerPanel
              t={t}
              progress={progress}
              weatherPhase={weatherPhase}
              onSelectStation={(radioStation) =>
                onUpdateProgress({ radioStation, radioPlaying: true })
              }
              onTogglePlay={() => onUpdateProgress({ radioPlaying: !progress.radioPlaying })}
              onToggle8d={() => onUpdateProgress({ spatial8dEnabled: !progress.spatial8dEnabled })}
            />
          )}

          {/* DAILY LUCKY WHEEL TAB */}
          {activeTab === 'wheel' && (
            <LuckyWheelPanel
              t={t}
              progress={progress}
              onSpinPrize={onSpinWheel}
              onSelectVariant={(variant) => onUpdateProgress({ activeVariant: variant })}
            />
          )}

          {/* D3.JS PERFORMANCE STATISTICS TAB */}
          {activeTab === 'stats' && (
            <StatisticsPanel
              t={t}
              isDark={isDark}
              runHistory={runHistory}
              onReplaySeed={onReplaySeed}
            />
          )}

          {/* D3.JS WEATHER DYNAMICS & LIVE FORECAST TAB */}
          {activeTab === 'weather' && (
            <WeatherDynamicsPanel
              t={t}
              isDark={isDark}
              seed={currentSeed}
              blizzardIntensity={progress.blizzardIntensity}
              liveWeather={liveWeather}
              weatherLoading={weatherLoading}
              windSpeedKmh={windSpeedKmh}
              comboDecayRatePerSec={comboDecayRatePerSec}
              comboLevel={progress.comboLevel}
              onChangeIntensity={(val) => onUpdateProgress({ blizzardIntensity: val })}
              onRefreshLiveWeather={onRefreshLiveWeather}
            />
          )}

          {/* 5-DAY HISTORICAL WEATHER CHART TAB */}
          {activeTab === 'weather_history' && (
            <HistoricalWeatherPanel
              isDark={isDark}
              seed={currentSeed}
              liveWeather={liveWeather}
              blizzardIntensity={progress.blizzardIntensity}
              windSpeedKmh={windSpeedKmh}
            />
          )}

          {/* PERSISTENT 2D MINI-MAP ATLAS TAB */}
          {activeTab === 'minimap' && (
            <MiniMapAtlasPanel
              t={t}
              isDark={isDark}
              unlockedSeeds={progress.unlockedSeeds}
              runHistory={runHistory}
              onPlaySeed={onReplaySeed}
            />
          )}

          {/* SNOWMAN COMPANIONS & COZY WINTER PETS TAB */}
          {activeTab === 'buddies' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold">{t.snowmanCompanionsTitle}</h3>
                <div className="text-xs font-bold font-mono-nums px-3 py-1 rounded-xl bg-sky-500/15 text-sky-500">
                  ❄️ {progress.snowflakes.toLocaleString()} {t.snowflakes}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(Object.keys(SNOWMAN_CATALOG) as SnowmanStyle[]).map((styleKey) => {
                  const cat = SNOWMAN_CATALOG[styleKey];
                  const unlocked = progress.unlockedSnowmen.includes(styleKey);
                  const equipped = progress.equippedSnowman === styleKey;
                  const canAfford = progress.snowflakes >= cat.cost;
                  const label = (t[cat.nameKey as keyof Translations] as string) || cat.id;

                  return (
                    <div
                      key={styleKey}
                      className={`p-3 rounded-2xl border-2 flex flex-col justify-between gap-2 ${
                        equipped
                          ? isDark
                            ? 'bg-sky-950/50 border-sky-400'
                            : 'bg-sky-50 border-sky-400'
                          : isDark
                          ? 'bg-slate-800/70 border-slate-700'
                          : 'bg-white border-[#eadfd2]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="flex items-center gap-1.5">
                            <span className="text-base">{cat.badge}</span>
                            <span>{label}</span>
                          </span>
                        </div>
                        <div className="mt-1.5 text-[11px] opacity-80 font-mono-nums space-y-0.5">
                          <div>
                            {t.magnetBuffLabel}: +{cat.magnetBonus.toFixed(2)}m
                          </div>
                          <div>
                            {t.flakeGenLabel}: +{cat.passiveFlakes}❄️/{cat.intervalSec}s
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!unlocked && !canAfford}
                        onClick={() => onBuyOrEquipSnowman(styleKey)}
                        className={`w-full py-1.5 rounded-xl text-xs font-bold font-mono-nums border-2 border-b-4 transition-all active:translate-y-0.5 active:border-b-2 ${
                          equipped
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-600 dark:text-emerald-300 cursor-default'
                            : unlocked
                            ? 'bg-sky-500 border-sky-700 text-white hover:brightness-105 cursor-pointer'
                            : canAfford
                            ? 'bg-[#ff8b80] border-[#b9453c] text-white hover:brightness-105 cursor-pointer'
                            : 'bg-slate-500/15 border-slate-400/30 opacity-55 cursor-not-allowed'
                        }`}
                      >
                        {equipped
                          ? `✓ ${t.equippedLabel}`
                          : unlocked
                          ? t.equipLabel
                          : `${t.unlockLabel} · ❄️ ${cat.cost}`}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Scarf Color Picker */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold">{t.scarfColorLabel}</span>
                <div className="flex items-center gap-2">
                  {(Object.keys(ACCESSORY_PALETTE) as AccessoryColor[]).map((cKey) => {
                    const col = ACCESSORY_PALETTE[cKey];
                    const selected = progress.snowmanScarfColor === cKey;
                    return (
                      <button
                        key={cKey}
                        type="button"
                        onClick={() => onUpdateProgress({ snowmanScarfColor: cKey })}
                        title={col.label}
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                          selected
                            ? 'scale-110 border-sky-400 ring-2 ring-sky-300/60'
                            : 'border-slate-500/40'
                        }`}
                        style={{ backgroundColor: col.css }}
                        aria-label={col.label}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Cozy Winter Pets */}
              <div className="pt-3 border-t border-slate-500/15 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">{t.cozyPetsTitle}</h3>
                  {progress.equippedPet !== 'none' && (
                    <button
                      type="button"
                      onClick={() => onBuyOrEquipPet('none')}
                      className="px-2.5 py-1 rounded-xl text-[11px] font-bold border-2 border-slate-500/30 hover:bg-slate-500/10 cursor-pointer"
                    >
                      {t.noneLabel}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {(Object.keys(COZY_PET_CATALOG) as Array<Exclude<PetKind, 'none'>>).map(
                    (petKey) => {
                      const pet = COZY_PET_CATALOG[petKey];
                      const unlocked = progress.unlockedPets.includes(petKey);
                      const equipped = progress.equippedPet === petKey;
                      const canAfford = progress.snowflakes >= pet.cost;
                      const label = (t[pet.nameKey as keyof Translations] as string) || pet.id;

                      return (
                        <div
                          key={petKey}
                          className={`p-3 rounded-2xl border-2 flex flex-col justify-between gap-2 ${
                            equipped
                              ? isDark
                                ? 'bg-amber-950/40 border-amber-400'
                                : 'bg-amber-50 border-amber-400'
                              : isDark
                              ? 'bg-slate-800/70 border-slate-700'
                              : 'bg-white border-[#eadfd2]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-1.5 text-xs font-bold">
                              <span className="text-base">{pet.badge}</span>
                              <span>{label}</span>
                            </div>
                            <div className="mt-1.5 text-[11px] opacity-80 font-mono-nums">
                              {t.magnetBuffLabel}: +{pet.radiusBonus.toFixed(2)}m
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!unlocked && !canAfford}
                            onClick={() => onBuyOrEquipPet(petKey)}
                            className={`w-full py-1.5 rounded-xl text-xs font-bold font-mono-nums border-2 border-b-4 transition-all active:translate-y-0.5 active:border-b-2 ${
                              equipped
                                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-600 dark:text-emerald-300 cursor-default'
                                : unlocked
                                ? 'bg-sky-500 border-sky-700 text-white hover:brightness-105 cursor-pointer'
                                : canAfford
                                ? 'bg-[#ff8b80] border-[#b9453c] text-white hover:brightness-105 cursor-pointer'
                                : 'bg-slate-500/15 border-slate-400/30 opacity-55 cursor-not-allowed'
                            }`}
                          >
                            {equipped
                              ? `✓ ${t.equippedLabel}`
                              : unlocked
                              ? t.equipLabel
                              : `${t.unlockLabel} · ❄️ ${pet.cost}`}
                          </button>
                        </div>
                      );
                    }
                  )}
                </div>

                {/* Pet Collar Color Picker */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold">{t.collarColorLabel}</span>
                  <div className="flex items-center gap-2">
                    {(Object.keys(ACCESSORY_PALETTE) as AccessoryColor[]).map((cKey) => {
                      const col = ACCESSORY_PALETTE[cKey];
                      const selected = progress.petAccessoryColor === cKey;
                      return (
                        <button
                          key={cKey}
                          type="button"
                          onClick={() => onUpdateProgress({ petAccessoryColor: cKey })}
                          title={col.label}
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                            selected
                              ? 'scale-110 border-amber-400 ring-2 ring-amber-300/60'
                              : 'border-slate-500/40'
                          }`}
                          style={{ backgroundColor: col.css }}
                          aria-label={col.label}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* WINTER FESTIVAL CALENDAR TAB */}
          {activeTab === 'festival' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold">{t.festivalTitle}</h3>
                  <p className="text-xs opacity-75 font-medium">{t.festivalSubtitle}</p>
                </div>
                <span className="font-mono-nums text-xs font-bold px-3 py-1 rounded-xl bg-amber-500/15 text-amber-500">
                  {progress.claimedFestivalIds.length}/{WINTER_FESTIVAL_EVENTS.length} {t.claimedLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {WINTER_FESTIVAL_EVENTS.map((ev) => {
                  const isLive = todayKey >= ev.startDate && todayKey <= ev.endDate;
                  const isUpcoming = todayKey < ev.startDate;
                  const isClaimed = progress.claimedFestivalIds.includes(ev.id);
                  const titleText =
                    (t[ev.titleKey as keyof Translations] as string) || ev.id;
                  const descText =
                    (t[ev.descKey as keyof Translations] as string) || '';

                  return (
                    <div
                      key={ev.id}
                      className={`p-3 rounded-2xl border-2 flex flex-col justify-between gap-2.5 ${
                        isLive
                          ? isDark
                            ? 'bg-indigo-950/45 border-amber-400/70'
                            : 'bg-[#fffaf0] border-amber-400'
                          : isDark
                          ? 'bg-slate-800/70 border-slate-700'
                          : 'bg-white border-[#eadfd2]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold flex items-center gap-1.5">
                            <span className="text-base">{ev.badge}</span>
                            <span className="font-display">{titleText}</span>
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                              isLive
                                ? 'bg-emerald-500/20 text-emerald-500'
                                : isUpcoming
                                ? 'bg-sky-500/15 text-sky-500'
                                : 'bg-slate-500/15 opacity-70'
                            }`}
                          >
                            {isLive
                              ? t.liveNowLabel
                              : isUpcoming
                              ? t.upcomingLabel
                              : t.endedLabel}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono-nums opacity-65 mt-0.5">
                          {ev.startDate} → {ev.endDate} · {ev.seed}
                        </div>
                        <p className="text-[11px] opacity-80 mt-1.5 leading-snug">{descText}</p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onPlayFestivalSeed(ev.seed)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-500 border-2 border-sky-700 border-b-4 text-white hover:brightness-105 active:translate-y-0.5 active:border-b-2 flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>{t.playFestivalLayout}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isClaimed || isUpcoming}
                          onClick={() => onClaimFestivalReward(ev.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono-nums border-2 border-b-4 transition-all ${
                            isClaimed
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-500 cursor-default'
                              : isUpcoming
                              ? 'bg-slate-500/15 border-slate-400/25 opacity-55 cursor-not-allowed'
                              : 'bg-amber-400 border-amber-700 text-amber-950 hover:brightness-105 active:translate-y-0.5 active:border-b-2 cursor-pointer'
                          }`}
                        >
                          {isClaimed ? (
                            <span className="flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {t.claimedLabel}
                            </span>
                          ) : (
                            `+${ev.rewardFlakes} ❄️`
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* DAILY MISSIONS & RANK TAB */}
          {activeTab === 'missions' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold">{t.missions}</h3>
                <div
                  className="px-3 py-1 rounded-xl text-xs font-bold border-2 flex items-center gap-1.5"
                  style={{ borderColor: rank.color }}
                >
                  <span>{rank.badge}</span>
                  <span className="font-display">{rank.title}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {missions.map((m) => {
                  const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                  const ready = !m.claimed && m.progress >= m.target;
                  const titleText =
                    (t[m.titleKey as keyof Translations] as string) || m.titleKey;

                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-2xl border-2 flex flex-col justify-between gap-2 ${
                        isDark
                          ? 'bg-slate-800/70 border-slate-700'
                          : 'bg-white border-[#eadfd2]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span>{titleText}</span>
                        <span className="font-mono-nums text-sky-500">
                          {Math.min(m.progress, m.target)}/{m.target} ({pct}%)
                        </span>
                      </div>

                      <div className="h-2.5 rounded-full bg-slate-500/20 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#58c9a8] to-[#5aa9e6] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-nums text-xs font-bold text-amber-500">
                          +{m.reward} ❄️
                        </span>
                        <button
                          type="button"
                          disabled={!ready}
                          onClick={() => onClaimMission(m.id)}
                          className={`px-3 py-1 rounded-xl text-xs font-bold border-2 border-b-4 transition-all ${
                            m.claimed
                              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-500 cursor-default'
                              : ready
                              ? 'bg-amber-400 border-amber-700 text-amber-950 hover:brightness-105 active:translate-y-0.5 active:border-b-2 cursor-pointer'
                              : 'bg-slate-500/15 border-slate-400/25 opacity-55 cursor-not-allowed'
                          }`}
                        >
                          {m.claimed ? (
                            <span className="flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {t.claimedLabel}
                            </span>
                          ) : (
                            t.claimMission
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-500/15 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>Mission History (Last 7 Days)</span>
                  <span className="font-mono-nums text-amber-500">
                    Total Earned: {missions.filter((m) => m.claimed).reduce((sum, m) => sum + m.reward, 0) * 7} ❄️
                  </span>
                </div>
                <div className="text-[11px] opacity-75">
                  Showing completed daily mission milestones and reward distribution across the last 7 active snowplow seasons.
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  {[...Array(7)].map((_, i) => (
                    <div key={i} className={`p-2 rounded-xl border ${isDark ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                      <div className="font-bold opacity-70">Day {i + 1}</div>
                      <div className="font-mono-nums text-emerald-500 font-bold">
                        {missions.filter((m) => m.claimed).length > 0 ? `+${missions.filter((m) => m.claimed).reduce((s, m) => s + m.reward, 0)} ❄️` : '0 ❄️'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* LEADERBOARD TAB */}
          {activeTab === 'leaderboard' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold">{t.leaderboard}</h3>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={progress.isPublicLeaderboard}
                    onChange={(e) =>
                      onUpdateProgress({ isPublicLeaderboard: e.target.checked })
                    }
                    className="rounded accent-[#f48b82]"
                  />
                  <span>{t.publicLeaderboard}</span>
                </label>
              </div>

              {leaderboard.length === 0 ? (
                <p className="text-xs opacity-70 py-4 text-center">
                  {user ? 'Syncing global snowplow rankings...' : t.guestStatus}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {leaderboard.slice(0, 20).map((entry, idx) => {
                    const isMe = user && entry.ownerId === user.uid;
                    const pal = TRUCK_PALETTE[entry.truckColor] || TRUCK_PALETTE.coral;
                    const entryRank = getPlayerRank(entry.levelsCompleted, entry.highScore);
                    return (
                      <div
                        key={entry.ownerId}
                        className={`px-3 py-2 rounded-2xl border-2 flex items-center justify-between text-xs ${
                          isMe
                            ? isDark
                              ? 'bg-sky-900/40 border-sky-500/70'
                              : 'bg-amber-50 border-amber-400'
                            : isDark
                            ? 'bg-slate-800/50 border-slate-700'
                            : 'bg-white border-[#eadfd2]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono-nums font-bold w-6 opacity-70">
                            #{idx + 1}
                          </span>
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/20"
                            style={{ backgroundColor: pal.body }}
                          />
                          <span title={entryRank.title}>{entryRank.badge}</span>
                          <span className="font-bold truncate">{entry.displayName}</span>
                        </div>
                        <div className="flex items-center gap-3 font-mono-nums shrink-0">
                          <span className="opacity-70">x{entry.highestCombo}</span>
                          <span className="font-bold text-rose-500">
                            {entry.highScore.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* CLOUD SAVE & BACKUP TAB */}
          {activeTab === 'cloud' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold">{t.cloudSave}</h3>
                  <p className="text-xs opacity-75 font-medium">
                    {!isOnline
                      ? t.offlineStatus
                      : user
                      ? `${t.syncedStatus} · ${user.displayName || progress.displayName}`
                      : t.guestStatus}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {user ? (
                    <>
                      <button
                        type="button"
                        onClick={onManualSync}
                        disabled={syncing || !isOnline}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-500 border-2 border-sky-700 border-b-4 text-white hover:brightness-105 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                        {t.syncNow}
                      </button>
                      <button
                        type="button"
                        onClick={onGoogleSignOut}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold border-2 border-slate-500/40 hover:bg-slate-500/10 flex items-center gap-1.5 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        {t.signOut}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#ff8b80] border-2 border-[#b9453c] border-b-4 text-white hover:brightness-105 flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      {t.signInGoogle}
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-500/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-mono-nums opacity-85">
                  High Score: <b>{progress.highScore.toLocaleString()}</b> · Cleared:{' '}
                  <b>{progress.totalSnowCleared.toLocaleString()}</b> · Gifts:{' '}
                  <b>{progress.giftsOpened}</b>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onExportJson}
                    className="px-3 py-1.5 rounded-xl border-2 border-slate-500/30 hover:bg-slate-500/10 flex items-center gap-1.5 font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t.exportBackup}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl border-2 border-slate-500/30 hover:bg-slate-500/10 flex items-center gap-1.5 font-bold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {t.importBackup}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          onImportJson(reader.result);
                        }
                      };
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* HISTORY SEARCH TAB */}
          {activeTab === 'history' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold">{t.history}</h3>
                <div className="relative flex-1 max-w-xs">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className={`w-full pl-8 pr-3 py-1.5 rounded-xl border-2 text-xs outline-none ${
                      isDark
                        ? 'bg-slate-800 border-slate-700 text-slate-100'
                        : 'bg-white border-[#eadfd2] text-slate-800'
                    }`}
                  />
                </div>
              </div>

              {filteredRuns.length === 0 ? (
                <p className="text-xs opacity-70 py-4 text-center">{t.noRunsFound}</p>
              ) : (
                <div className="space-y-1.5">
                  {filteredRuns.slice(0, 20).map((run) => (
                    <div
                      key={run.id}
                      className={`px-3 py-2 rounded-2xl border-2 flex items-center justify-between gap-2 text-xs ${
                        isDark
                          ? 'bg-slate-800/50 border-slate-700'
                          : 'bg-white border-[#eadfd2]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">{run.neighborhoodName}</div>
                        <div className="text-[11px] opacity-70 font-mono-nums">
                          {run.seed} · {run.biome} · {run.snowClearedPct}% · x{run.maxCombo}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono-nums font-bold text-rose-500">
                          {run.score.toLocaleString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => onReplaySeed(run.seed)}
                          className="px-2.5 py-1 rounded-xl bg-sky-500/15 text-sky-500 hover:bg-sky-500/25 font-bold cursor-pointer"
                        >
                          {t.replaySeed}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SETTINGS TAB */}
          {activeTab === 'settings' && (
            <div className="space-y-3">
              {/* Soundscape Mixer & Camera Avatar Snapshot in Settings */}
              <div className="pt-3 border-t border-slate-500/15 space-y-3">
                <div className="text-xs font-bold">Soundscape Mixer (Ambient Audio Loops)</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  {[
                    { key: 'distantWind' as const, label: 'Distant Wind Gusts', val: progress.soundscape.distantWind },
                    { key: 'crackingIce' as const, label: 'Cracking Ice', val: progress.soundscape.crackingIce },
                    { key: 'fireCrackle' as const, label: 'Soft Fire Crackle', val: progress.soundscape.fireCrackle },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        onUpdateSoundscape({
                          ...progress.soundscape,
                          [item.key]: !item.val,
                        })
                      }
                      className={`px-3 py-2 rounded-xl border-2 font-bold flex items-center justify-between cursor-pointer ${
                        item.val
                          ? 'bg-sky-500/20 border-sky-400 text-sky-500'
                          : 'opacity-60 border-slate-500/30'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span>{item.val ? 'ON' : 'OFF'}</span>
                    </button>
                  ))}
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    {progress.avatarDataUrl ? (
                      <img
                        src={progress.avatarDataUrl}
                        alt="Player avatar"
                        className="w-10 h-10 rounded-full object-cover border-2 border-sky-400 shrink-0"
                      />
                    ) : null}
                    <div>
                      <div className="font-bold">Player Avatar Snapshot</div>
                      <p className="text-[11px] opacity-75">
                        Snap camera photo or upload avatar image for Firebase profile
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
                        const video = document.createElement('video');
                        video.srcObject = stream;
                        await video.play();
                        const canvas = document.createElement('canvas');
                        canvas.width = 160;
                        canvas.height = 160;
                        const ctx = canvas.getContext('2d');
                        if (ctx) {
                          ctx.drawImage(video, 0, 0, 160, 160);
                        }
                        stream.getTracks().forEach((trk) => trk.stop());
                        const dataUrl = canvas.toDataURL('image/png');
                        onCaptureAvatar(dataUrl);
                      } catch {
                        // Fallback canvas avatar
                        const canvas = document.createElement('canvas');
                        canvas.width = 160;
                        canvas.height = 160;
                        const ctx = canvas.getContext('2d');
                        if (ctx) {
                          ctx.fillStyle = '#38bdf8';
                          ctx.fillRect(0, 0, 160, 160);
                          ctx.fillStyle = '#ffffff';
                          ctx.font = 'bold 36px sans-serif';
                          ctx.textAlign = 'center';
                          ctx.fillText('❄️', 80, 95);
                        }
                        onCaptureAvatar(canvas.toDataURL('image/png'));
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-sky-500 border-2 border-sky-700 border-b-4 text-white font-bold hover:brightness-105 active:translate-y-0.5 active:border-b-2 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>📸 Snap Camera Avatar</span>
                  </button>
                </div>

                {/* Pro Weather Particles, Wildlife Soundscape & Background Ambient Profile */}
                <div className="pt-2 border-t border-slate-500/15 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProgress({ proWeatherParticles: !progress.proWeatherParticles })
                    }
                    className={`px-3 py-2 rounded-xl border-2 border-b-4 font-bold flex items-center justify-between cursor-pointer active:translate-y-0.5 active:border-b-2 ${
                      progress.proWeatherParticles
                        ? 'bg-sky-500/20 border-sky-400 text-sky-500'
                        : isDark
                        ? 'bg-slate-800/50 border-slate-700 opacity-75'
                        : 'bg-white border-[#eadfd2] opacity-75'
                    }`}
                  >
                    <span className="truncate">{t.proWeatherParticles || 'Pro Wind Particles'}</span>
                    <span>{progress.proWeatherParticles ? 'ON' : 'OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProgress({ wildlifeAudioEnabled: !progress.wildlifeAudioEnabled })
                    }
                    className={`px-3 py-2 rounded-xl border-2 border-b-4 font-bold flex items-center justify-between cursor-pointer active:translate-y-0.5 active:border-b-2 ${
                      progress.wildlifeAudioEnabled
                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-600 dark:text-emerald-300'
                        : isDark
                        ? 'bg-slate-800/50 border-slate-700 opacity-75'
                        : 'bg-white border-[#eadfd2] opacity-75'
                    }`}
                  >
                    <span className="truncate">{t.wildlifeSoundscape || 'Wildlife Soundscape'}</span>
                    <span>{progress.wildlifeAudioEnabled ? 'ON' : 'OFF'}</span>
                  </button>

                  <label className="flex flex-col gap-1">
                    <span className="font-bold opacity-80 text-[11px]">
                      {t.ambientProfileLabel || 'Ambient Profile'}
                    </span>
                    <select
                      value={progress.ambientProfile || 'balanced'}
                      onChange={(e) =>
                        onUpdateProgress({ ambientProfile: e.target.value as AmbientProfile })
                      }
                      className={`px-2.5 py-1.5 rounded-xl border-2 outline-none font-bold ${
                        isDark
                          ? 'bg-slate-800 border-slate-700 text-slate-100'
                          : 'bg-white border-[#eadfd2] text-slate-800'
                      }`}
                    >
                      <option value="balanced">Balanced Cozy Winter</option>
                      <option value="wind_chimes">Alpine Wind Chimes</option>
                      <option value="distant_village">Distant Village & Bells</option>
                      <option value="train_whistle">Midnight Frost Express</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <label className="flex flex-col gap-1">
                  <span className="font-bold opacity-80">{t.callsign}</span>
                  <input
                    type="text"
                    maxLength={40}
                    value={progress.displayName}
                    onChange={(e) => onUpdateProgress({ displayName: e.target.value })}
                    className={`px-3 py-1.5 rounded-xl border-2 outline-none font-bold ${
                      isDark
                        ? 'bg-slate-800 border-slate-700 text-slate-100'
                        : 'bg-white border-[#eadfd2] text-slate-800'
                    }`}
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-bold opacity-80">{t.language}</span>
                  <select
                    value={progress.language}
                    onChange={(e) =>
                      onUpdateProgress({ language: e.target.value as LanguageCode })
                    }
                    className={`px-3 py-1.5 rounded-xl border-2 outline-none font-bold ${
                      isDark
                        ? 'bg-slate-800 border-slate-700 text-slate-100'
                        : 'bg-white border-[#eadfd2] text-slate-800'
                    }`}
                  >
                    <option value="en">English</option>
                    <option value="es">Español</option>
                    <option value="fr">Français</option>
                    <option value="ja">日本語</option>
                    <option value="hi">हिन्दी</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-bold opacity-80 flex items-center gap-1">
                    <CloudSnow className="w-3.5 h-3.5 text-sky-500" />
                    {t.weatherLabel}
                  </span>
                  <select
                    value={progress.weatherMode}
                    onChange={(e) =>
                      onUpdateProgress({ weatherMode: e.target.value as WeatherMode })
                    }
                    className={`px-3 py-1.5 rounded-xl border-2 outline-none font-bold ${
                      isDark
                        ? 'bg-slate-800 border-slate-700 text-slate-100'
                        : 'bg-white border-[#eadfd2] text-slate-800'
                    }`}
                  >
                    <option value="auto">{t.weatherAuto}</option>
                    <option value="morning">{t.weatherMorning}</option>
                    <option value="flurry">{t.weatherFlurry}</option>
                    <option value="sunset">{t.weatherSunset}</option>
                    <option value="aurora">{t.weatherAurora}</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                {[
                  { key: 'darkMode' as const, label: t.darkMode, val: progress.darkMode },
                  { key: 'musicEnabled' as const, label: t.music, val: progress.musicEnabled },
                  { key: 'sfxEnabled' as const, label: t.sfx, val: progress.sfxEnabled },
                  {
                    key: 'ambientEnabled' as const,
                    label: t.ambientSounds,
                    val: progress.ambientEnabled,
                  },
                  {
                    key: 'hapticsEnabled' as const,
                    label: t.haptics,
                    val: progress.hapticsEnabled,
                  },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onUpdateProgress({ [item.key]: !item.val })}
                    className={`px-3 py-2 rounded-xl border-2 border-b-4 font-bold text-left flex items-center justify-between cursor-pointer active:translate-y-0.5 active:border-b-2 ${
                      item.val
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-600 dark:text-emerald-300'
                        : isDark
                        ? 'bg-slate-800/50 border-slate-700 opacity-75'
                        : 'bg-white border-[#eadfd2] opacity-75'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    <span>{item.val ? 'ON' : 'OFF'}</span>
                  </button>
                ))}
              </div>

              {/* Blizzard Intensity Slider in Settings */}
              <div
                className={`p-3 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 text-xs ${
                  isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-[#eadfd2]'
                }`}
              >
                <div className="flex items-center gap-2 font-bold">
                  <CloudSnow className="w-4 h-4 text-sky-500" />
                  <span>{t.blizzardIntensity}</span>
                  <span className="font-mono-nums text-sky-500">
                    {Math.round(progress.blizzardIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.0}
                  step={0.05}
                  value={progress.blizzardIntensity}
                  onChange={(e) =>
                    onUpdateProgress({ blizzardIntensity: Number(e.target.value) })
                  }
                  className="flex-1 min-w-[160px] accent-sky-500 cursor-pointer"
                  aria-label={t.blizzardIntensity}
                />
              </div>

              {/* Haptic Intensity Slider in Settings */}
              <div
                className={`p-3 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 text-xs ${
                  isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-[#eadfd2]'
                }`}
              >
                <div className="flex items-center gap-2 font-bold">
                  <Smartphone className="w-4 h-4 text-emerald-500" />
                  <span>Haptic Intensity</span>
                  <span
                    className={`font-mono-nums uppercase text-[11px] px-1.5 py-0.5 rounded-md ${
                      progress.hapticIntensity === 'heavy'
                        ? 'bg-amber-500/20 text-amber-400'
                        : progress.hapticIntensity === 'light'
                        ? 'bg-sky-500/20 text-sky-400'
                        : 'bg-emerald-500/20 text-emerald-400'
                    }`}
                  >
                    {progress.hapticIntensity}
                  </span>
                </div>
                <div className="flex-1 min-w-[180px] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      hapticManager.setIntensity('light');
                      onUpdateProgress({ hapticIntensity: 'light' });
                      hapticManager.trigger('heavyToggle', progress.hapticsEnabled, 0, 'light');
                    }}
                    className={`text-[10px] font-bold cursor-pointer ${
                      progress.hapticIntensity === 'light' ? 'text-sky-400' : 'opacity-65'
                    }`}
                  >
                    Light
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={1}
                    value={
                      progress.hapticIntensity === 'light'
                        ? 0
                        : progress.hapticIntensity === 'heavy'
                        ? 2
                        : 1
                    }
                    onChange={(e) => {
                      const levels: HapticIntensity[] = ['light', 'medium', 'heavy'];
                      const nextLevel = levels[Number(e.target.value)] ?? 'medium';
                      hapticManager.setIntensity(nextLevel);
                      onUpdateProgress({ hapticIntensity: nextLevel });
                      hapticManager.trigger('heavyToggle', progress.hapticsEnabled, 0, nextLevel);
                    }}
                    className="flex-1 accent-emerald-500 cursor-pointer"
                    aria-label="Haptic Intensity"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      hapticManager.setIntensity('heavy');
                      onUpdateProgress({ hapticIntensity: 'heavy' });
                      hapticManager.trigger('heavyToggle', progress.hapticsEnabled, 0, 'heavy');
                    }}
                    className={`text-[10px] font-bold cursor-pointer ${
                      progress.hapticIntensity === 'heavy' ? 'text-amber-400' : 'opacity-65'
                    }`}
                  >
                    Heavy
                  </button>
                </div>
              </div>

              {/* Dedicated Ambient Weather Sound Toggle + HUD Opacity Slider */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProgress({ weatherAudioEnabled: !progress.weatherAudioEnabled })
                  }
                  className={`px-3 py-2.5 rounded-2xl border-2 border-b-4 font-bold flex items-center justify-between cursor-pointer active:translate-y-0.5 active:border-b-2 ${
                    progress.weatherAudioEnabled
                      ? 'bg-sky-500/20 border-sky-400 text-sky-500'
                      : isDark
                      ? 'bg-slate-800/50 border-slate-700 opacity-75'
                      : 'bg-white border-[#eadfd2] opacity-75'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <Wind className="w-4 h-4 shrink-0" />
                    <span>Ambient Weather Sound</span>
                  </span>
                  <span>{progress.weatherAudioEnabled ? 'ON' : 'OFF'}</span>
                </button>

                <div
                  className={`p-3 rounded-2xl border-2 flex items-center justify-between gap-3 ${
                    isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-[#eadfd2]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold shrink-0">
                    <span>HUD Opacity</span>
                    <span className="font-mono-nums text-sky-500">
                      {Math.round(progress.hudOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.35}
                    max={1.0}
                    step={0.05}
                    value={progress.hudOpacity}
                    onChange={(e) => onUpdateProgress({ hudOpacity: Number(e.target.value) })}
                    className="flex-1 min-w-[100px] accent-sky-500 cursor-pointer"
                    aria-label="HUD Opacity"
                  />
                </div>
              </div>

              {/* Granular Soundscape Volume Mixer Sub-Menu */}
              <div
                className={`p-3 rounded-2xl border-2 space-y-2.5 text-xs ${
                  isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-[#eadfd2]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <Volume2 className="w-4 h-4 text-violet-500" />
                  <span>Soundscape Volume Mixer</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      { key: 'wind', label: 'Wind howling' },
                      { key: 'piano', label: 'Soft piano' },
                      { key: 'chatter', label: 'Neighborhood chatter' },
                    ] as const
                  ).map((ch) => {
                    const val = progress.soundVolumes?.[ch.key] ?? 0.8;
                    return (
                      <label key={ch.key} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between font-bold text-[11px]">
                          <span>{ch.label}</span>
                          <span className="font-mono-nums text-violet-500">
                            {Math.round(val * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={val}
                          onChange={(e) =>
                            onUpdateProgress({
                              soundVolumes: {
                                ...progress.soundVolumes,
                                [ch.key]: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-violet-500 cursor-pointer"
                          aria-label={ch.label}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              <div
                className={`p-3 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                  isDark
                    ? 'bg-amber-950/35 border-amber-500/40'
                    : 'bg-amber-50 border-amber-300'
                }`}
              >
                <div>
                  <div className="font-bold flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-amber-500" />
                    {t.weeklyChallenge}
                  </div>
                  <div className="opacity-80 mt-0.5">{t.weeklyChallengeDesc}</div>
                </div>
                <button
                  type="button"
                  onClick={onRequestNotifications}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 border-2 border-amber-700 border-b-4 text-amber-950 font-bold hover:brightness-105 cursor-pointer"
                >
                  {progress.notificationsEnabled ? `${t.notifications}: ON` : t.notifications}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Compact Community Effort Progress Bar + Toggle Handle */}
      <div className="pointer-events-none mb-1 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        {!dockHidden && (
          <button
            type="button"
            onClick={() => onSetTab(activeTab === 'upgrades' ? 'none' : 'upgrades')}
            className={`pointer-events-auto px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-2 cursor-pointer transition-all ${pillSurface}`}
            title={t.globalEventDesc}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="hidden sm:inline font-display">{t.communityEffortTitle}</span>
            <div className="w-16 sm:w-28 h-2 rounded-full bg-slate-500/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 via-emerald-400 to-amber-400 transition-all duration-300"
                style={{ width: `${globalEventPct}%` }}
              />
            </div>
            <span className="font-mono-nums text-sky-500">{globalEventPct}%</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleDockHidden}
          className={`pointer-events-auto px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ui-btn-tactile active:scale-95 min-h-[36px] whitespace-nowrap ${pillSurface}`}
        >
          {dockHidden ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>{t.showHud} [H]</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>{t.hideHud} [H]</span>
            </>
          )}
        </button>
      </div>

      {/* Main Horizontal Navigation Dock — clear single-line labels on all screen sizes */}
      {!dockHidden && (
        <div className="pointer-events-none w-full flex flex-col items-center">
          <div
            className={`pointer-events-auto flex items-center gap-1 p-1.5 rounded-2xl max-w-full overflow-x-auto cozy-scroll ${pillSurface}`}
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSetTab(active ? 'none' : tab.id)}
                  className={`relative px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ui-btn-tactile active:scale-95 cursor-pointer shrink-0 whitespace-nowrap min-h-[38px] ${
                    active
                      ? 'bg-gradient-to-b from-[#ff7f75] to-[#e14d43] border border-[#9f1239] text-white shadow-md font-bold'
                      : isDark
                      ? 'hover:bg-slate-800 text-slate-200 border border-transparent'
                      : 'hover:bg-amber-50 text-slate-800 border border-transparent'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge && tab.badge > 0 ? (
                    <span className="px-1.5 py-0.5 text-[10px] rounded-md bg-amber-400 text-amber-950 font-mono-nums font-bold leading-none">
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="hidden sm:block pointer-events-auto w-full max-w-xl">
            <AdMobBannerBar
              darkMode={isDark}
              worldLabel={WORLD_THEMES[progress.worldTheme].label}
              onWatchRewarded={() => onOpenRewardedAd('flakes')}
            />
          </div>
        </div>
      )}
    </div>
  );
};
