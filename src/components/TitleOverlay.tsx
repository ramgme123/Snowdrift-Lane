import React, { Suspense, useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronUp,
  CloudSnow,
  Flame,
  Gift,
  Map as MapIcon,
  Moon,
  Play,
  Settings,
  Sparkles,
  Sun,
  Trophy,
  Truck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import {
  DAILY_QUEST_MASTER_REWARD,
  DailyChallengeDef,
  DailyMission,
  DailyPuzzleDef,
  getDailyChallengeForDate,
  getDailyPuzzleForDate,
  getDailySeedForecast,
  getDailyStreakReward,
  getLocalDateKey,
  getPlayerRank,
  LanguageCode,
  LiveWeatherForecast,
  PlayerProgress,
  resolveWeatherForHour,
  WeatherMode,
  WORLD_THEMES,
  WorldTheme,
} from '../types/game';
import { YukiAvatar } from './AnimeMascotSprites';

const LazyPlowAcademyPanel = React.lazy(() =>
  import('./PlowAcademyPanel').then((m) => ({ default: m.PlowAcademyPanel }))
);
const LazyLevelMapModal = React.lazy(() =>
  import('./LevelMapModal').then((m) => ({ default: m.LevelMapModal }))
);
const LazyTrophyModal = React.lazy(() =>
  import('./TrophyModal').then((m) => ({ default: m.TrophyModal }))
);
const LazyTruckShowroomModal = React.lazy(() =>
  import('./TruckShowroomModal').then((m) => ({ default: m.TruckShowroomModal }))
);

interface TitleOverlayProps {
  t: Translations;
  progress: PlayerProgress;
  missions?: DailyMission[];
  streakJustClaimed: number | null;
  liveWeather: LiveWeatherForecast | null;
  onClaimStreak: () => void;
  onStart: () => void;
  onStartDailySeed: (seed: string, weatherMode: WeatherMode) => void;
  onChangeWorldTheme: (theme: WorldTheme) => void;
  onStartChallenge: (challenge: DailyChallengeDef) => void;
  onStartPuzzle: (puzzle: DailyPuzzleDef) => void;
  onClaimAcademyBonus: () => void;
  onClaimAcademyMathBonus: () => void;
  onOpenSettings: () => void;
  onToggleDark: () => void;
  onToggleMusic: () => void;
  onChangeLang: (lang: LanguageCode) => void;
  onChangeWeather: (mode: WeatherMode) => void;
  onUpdateProgress?: (patch: Partial<PlayerProgress>) => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  t,
  progress,
  missions = [],
  streakJustClaimed,
  liveWeather,
  onClaimStreak,
  onStart,
  onStartDailySeed,
  onChangeWorldTheme,
  onStartChallenge,
  onStartPuzzle,
  onClaimAcademyBonus,
  onClaimAcademyMathBonus,
  onOpenSettings,
  onToggleDark,
  onToggleMusic,
  onChangeLang,
  onChangeWeather,
  onUpdateProgress,
}) => {
  const [dailyOpen, setDailyOpen] = useState(false);
  const [academyOpen, setAcademyOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [trophyOpen, setTrophyOpen] = useState(false);
  const [showroomOpen, setShowroomOpen] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        if (academyOpen || dailyOpen || mapOpen || trophyOpen || showroomOpen || document.querySelector('[role="dialog"]')) return;
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onStart, academyOpen, dailyOpen, mapOpen, trophyOpen, showroomOpen]);

  const isDark = progress.darkMode;
  const rank = getPlayerRank(progress.levelsCompleted, progress.highScore);
  const currentPhase = resolveWeatherForHour(progress.weatherMode, new Date().getHours());
  const todayKey = getLocalDateKey();
  const canClaimStreak = progress.streakClaimedDate !== todayKey;
  const dailyRewardAmount = getDailyStreakReward(progress.streakDays);
  const dailyForecast = getDailySeedForecast(todayKey);
  const dailyBonusClaimed = progress.dailyWeatherBonusDate === todayKey;
  const dailyChallenge = getDailyChallengeForDate(todayKey);
  const dailyChallengeDone = progress.dailyChallengeDoneDate === todayKey;
  const dailyPuzzle = getDailyPuzzleForDate(todayKey);
  const dailyPuzzleDone = progress.dailyPuzzleDoneDate === todayKey;
  const hasDailyAction =
    canClaimStreak || !dailyBonusClaimed || !dailyChallengeDone || !dailyPuzzleDone;

  const weatherLabels: Record<typeof currentPhase, string> = {
    morning: t.weatherMorning,
    flurry: t.weatherFlurry,
    sunset: t.weatherSunset,
    aurora: t.weatherAurora,
    morning_fog: t.weatherMorningFog,
  };

  // Crisp solid high-contrast surfaces (no backdrop-filter or muddy translucency over WebGL)
  const pillClass = isDark
    ? 'bg-[#0f172a] text-slate-50 border border-slate-500 shadow-lg'
    : 'bg-[#fffdf8] text-slate-900 border border-[#d6c2a8] shadow-lg';

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between pointer-events-none p-2.5 sm:p-4">
      {/* Slim Top Perimeter Utility Bar */}
      <div className="flex items-center justify-between gap-2 pointer-events-none">
        <div
          className={`pointer-events-auto px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 min-h-[40px] min-w-0 ${pillClass}`}
        >
          <span aria-hidden="true">❄️</span>
          <span className="font-mono-nums font-bold">
            {progress.snowflakes.toLocaleString()}
          </span>
          <span aria-hidden="true" className="opacity-35">·</span>
          <span className="flex items-center gap-1 min-w-0">
            <span>{rank.badge}</span>
            <span className="hidden md:inline font-display font-bold truncate">{rank.title}</span>
          </span>
          <span aria-hidden="true" className="opacity-35">·</span>
          <span className="inline-flex items-center gap-1 font-mono-nums font-bold text-amber-500">
            <Flame className="w-3.5 h-3.5 fill-amber-400 shrink-0" />
            <span>{progress.streakDays}d</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
          <div className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold min-h-[40px] ${pillClass}`}>
            <CloudSnow className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            <select
              aria-label={t.weatherLabel}
              value={progress.weatherMode}
              onChange={(e) => onChangeWeather(e.target.value as WeatherMode)}
              className="bg-transparent outline-none cursor-pointer font-semibold max-w-[136px] truncate"
            >
              <option value="auto" className="text-slate-900">
                {t.weatherAuto} · {weatherLabels[currentPhase]}
              </option>
              <option value="morning" className="text-slate-900">
                {t.weatherMorning}
              </option>
              <option value="morning_fog" className="text-slate-900">
                {t.weatherMorningFog}
              </option>
              <option value="flurry" className="text-slate-900">
                {t.weatherFlurry}
              </option>
              <option value="sunset" className="text-slate-900">
                {t.weatherSunset}
              </option>
              <option value="aurora" className="text-slate-900">
                {t.weatherAurora}
              </option>
            </select>
          </div>

          <select
            aria-label={t.language}
            value={progress.language}
            onChange={(e) => onChangeLang(e.target.value as LanguageCode)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold outline-none cursor-pointer min-h-[40px] ${pillClass}`}
          >
            <option value="en" className="text-slate-900">EN</option>
            <option value="es" className="text-slate-900">ES</option>
            <option value="fr" className="text-slate-900">FR</option>
            <option value="ja" className="text-slate-900">日本語</option>
            <option value="hi" className="text-slate-900">हिन्दी</option>
          </select>

          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={t.music}
            title={t.music}
            className={`p-2 rounded-xl ui-btn-tactile active:scale-95 cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center ${pillClass}`}
          >
            {progress.musicEnabled ? <Volume2 className="w-4 h-4 text-sky-500" /> : <VolumeX className="w-4 h-4 opacity-60" />}
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={t.darkMode}
            title={t.darkMode}
            className={`p-2 rounded-xl ui-btn-tactile active:scale-95 cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center ${pillClass}`}
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-indigo-500" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settings}
            title={t.settings}
            className={`p-2 rounded-xl ui-btn-tactile active:scale-95 cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center ${pillClass}`}
          >
            <Settings className="w-4 h-4 text-sky-500" />
          </button>
        </div>
      </div>

      {/* Slim Bottom-Edge Dock ONLY — keeps >=82% of center 3D scene completely unobstructed */}
      <div className="flex flex-col items-center justify-end mt-auto gap-2 pointer-events-none">
        {/* Optional Expandable Daily Bonuses Drawer (opens ONLY on click) */}
        {dailyOpen && (
          <div
            className={`pointer-events-auto w-full max-w-[520px] max-h-[30vh] sm:max-h-[35vh] overflow-y-auto cozy-scroll p-2.5 sm:p-3 rounded-2xl border-2 border-b-4 shadow-2xl space-y-2 ${
              isDark
                ? 'bg-[#171e36]/96 border-[#47568a] text-slate-100'
                : 'bg-[#fffdf8]/97 border-[#dccab4] text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="font-display flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-amber-500" />
                <span>Daily Rewards & Challenges</span>
              </span>
              <button
                type="button"
                onClick={() => setDailyOpen(false)}
                className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
                aria-label="Close daily panel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div
                className={`p-2 rounded-xl border text-left flex items-center justify-between gap-1.5 ${
                  isDark ? 'bg-slate-800/80 border-slate-600' : 'bg-[#fff7ec] border-[#e8d7c3]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate">{t.streakLabel}</div>
                  <div className="text-[10px] opacity-75 font-mono-nums">
                    {progress.streakDays}d · {progress.streakMultiplier}x
                  </div>
                </div>
                {canClaimStreak ? (
                  <button
                    type="button"
                    onClick={onClaimStreak}
                    className="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-400 border border-amber-700 text-amber-950 cursor-pointer"
                  >
                    +{dailyRewardAmount}
                  </button>
                ) : (
                  <span className="shrink-0 text-[10px] font-bold text-emerald-500">✓</span>
                )}
              </div>

              <div
                className={`p-2 rounded-xl border text-left flex items-center justify-between gap-1.5 ${
                  isDark ? 'bg-slate-800/80 border-slate-600' : 'bg-[#f4faff] border-sky-200'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate">{dailyForecast.seed}</div>
                  <div className="text-[10px] opacity-75 font-mono-nums">
                    {dailyBonusClaimed ? `✓ ${t.dailyWeatherDone}` : `+${dailyForecast.bonusFlakes} ❄️`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartDailySeed(dailyForecast.seed, dailyForecast.weatherMode)}
                  className="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-sky-500 border border-sky-700 text-white cursor-pointer"
                >
                  {t.playDailySeed}
                </button>
              </div>

              <div
                className={`p-2 rounded-xl border text-left flex items-center justify-between gap-1.5 ${
                  isDark ? 'bg-rose-950/50 border-rose-500/50' : 'bg-[#fff4f3] border-rose-200'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate">
                    {dailyChallenge.badge} {dailyChallenge.title}
                  </div>
                  <div className="text-[10px] opacity-75 truncate">
                    {dailyChallengeDone ? `✓ ${t.dailyChallengeDone}` : `+${dailyChallenge.rewardFlakes} ❄️`}
                    {liveWeather ? ` · ${liveWeather.temperatureC}°C` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartChallenge(dailyChallenge)}
                  className="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-rose-500 border border-rose-700 text-white cursor-pointer"
                >
                  {t.dailyChallengePlay}
                </button>
              </div>

              <div
                className={`p-2 rounded-xl border text-left flex items-center justify-between gap-1.5 ${
                  isDark ? 'bg-sky-950/50 border-sky-400/50' : 'bg-[#eef8ff] border-sky-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate">
                    {dailyPuzzle.badge} {dailyPuzzle.title}
                  </div>
                  <div className="text-[10px] opacity-75 font-mono-nums truncate">
                    {dailyPuzzleDone ? `✓ ${t.dailyPuzzleDone}` : `+${dailyPuzzle.bonusFlakes} ❄️ · ${dailyPuzzle.seed}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartPuzzle(dailyPuzzle)}
                  className="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-sky-600 border border-sky-800 text-white cursor-pointer"
                >
                  {t.dailyPuzzlePlay}
                </button>
              </div>
            </div>

            {missions.length > 0 && (
              <div
                className={`p-2 rounded-xl border flex items-center justify-between gap-2 text-left ${
                  isDark ? 'bg-slate-800/75 border-slate-600' : 'bg-[#f8fafc] border-slate-200'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="truncate">{t.questBoardTitle}</span>
                    <span className="font-mono-nums text-amber-500 shrink-0">
                      {missions.filter((m) => m.claimed).length}/{missions.length} · +{DAILY_QUEST_MASTER_REWARD} ❄️
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all"
                      style={{
                        width: `${Math.round(
                          (missions.filter((m) => m.progress >= m.target).length /
                            Math.max(1, missions.length)) *
                            100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="sm:hidden flex items-center justify-between gap-2 pt-1 border-t border-slate-500/20 text-[11px] font-bold">
              <span className="flex items-center gap-1">
                <CloudSnow className="w-3.5 h-3.5 text-sky-500" />
                <span>{t.weatherLabel}</span>
              </span>
              <select
                aria-label={t.weatherLabel}
                value={progress.weatherMode}
                onChange={(e) => onChangeWeather(e.target.value as WeatherMode)}
                className="px-2 py-1 rounded-lg border border-slate-500/35 bg-transparent outline-none cursor-pointer font-bold"
              >
                <option value="auto" className="text-slate-900">
                  {t.weatherAuto} · {weatherLabels[currentPhase]}
                </option>
                <option value="morning" className="text-slate-900">
                  {t.weatherMorning}
                </option>
                <option value="morning_fog" className="text-slate-900">
                  {t.weatherMorningFog}
                </option>
                <option value="flurry" className="text-slate-900">
                  {t.weatherFlurry}
                </option>
                <option value="sunset" className="text-slate-900">
                  {t.weatherSunset}
                </option>
                <option value="aurora" className="text-slate-900">
                  {t.weatherAurora}
                </option>
              </select>
            </div>

            {streakJustClaimed !== null && (
              <div className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-amber-400 to-rose-400 text-white font-display font-bold text-[11px] flex items-center justify-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span className="font-mono-nums">
                  +{streakJustClaimed.toLocaleString()} ❄️ · {progress.streakMultiplier}x!
                </span>
              </div>
            )}
          </div>
        )}

        {/* Compact Bottom Launch Bar */}
        <div
          className={`pointer-events-auto w-full max-w-[740px] px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl border shadow-2xl ${
            isDark
              ? 'bg-[#0f172a] border-slate-500 text-slate-50'
              : 'bg-[#fffdf8] border-[#d6c2a8] text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <YukiAvatar className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" mood="excited" />
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-xl font-bold tracking-tight leading-tight truncate">
                  Snowdrift Lane
                </h1>
                <p
                  className={`mt-0.5 text-[11px] font-medium truncate ${
                    isDark ? 'text-sky-200/90' : 'text-slate-600'
                  }`}
                >
                  {WORLD_THEMES[progress.worldTheme].badge} {WORLD_THEMES[progress.worldTheme].label} · Lv.{progress.levelsCompleted + 1}
                  <span className="hidden sm:inline"> · {t.controlHint}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {onUpdateProgress && (
                <button
                  type="button"
                  onClick={() => setShowroomOpen(true)}
                  aria-label="3D Plow Garage"
                  title="3D Plow Garage"
                  className={`px-2.5 py-2 rounded-xl border font-bold flex items-center justify-center cursor-pointer ui-btn-tactile active:scale-95 ${
                    progress.kidMode ? 'min-h-[46px] min-w-[46px]' : 'min-h-[40px] sm:min-h-[42px]'
                  } ${
                    isDark
                      ? 'bg-slate-800 border-slate-600 text-cyan-300 hover:border-cyan-400'
                      : 'bg-cyan-50 border-cyan-300 text-cyan-900 hover:border-cyan-500'
                  }`}
                >
                  <Truck className="w-4 h-4 shrink-0" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setMapOpen(true)}
                aria-label="Trail Map"
                title="Trail Map"
                className={`px-2.5 py-2 rounded-xl border font-bold flex items-center justify-center cursor-pointer ui-btn-tactile active:scale-95 ${
                  progress.kidMode ? 'min-h-[46px] min-w-[46px]' : 'min-h-[40px] sm:min-h-[42px]'
                } ${
                  isDark
                    ? 'bg-slate-800 border-slate-600 text-emerald-300 hover:border-emerald-400'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:border-emerald-500'
                }`}
              >
                <MapIcon className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setTrophyOpen(true)}
                aria-label="Trophies"
                title="Trophies"
                className={`px-2.5 py-2 rounded-xl border font-bold flex items-center justify-center cursor-pointer ui-btn-tactile active:scale-95 ${
                  progress.kidMode ? 'min-h-[46px] min-w-[46px]' : 'min-h-[40px] sm:min-h-[42px]'
                } ${
                  isDark
                    ? 'bg-slate-800 border-slate-600 text-amber-300 hover:border-amber-400'
                    : 'bg-amber-50 border-amber-300 text-amber-900 hover:border-amber-500'
                }`}
              >
                <Trophy className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setAcademyOpen(true)}
                className={`px-2.5 sm:px-3 py-2 rounded-xl border font-bold flex items-center gap-1 cursor-pointer ui-btn-tactile active:scale-95 whitespace-nowrap ${
                  progress.kidMode
                    ? 'text-sm min-h-[46px]'
                    : 'text-xs min-h-[40px] sm:min-h-[42px]'
                } ${
                  isDark
                    ? 'bg-slate-800 border-slate-600 text-sky-300 hover:border-sky-400'
                    : 'bg-sky-50 border-sky-300 text-sky-900 hover:border-sky-500'
                }`}
              >
                <BookOpen className="w-4 h-4 text-sky-500 shrink-0" />
                <span className={progress.kidMode ? 'inline' : 'hidden sm:inline'}>Learn</span>
              </button>

              <button
                type="button"
                onClick={() => setDailyOpen((v) => !v)}
                className={`relative px-2.5 sm:px-3 py-2 rounded-xl border font-bold flex items-center gap-1 cursor-pointer ui-btn-tactile active:scale-95 whitespace-nowrap ${
                  progress.kidMode
                    ? 'text-sm min-h-[46px]'
                    : 'text-xs min-h-[40px] sm:min-h-[42px]'
                } ${
                  isDark
                    ? 'bg-slate-800 border-slate-600 text-amber-200 hover:border-amber-400'
                    : 'bg-amber-50 border-amber-300 text-amber-900 hover:border-amber-500'
                }`}
              >
                <Gift className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Daily</span>
                {hasDailyAction && (
                  <span className="px-1 py-0.5 rounded-md bg-rose-500 text-white text-[9px] font-bold uppercase tracking-wide">
                    New
                  </span>
                )}
                <ChevronUp
                  className={`w-3.5 h-3.5 transition-transform ${dailyOpen ? 'rotate-180' : ''}`}
                />
              </button>

              <button
                type="button"
                onClick={onStart}
                className={`rounded-xl font-display font-bold text-white bg-gradient-to-b from-[#34d399] to-[#059669] border border-[#065f46] hover:brightness-105 ui-btn-tactile active:scale-95 shadow-lg flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
                  progress.kidMode
                    ? 'py-3 px-5 sm:px-8 text-base sm:text-lg min-h-[52px]'
                    : 'py-2 sm:py-2.5 px-3.5 sm:px-6 text-sm sm:text-base min-h-[42px] sm:min-h-[44px]'
                }`}
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>{progress.kidMode ? 'Play!' : t.startPlowing}</span>
              </button>
            </div>
          </div>

          {/* Single-row World Theme Selector Tabs */}
          <div className="mt-2 pt-1.5 sm:mt-2.5 sm:pt-2 border-t border-slate-500/15 flex items-center gap-1.5 overflow-x-auto pb-0.5 cozy-scroll">
            <span className="hidden sm:inline text-[11px] font-semibold opacity-65 shrink-0 pr-1">
              World:
            </span>
            {(Object.keys(WORLD_THEMES) as WorldTheme[]).map((themeKey) => {
              const def = WORLD_THEMES[themeKey];
              const active = progress.worldTheme === themeKey;
              return (
                <button
                  key={themeKey}
                  type="button"
                  onClick={() => onChangeWorldTheme(themeKey)}
                  className={`shrink-0 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold border ui-btn-tactile cursor-pointer flex items-center gap-1.5 whitespace-nowrap min-h-[32px] sm:min-h-[34px] ${
                    active
                      ? 'bg-sky-600 border-sky-400 text-white shadow-sm ring-1 ring-sky-300/60'
                      : isDark
                      ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800 hover:border-slate-500'
                      : 'bg-white border-[#e4d5c3] text-slate-800 hover:bg-amber-50 hover:border-amber-400'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: def.accentCss }}
                    aria-hidden="true"
                  />
                  <span>{def.badge}</span>
                  <span>{def.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Kids Academy & Math Modal (opens only when Learn button is clicked) */}
      {academyOpen && (
        <div className="fixed inset-0 z-30 pointer-events-auto flex items-center justify-center p-3 sm:p-5 bg-slate-950/60">
          <div
            className={`w-full max-w-3xl max-h-[88vh] overflow-y-auto cozy-scroll rounded-3xl border p-4 sm:p-6 shadow-2xl relative ${
              isDark
                ? 'bg-[#171e36] border-[#47568a] text-slate-100'
                : 'bg-[#fffdf8] border-[#dccab4] text-slate-900'
            }`}
          >
            <button
              type="button"
              onClick={() => setAcademyOpen(false)}
              aria-label="Close Academy"
              className="sticky top-0 float-right z-10 p-2 rounded-xl border border-slate-500/30 hover:bg-slate-500/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <Suspense fallback={null}>
              <LazyPlowAcademyPanel
                t={t}
                progress={progress}
                onClaimQuizBonus={onClaimAcademyBonus}
                onClaimMathBonus={onClaimAcademyMathBonus}
              />
            </Suspense>
          </div>
        </div>
      )}

      {mapOpen && (
        <Suspense fallback={null}>
          <LazyLevelMapModal
            progress={progress}
            onClose={() => setMapOpen(false)}
            onSelectStage={(seed, weather) => onStartDailySeed(seed, weather)}
          />
        </Suspense>
      )}

      {trophyOpen && (
        <Suspense fallback={null}>
          <LazyTrophyModal progress={progress} onClose={() => setTrophyOpen(false)} />
        </Suspense>
      )}

      {showroomOpen && onUpdateProgress && (
        <Suspense fallback={null}>
          <LazyTruckShowroomModal
            progress={progress}
            onClose={() => setShowroomOpen(false)}
            onEquipChassis={(equippedChassis) => onUpdateProgress({ equippedChassis })}
            onBuyChassis={(id, cost) =>
              onUpdateProgress({
                snowflakes: Math.max(0, progress.snowflakes - cost),
                unlockedChassis: Array.from(new Set([...progress.unlockedChassis, id])),
                equippedChassis: id,
              })
            }
            onSelectColor={(truckColor) => onUpdateProgress({ truckColor })}
          />
        </Suspense>
      )}
    </div>
  );
};
