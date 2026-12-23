import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudSnow,
  Compass,
  Crown,
  Download,
  Flame,
  Gift,
  Globe2,
  Heart,
  History,
  Home,
  Lock,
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
  DAILY_QUEST_MASTER_REWARD,
  DailyChallengeDef,
  DailyLeaderboardEntry,
  DailyMission,
  DailyPuzzleDef,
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
import { AdMobBannerBar, AdMobNativeAdCard } from './AdMobManager';
import { GarageTab } from './GarageTab';
import {
  DailyChallengePanel,
  LuckyWheelPanel,
  RadioPlayerPanel,
  WeatherDynamicsPanel,
} from './AnalyticsAndWeatherPanels';
import { RenMechanicAvatar, ThemeWorldBadge } from './AnimeMascotSprites';
import { hapticManager } from '../utils/haptics';

import { getUpgradeCost, UpgradeField } from '../utils/upgrades';
export { getUpgradeCost };
export type { UpgradeField };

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
  dailyLeaderboard: DailyLeaderboardEntry[];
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
  onStartDailyPuzzle?: (puzzle: DailyPuzzleDef) => void;
  onOpenRewardedAd: (kind: 'flakes' | 'surge') => void;
  onSelectTrail: (trail: string) => void;
  onUpdateSoundscape: (soundscape: { distantWind: boolean; crackingIce: boolean; fireCrackle: boolean }) => void;
  onCaptureAvatar: (dataUrl: string) => void;
  onClaimMission: (missionId: string) => void;
  onClaimQuestMasterBonus?: () => void;
  onClaimAcademyBonus?: () => void;
  onClaimAcademyMathBonus?: () => void;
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
  onOpenSettings?: () => void;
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
  dailyLeaderboard,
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
  onStartDailyPuzzle,
  onOpenRewardedAd,
  onSelectTrail,
  onUpdateSoundscape,
  onCaptureAvatar,
  onClaimMission,
  onClaimQuestMasterBonus,
  onClaimAcademyBonus,
  onClaimAcademyMathBonus,
  onSelectColor,
  onSpinWheel,
  onRefreshLiveWeather,
  onUpdateProgress,
  onGoogleSignOut,
  onManualSync,
  onExportJson,
  onImportJson,
  onReplaySeed,
  onRequestNotifications,
  onOpenSettings,
}) => {
  const isDark = progress.darkMode;
  const [searchQuery, setSearchQuery] = useState('');
  const [questFilter, setQuestFilter] = useState<'all' | 'snow' | 'cottage' | 'mastery'>('all');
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

  const isKid = progress.kidMode;

  const categories: Array<{
    id: 'gear' | 'daily' | 'learn' | 'world' | 'profile';
    label: string;
    kidLabel: string;
    icon: React.ReactNode;
    defaultTab: Exclude<DockTab, 'none' | 'settings'>;
    tabIds: Array<Exclude<DockTab, 'none' | 'settings'>>;
    badge?: number;
  }> = [
    {
      id: 'gear',
      label: 'Plow & Gear',
      kidLabel: 'Truck',
      icon: <Truck className="w-4 h-4" />,
      defaultTab: 'garage',
      tabIds: ['garage', 'upgrades', 'buddies'],
    },
    {
      id: 'daily',
      label: 'Daily & Quests',
      kidLabel: 'Daily',
      icon: <Gift className="w-4 h-4" />,
      defaultTab: 'missions',
      tabIds: ['missions', 'challenge', 'wheel', 'festival'],
      badge: claimableCount + claimableFestCount + wheelReadyCount + challengeReadyCount,
    },
    {
      id: 'learn',
      label: 'Ranks',
      kidLabel: 'Ranks',
      icon: <Trophy className="w-4 h-4" />,
      defaultTab: 'daily_leaderboard',
      tabIds: ['daily_leaderboard', 'leaderboard'],
    },
    {
      id: 'world',
      label: 'World & Radio',
      kidLabel: 'World',
      icon: <Compass className="w-4 h-4" />,
      defaultTab: 'weather',
      tabIds: ['weather', 'radio'],
    },
    {
      id: 'profile',
      label: 'Backup & History',
      kidLabel: 'Save',
      icon: <Download className="w-4 h-4" />,
      defaultTab: 'history',
      tabIds: ['history', 'cloud'],
    },
  ];

  const tabs: Array<{
    id: Exclude<DockTab, 'none' | 'settings'>;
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
    { id: 'weather', label: t.weatherTab, icon: <Wind className="w-4 h-4" /> },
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
    { id: 'daily_leaderboard', label: t.dailyLeaderboard, icon: <Crown className="w-4 h-4 text-amber-400" /> },
    { id: 'leaderboard', label: t.leaderboard, icon: <Trophy className="w-4 h-4" /> },
    { id: 'cloud', label: 'Backup', icon: <Download className="w-4 h-4" /> },
    { id: 'history', label: t.history, icon: <History className="w-4 h-4" /> },
  ];

  const activeCategory = categories.find((c) =>
    activeTab !== 'none' && activeTab !== 'settings' && c.tabIds.includes(activeTab)
  );
  const categorySubTabs = activeCategory
    ? tabs.filter((tab) => activeCategory.tabIds.includes(tab.id))
    : [];

  return (
    <div className="fixed bottom-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[95vw] max-w-[880px] pointer-events-none">
      {/* Expandable Cartoon Drawer above Dock (capped to preserve open center playfield) */}
      {!dockHidden && activeTab !== 'none' && (
        <div
          className={`pointer-events-auto w-full mb-2 rounded-3xl p-3 sm:p-4 max-h-[36vh] sm:max-h-[42vh] overflow-y-auto cozy-scroll ${panelClass}`}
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

              {/* 6 Stylized 3D World Theme Switcher */}
              <div className="pt-2 border-t border-slate-500/15 space-y-2">
                <div className="text-xs font-bold">{t.worldThemeLabel}</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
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

              <AdMobNativeAdCard
                darkMode={isDark}
                placement="garage"
                worldLabel={WORLD_THEMES[progress.worldTheme].label}
                onAction={() => onOpenRewardedAd('flakes')}
              />
            </div>
          )}

          {/* DAILY SHIFT CHALLENGE & PROCEDURAL PUZZLE TAB */}
          {activeTab === 'challenge' && (
            <DailyChallengePanel
              t={t}
              progress={progress}
              onStartChallenge={onStartDailyChallenge}
              onStartPuzzle={onStartDailyPuzzle}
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
              favoriteResortId={progress.favoriteResortId}
              onChangeFavoriteResort={(favoriteResortId) => onUpdateProgress({ favoriteResortId })}
              onChangeIntensity={(val) => onUpdateProgress({ blizzardIntensity: val })}
              onRefreshLiveWeather={onRefreshLiveWeather}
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

          {/* DAILY QUEST BOARD & RANK TAB */}
          {activeTab === 'missions' && (() => {
            const claimedQuests = missions.filter((m) => m.claimed).length;
            const totalQuests = missions.length;
            const allQuestsClaimed = totalQuests > 0 && claimedQuests === totalQuests;
            const masterClaimedToday = progress.dailyQuestBonusDate === todayKey;
            const filteredQuests = missions.filter((m) => {
              if (questFilter === 'all') return true;
              if (questFilter === 'snow') return m.category === 'snow';
              if (questFilter === 'cottage') return m.category === 'cottage';
              return m.category === 'combo' || m.category === 'gift';
            });

            return (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold">{t.questBoardTitle}</h3>
                    <div className="text-[11px] opacity-75 font-mono-nums">
                      {todayKey} · {claimedQuests}/{totalQuests} {t.claimedLabel}
                    </div>
                  </div>
                  <div
                    className="px-3 py-1 rounded-xl text-xs font-bold border flex items-center gap-1.5"
                    style={{ borderColor: rank.color }}
                  >
                    <span>{rank.badge}</span>
                    <span className="font-display">{rank.title}</span>
                  </div>
                </div>

                {/* Quest Category Filter Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Quests' },
                      { id: 'snow', label: 'Snow Volume' },
                      { id: 'cottage', label: 'Cottages' },
                      { id: 'mastery', label: 'Combos & Gifts' },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setQuestFilter(btn.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        questFilter === btn.id
                          ? 'bg-sky-600 border-sky-400 text-white'
                          : isDark
                          ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-slate-500'
                          : 'bg-slate-100 border-slate-200 text-slate-700 hover:border-sky-300'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredQuests.map((m) => {
                    const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
                    const ready = !m.claimed && m.progress >= m.target;
                    const titleText =
                      (t[m.titleKey as keyof Translations] as string) || m.titleKey;
                    const categoryLabel =
                      m.category === 'snow'
                        ? 'Snow Volume'
                        : m.category === 'cottage'
                        ? 'Cottage Lighting'
                        : m.category === 'combo'
                        ? 'Combo Mastery'
                        : 'Bonus Crates';
                    const unitSuffix = m.unitLabel === 'm³' ? ' m³' : '';

                    return (
                      <div
                        key={m.id}
                        className={`p-3 rounded-2xl border flex flex-col justify-between gap-2 ${
                          ready
                            ? isDark
                              ? 'bg-amber-950/35 border-amber-400/70'
                              : 'bg-[#fffaf0] border-amber-400'
                            : isDark
                            ? 'bg-slate-800/75 border-slate-700'
                            : 'bg-white border-[#eadfd2]'
                        }`}
                      >
                        <div>
                          <div className="text-[10px] font-semibold opacity-65 flex items-center gap-1.5">
                            {m.category === 'cottage' ? (
                              <Home className="w-3 h-3 text-amber-500" />
                            ) : (
                              <CloudSnow className="w-3 h-3 text-sky-500" />
                            )}
                            <span>{categoryLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-nums">+{m.reward} ❄️</span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2 text-xs font-bold">
                            <span className="truncate">{titleText}</span>
                            <span className="font-mono-nums text-sky-500 shrink-0">
                              {Math.min(m.progress, m.target)}/{m.target}{unitSuffix} ({pct}%)
                            </span>
                          </div>
                        </div>

                        <div className="h-2 rounded-full bg-slate-500/20 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              m.claimed
                                ? 'bg-emerald-400'
                                : ready
                                ? 'bg-gradient-to-r from-amber-400 to-rose-400'
                                : 'bg-gradient-to-r from-[#58c9a8] to-[#5aa9e6]'
                            }`}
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

                {/* Daily Quest Master Chest Milestone */}
                <div
                  className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                    masterClaimedToday
                      ? isDark
                        ? 'bg-emerald-950/35 border-emerald-500/40'
                        : 'bg-emerald-50 border-emerald-300'
                      : allQuestsClaimed
                      ? isDark
                        ? 'bg-amber-950/45 border-amber-400'
                        : 'bg-amber-50 border-amber-400'
                      : isDark
                      ? 'bg-slate-800/60 border-slate-700'
                      : 'bg-[#fffaf2] border-[#eadfd2]'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Gift className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>{t.questMasterBonusTitle}</span>
                      <span className="font-mono-nums text-amber-500">+{DAILY_QUEST_MASTER_REWARD} ❄️</span>
                    </div>
                    <p className="text-[11px] opacity-75">{t.questMasterBonusDesc}</p>
                    <div className="h-1.5 max-w-xs rounded-full bg-slate-500/20 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all"
                        style={{
                          width: `${Math.round((claimedQuests / Math.max(1, totalQuests)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={masterClaimedToday || !allQuestsClaimed || !onClaimQuestMasterBonus}
                    onClick={() => onClaimQuestMasterBonus?.()}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border-2 border-b-4 transition-all shrink-0 ${
                      masterClaimedToday
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-500 cursor-default'
                        : allQuestsClaimed
                        ? 'bg-gradient-to-r from-amber-400 to-rose-400 border-amber-700 text-white hover:brightness-105 active:translate-y-0.5 cursor-pointer'
                        : 'bg-slate-500/15 border-slate-400/25 opacity-55 cursor-not-allowed'
                    }`}
                  >
                    {masterClaimedToday ? `✓ ${t.claimedLabel}` : t.claimMasterBonus}
                  </button>
                </div>
              </div>
            );
          })()}

          {/* DAILY COMPETITIVE LEADERBOARD TAB */}
          {activeTab === 'daily_leaderboard' && (() => {
            const now = new Date();
            const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
            const msLeft = Math.max(0, midnight.getTime() - now.getTime());
            const hrsLeft = Math.floor(msLeft / 3600000);
            const minsLeft = Math.floor((msLeft % 3600000) / 60000);
            const myDailyScore =
              progress.dailyScoreDate === todayKey ? progress.dailyScoreTotal : 0;
            const myDailyRuns =
              progress.dailyScoreDate === todayKey ? progress.dailyRunsToday : 0;
            const myDailyCombo =
              progress.dailyScoreDate === todayKey ? progress.dailyBestCombo : 1;
            const myRankIdx = user
              ? dailyLeaderboard.findIndex((e) => e.ownerId === user.uid)
              : -1;
            const topThree = dailyLeaderboard.slice(0, 3);
            const medals = ['🥇', '🥈', '🥉'];

            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center shrink-0">
                      <Crown className="w-4 h-4 text-amber-500" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold leading-tight">
                        {t.dailyLeaderboard}
                      </h3>
                      <p className="text-[11px] opacity-75 font-mono-nums flex items-center gap-1.5">
                        <span>{todayKey}</span>
                        <span>·</span>
                        <Clock className="w-3 h-3 inline shrink-0" />
                        <span>
                          Resets in {hrsLeft}h {minsLeft}m
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSetTab('leaderboard')}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                        isDark
                          ? 'bg-slate-800 border-slate-600 text-slate-200 hover:border-sky-400'
                          : 'bg-white border-[#dccab4] text-slate-800 hover:border-sky-400'
                      }`}
                    >
                      <Trophy className="w-3.5 h-3.5 text-amber-500" />
                      <span>All-Time</span>
                    </button>
                    <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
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
                </div>

                {/* Pinned Personal Daily Standing */}
                <div
                  className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                    isDark
                      ? 'bg-sky-950/55 border-sky-500/45 text-slate-100'
                      : 'bg-sky-50 border-sky-300 text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-nums font-bold text-sm text-sky-500">
                      {myRankIdx >= 0 ? `#${myRankIdx + 1}` : 'YOU'}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold truncate">
                        {progress.displayName || 'CozyPlower'}
                      </div>
                      <div className="text-[11px] opacity-75 font-mono-nums">
                        {myDailyRuns} {myDailyRuns === 1 ? 'lane' : 'lanes'} today · Best x{myDailyCombo}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right font-mono-nums">
                      <div className="text-[10px] opacity-70 font-semibold">Today&apos;s Score</div>
                      <div className="text-sm font-bold text-rose-500">
                        {myDailyScore.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Top 3 Podium Cards */}
                {topThree.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {topThree.map((entry, idx) => {
                      const pal = TRUCK_PALETTE[entry.truckColor] || TRUCK_PALETTE.coral;
                      const isMe = Boolean(user && entry.ownerId === user.uid);
                      const ringClass =
                        idx === 0
                          ? isDark
                            ? 'bg-amber-950/45 border-amber-400/75'
                            : 'bg-amber-50 border-amber-400'
                          : idx === 1
                          ? isDark
                            ? 'bg-slate-800/80 border-slate-400/60'
                            : 'bg-slate-50 border-slate-300'
                          : isDark
                          ? 'bg-orange-950/40 border-orange-400/60'
                          : 'bg-orange-50 border-orange-300';
                      return (
                        <div
                          key={entry.ownerId}
                          className={`p-2.5 rounded-2xl border flex items-center justify-between sm:flex-col sm:text-center gap-1.5 text-xs ${ringClass} ${
                            isMe ? 'ring-2 ring-sky-400' : ''
                          }`}
                        >
                          <div className="flex items-center sm:flex-col gap-1.5 min-w-0">
                            <span className="text-lg leading-none" aria-hidden="true">
                              {medals[idx]}
                            </span>
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                                style={{ backgroundColor: pal.body }}
                              />
                              <span className="font-bold truncate">{entry.displayName}</span>
                            </div>
                          </div>
                          <div className="font-mono-nums text-right sm:text-center shrink-0">
                            <div className="font-bold text-sm text-rose-500">
                              {entry.dailyScore.toLocaleString()}
                            </div>
                            <div className="text-[10px] opacity-75">
                              {entry.runsToday} {entry.runsToday === 1 ? 'run' : 'runs'} · x{entry.bestCombo}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Ranked Daily List */}
                {dailyLeaderboard.length === 0 ? (
                  <p className="text-xs opacity-75 py-4 text-center">
                    No daily scores posted yet for {todayKey}. Complete a snow lane to claim #1!
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {dailyLeaderboard.slice(0, 25).map((entry, idx) => {
                      const isMe = Boolean(user && entry.ownerId === user.uid);
                      const pal = TRUCK_PALETTE[entry.truckColor] || TRUCK_PALETTE.coral;
                      return (
                        <div
                          key={entry.ownerId}
                          className={`px-3 py-2 rounded-2xl border flex items-center justify-between text-xs ${
                            isMe
                              ? isDark
                                ? 'bg-sky-900/45 border-sky-400/75'
                                : 'bg-amber-50 border-amber-400'
                              : isDark
                              ? 'bg-slate-800/55 border-slate-700'
                              : 'bg-white border-[#eadfd2]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono-nums font-bold w-6 opacity-75">
                              #{idx + 1}
                            </span>
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/20"
                              style={{ backgroundColor: pal.body }}
                            />
                            <span className="font-bold truncate">{entry.displayName}</span>
                          </div>
                          <div className="flex items-center gap-3 font-mono-nums shrink-0">
                            <span className="hidden sm:inline opacity-70">
                              {entry.runsToday} runs · best {entry.bestRunScore.toLocaleString()}
                            </span>
                            <span className="opacity-70">x{entry.bestCombo}</span>
                            <span className="font-bold text-rose-500">
                              {entry.dailyScore.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* LEADERBOARD TAB */}
          {activeTab === 'leaderboard' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold">{t.leaderboard}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSetTab('daily_leaderboard')}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                      isDark
                        ? 'bg-slate-800 border-slate-600 text-amber-300 hover:border-amber-400'
                        : 'bg-amber-50 border-amber-300 text-amber-900 hover:border-amber-500'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5 text-amber-500" />
                    <span>{t.dailyLeaderboard}</span>
                  </button>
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
              </div>

              {leaderboard.length === 0 ? (
                <p className="text-xs opacity-70 py-4 text-center">
                  Complete a snow lane to post your high score!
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

          {/* LOCAL BACKUP & EXPORT TAB */}
          {activeTab === 'cloud' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold">Offline Save &amp; Backup</h3>
                  <p className="text-xs opacity-75 font-medium">
                    Progress saves automatically on this device. Export JSON anytime to back up or transfer.
                  </p>
                </div>

                {user && (
                  <div className="flex items-center gap-2">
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
                  </div>
                )}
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

          {/* Settings merged into SettingsModal */}
        </div>
      )}

      {/* Compact Community Effort Progress Bar + Toggle Handle */}
      <div className="pointer-events-none mb-1 flex items-center justify-center gap-1.5">
        {!dockHidden && (
          <button
            type="button"
            onClick={() => onSetTab(activeTab === 'upgrades' ? 'none' : 'upgrades')}
            className={`pointer-events-auto px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all min-h-[32px] ${pillSurface}`}
            title={t.globalEventDesc}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="hidden sm:inline font-display">{t.communityEffortTitle}</span>
            <div className="w-14 sm:w-24 h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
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
          className={`pointer-events-auto px-3 py-1 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer ui-btn-tactile active:scale-95 min-h-[32px] whitespace-nowrap ${pillSurface}`}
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

      {/* Clean 5-Category Navigation Dock + Contextual Sub-Tabs */}
      {!dockHidden && (
        <div className="pointer-events-none w-full flex flex-col items-center gap-1">
          {categorySubTabs.length > 0 && (
            <div
              className={`pointer-events-auto flex items-center gap-1 px-1.5 py-1 rounded-2xl max-w-full overflow-x-auto cozy-scroll ${pillSurface}`}
            >
              {categorySubTabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSetTab(active ? 'none' : tab.id)}
                    className={`relative px-2.5 sm:px-3 ${
                      isKid ? 'py-2 text-sm min-h-[40px]' : 'py-1.5 text-xs min-h-[34px]'
                    } rounded-xl font-semibold flex items-center gap-1.5 ui-btn-tactile active:scale-95 cursor-pointer shrink-0 whitespace-nowrap ${
                      active
                        ? 'bg-sky-600 border border-sky-300 text-white shadow-sm font-bold'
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
          )}

          <div
            className={`pointer-events-auto flex items-center gap-1 p-1 sm:p-1.5 rounded-2xl max-w-full overflow-x-auto cozy-scroll ${pillSurface}`}
          >
            {categories.map((cat) => {
              const active = activeCategory?.id === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSetTab(active ? 'none' : cat.defaultTab)}
                  className={`relative px-2.5 sm:px-3.5 ${
                    isKid ? 'py-2.5 text-sm min-h-[44px]' : 'py-1.5 sm:py-2 text-xs min-h-[38px]'
                  } rounded-xl font-bold flex items-center gap-1.5 ui-btn-tactile active:scale-95 cursor-pointer shrink-0 whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-b from-[#ff7f75] to-[#e14d43] border border-[#9f1239] text-white shadow-md'
                      : isDark
                      ? 'hover:bg-slate-800 text-slate-200 border border-transparent'
                      : 'hover:bg-amber-50 text-slate-800 border border-transparent'
                  }`}
                >
                  {cat.icon}
                  <span>{isKid ? cat.kidLabel : cat.label}</span>
                  {cat.badge && cat.badge > 0 ? (
                    <span className="px-1.5 py-0.5 text-[10px] rounded-md bg-amber-400 text-amber-950 font-mono-nums font-bold leading-none">
                      {cat.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label={t.settings}
                title={t.settings}
                className={`px-2.5 ${
                  isKid ? 'py-2.5 text-sm min-h-[44px]' : 'py-1.5 sm:py-2 text-xs min-h-[38px]'
                } rounded-xl font-bold flex items-center gap-1.5 ui-btn-tactile active:scale-95 cursor-pointer shrink-0 whitespace-nowrap ${
                  isDark
                    ? 'hover:bg-slate-800 text-sky-300 border border-transparent'
                    : 'hover:bg-sky-50 text-sky-700 border border-transparent'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span className="hidden sm:inline">{t.settings}</span>
              </button>
            )}
          </div>

          {activeTab === 'none' && (
            <div className="hidden md:block pointer-events-auto w-full max-w-xl">
              <AdMobBannerBar
                darkMode={isDark}
                worldLabel={WORLD_THEMES[progress.worldTheme].label}
                onWatchRewarded={() => onOpenRewardedAd('flakes')}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
