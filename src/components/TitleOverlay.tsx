import React, { useEffect, useState } from 'react';
import {
  ChevronUp,
  CloudSnow,
  Flame,
  Gift,
  Moon,
  Play,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import {
  DailyChallengeDef,
  getDailyChallengeForDate,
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

interface TitleOverlayProps {
  t: Translations;
  progress: PlayerProgress;
  streakJustClaimed: number | null;
  liveWeather: LiveWeatherForecast | null;
  onClaimStreak: () => void;
  onStart: () => void;
  onStartDailySeed: (seed: string, weatherMode: WeatherMode) => void;
  onChangeWorldTheme: (theme: WorldTheme) => void;
  onStartChallenge: (challenge: DailyChallengeDef) => void;
  onToggleDark: () => void;
  onToggleMusic: () => void;
  onChangeLang: (lang: LanguageCode) => void;
  onChangeWeather: (mode: WeatherMode) => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  t,
  progress,
  streakJustClaimed,
  liveWeather,
  onClaimStreak,
  onStart,
  onStartDailySeed,
  onChangeWorldTheme,
  onStartChallenge,
  onToggleDark,
  onToggleMusic,
  onChangeLang,
  onChangeWeather,
}) => {
  const [dailyOpen, setDailyOpen] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'INPUT') return;
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onStart]);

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
  const hasDailyAction = canClaimStreak || !dailyBonusClaimed || !dailyChallengeDone;

  const weatherLabels: Record<typeof currentPhase, string> = {
    morning: t.weatherMorning,
    flurry: t.weatherFlurry,
    sunset: t.weatherSunset,
    aurora: t.weatherAurora,
  };

  // Crisp translucent-free high-contrast surfaces (no backdrop-filter over WebGL)
  const pillClass = isDark
    ? 'bg-slate-900/90 text-slate-100 border border-slate-600/80 shadow-lg'
    : 'bg-[#fffdf8]/95 text-slate-900 border border-[#dccab4] shadow-lg';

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
        </div>
      </div>

      {/* Slim Bottom-Edge Dock ONLY — keeps >=82% of center 3D scene completely unobstructed */}
      <div className="flex flex-col items-center justify-end mt-auto gap-2 pointer-events-none">
        {/* Optional Expandable Daily Bonuses Drawer (opens ONLY on click) */}
        {dailyOpen && (
          <div
            className={`pointer-events-auto w-full max-w-[520px] max-h-[38vh] overflow-y-auto cozy-scroll p-2.5 sm:p-3 rounded-2xl border-2 border-b-4 shadow-2xl space-y-2 ${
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                    className="shrink-0 px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-400 border border-amber-700 text-amber-950 cursor-pointer"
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
                  className="shrink-0 px-2 py-1 rounded-lg text-[10px] font-bold bg-sky-500 border border-sky-700 text-white cursor-pointer"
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
                  className="shrink-0 px-2 py-1 rounded-lg text-[10px] font-bold bg-rose-500 border border-rose-700 text-white cursor-pointer"
                >
                  {t.dailyChallengePlay}
                </button>
              </div>
            </div>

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
          className={`pointer-events-auto w-full max-w-[740px] px-3.5 py-3 rounded-2xl border shadow-2xl ${
            isDark
              ? 'bg-slate-900/92 border-slate-600/80 text-slate-100'
              : 'bg-[#fffdf8]/96 border-[#dccab4] text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <YukiAvatar className="w-9 h-9 shrink-0" mood="excited" />
              <div className="min-w-0">
                <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight leading-tight truncate">
                  Snowdrift Lane
                </h1>
                <p
                  className={`mt-0.5 text-[11px] font-medium truncate ${
                    isDark ? 'text-sky-200/90' : 'text-slate-600'
                  }`}
                >
                  {WORLD_THEMES[progress.worldTheme].badge} {WORLD_THEMES[progress.worldTheme].label} · Lv.{progress.levelsCompleted + 1} · {t.controlHint}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDailyOpen((v) => !v)}
                className={`relative px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer min-h-[42px] ui-btn-tactile active:scale-95 whitespace-nowrap ${
                  isDark
                    ? 'bg-slate-800 border-slate-600 text-amber-200 hover:border-amber-400'
                    : 'bg-amber-50 border-amber-300 text-amber-900 hover:border-amber-500'
                }`}
              >
                <Gift className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Daily</span>
                {hasDailyAction && (
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-500 text-white text-[9px] font-bold uppercase tracking-wide">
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
                className="py-2.5 px-4 sm:px-6 rounded-xl font-display text-sm sm:text-base font-bold text-white bg-gradient-to-b from-[#34d399] to-[#059669] border border-[#065f46] hover:brightness-105 ui-btn-tactile active:scale-95 shadow-lg flex items-center gap-2 cursor-pointer min-h-[44px] whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>{t.startPlowing}</span>
              </button>
            </div>
          </div>

          {/* Single-row World Theme Selector Tabs */}
          <div className="mt-2.5 pt-2 border-t border-slate-500/15 flex items-center gap-1.5 overflow-x-auto pb-0.5 cozy-scroll">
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
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold border ui-btn-tactile cursor-pointer flex items-center gap-1.5 whitespace-nowrap min-h-[34px] ${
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
    </div>
  );
};
