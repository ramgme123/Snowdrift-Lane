import React, { useEffect } from 'react';
import {
  Bell,
  CloudSnow,
  Download,
  Globe2,
  Settings,
  Smartphone,
  Sparkles,
  Volume2,
  Wind,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { Translations } from '../i18n/translations';
import {
  HapticIntensity,
  LanguageCode,
  PlayerProgress,
  WeatherMode,
  WORLD_THEMES,
  WorldTheme,
} from '../types/game';
import { hapticManager } from '../utils/haptics';
import { usePWAInstall } from '../utils/usePWAInstall';

interface SettingsModalProps {
  t: Translations;
  progress: PlayerProgress;
  user: User | null;
  onClose: () => void;
  onUpdateProgress: (patch: Partial<PlayerProgress>) => void;
  onUpdateSoundscape: (soundscape: {
    distantWind: boolean;
    crackingIce: boolean;
    fireCrackle: boolean;
  }) => void;
  onRequestNotifications: () => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onCaptureAvatar?: (dataUrl: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  t,
  progress,
  onClose,
  onUpdateProgress,
  onUpdateSoundscape,
  onRequestNotifications,
  onCaptureAvatar,
}) => {
  const isDark = progress.darkMode;
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const cardSurface = isDark
    ? 'bg-slate-800/80 border-slate-700 text-slate-100'
    : 'bg-white border-[#eadfd2] text-slate-900';

  const inputSurface = isDark
    ? 'bg-slate-900 border-slate-600 text-slate-100 focus:border-sky-400'
    : 'bg-[#fffaf3] border-[#dccab4] text-slate-900 focus:border-sky-500';

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-auto flex items-center justify-center p-3 sm:p-5 bg-slate-950/60"
      role="dialog"
      aria-modal="true"
      aria-label={t.settings}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-2xl max-h-[88vh] overflow-y-auto cozy-scroll rounded-3xl border shadow-2xl p-4 sm:p-6 space-y-4 ${
          isDark
            ? 'bg-[#171e36] border-[#47568a] text-slate-100'
            : 'bg-[#fffdf8] border-[#dccab4] text-slate-900'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-500/20">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/15 border border-sky-400/45 flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5 text-sky-500" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold leading-tight">{t.settings}</h2>
              <p className="text-xs opacity-75">Audio, visuals, controls, language &amp; profile</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className={`p-2 rounded-xl border cursor-pointer ui-btn-tactile active:scale-95 ${
              isDark
                ? 'bg-slate-800 border-slate-600 hover:bg-slate-700'
                : 'bg-white border-[#dccab4] hover:bg-amber-50'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile & Core Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-bold opacity-85">{t.callsign}</span>
            <input
              type="text"
              maxLength={40}
              value={progress.displayName}
              onChange={(e) => onUpdateProgress({ displayName: e.target.value })}
              className={`px-3 py-2 rounded-xl border outline-none font-semibold ${inputSurface}`}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-bold opacity-85 flex items-center gap-1">
              <Globe2 className="w-3.5 h-3.5 text-sky-500" />
              <span>{t.language}</span>
            </span>
            <select
              value={progress.language}
              onChange={(e) => onUpdateProgress({ language: e.target.value as LanguageCode })}
              className={`px-3 py-2 rounded-xl border outline-none font-semibold cursor-pointer ${inputSurface}`}
            >
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
              <option value="ja">日本語</option>
              <option value="hi">हिन्दी</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-bold opacity-85 flex items-center gap-1">
              <CloudSnow className="w-3.5 h-3.5 text-sky-500" />
              <span>{t.weatherLabel}</span>
            </span>
            <select
              value={progress.weatherMode}
              onChange={(e) => onUpdateProgress({ weatherMode: e.target.value as WeatherMode })}
              className={`px-3 py-2 rounded-xl border outline-none font-semibold cursor-pointer ${inputSurface}`}
            >
              <option value="auto">{t.weatherAuto}</option>
              <option value="morning">{t.weatherMorning}</option>
              <option value="morning_fog">{t.weatherMorningFog}</option>
              <option value="flurry">{t.weatherFlurry}</option>
              <option value="sunset">{t.weatherSunset}</option>
              <option value="aurora">{t.weatherAurora}</option>
            </select>
          </label>
        </div>

        {/* World Theme Row */}
        <div className={`p-3 rounded-2xl border space-y-2 ${cardSurface}`}>
          <div className="text-xs font-bold">World Theme</div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(WORLD_THEMES) as WorldTheme[]).map((themeKey) => {
              const def = WORLD_THEMES[themeKey];
              const active = progress.worldTheme === themeKey;
              return (
                <button
                  key={themeKey}
                  type="button"
                  onClick={() => onUpdateProgress({ worldTheme: themeKey })}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    active
                      ? 'bg-sky-600 border-sky-400 text-white shadow-sm'
                      : isDark
                      ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                      : 'bg-[#fffaf3] border-[#e4d5c3] text-slate-800 hover:border-amber-400'
                  }`}
                >
                  <span>{def.badge}</span>
                  <span>{def.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Toggles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {[
            { key: 'darkMode' as const, label: t.darkMode, val: progress.darkMode },
            { key: 'musicEnabled' as const, label: t.music, val: progress.musicEnabled },
            { key: 'sfxEnabled' as const, label: t.sfx, val: progress.sfxEnabled },
            { key: 'ambientEnabled' as const, label: t.ambientSounds, val: progress.ambientEnabled },
            {
              key: 'weatherAudioEnabled' as const,
              label: 'Weather Audio',
              val: progress.weatherAudioEnabled,
            },
            { key: 'hapticsEnabled' as const, label: t.haptics, val: progress.hapticsEnabled },
            {
              key: 'proWeatherParticles' as const,
              label: 'Wind Particles',
              val: progress.proWeatherParticles,
            },
            {
              key: 'isPublicLeaderboard' as const,
              label: 'Public Ranks',
              val: progress.isPublicLeaderboard,
            },
            {
              key: 'kidMode' as const,
              label: 'Kid Mode',
              val: progress.kidMode,
            },
            {
              key: 'ghostEnabled' as const,
              label: 'Ghost Replay',
              val: progress.ghostEnabled,
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onUpdateProgress({ [item.key]: !item.val })}
              className={`px-3 ${progress.kidMode ? 'py-2.5 text-sm' : 'py-2'} rounded-xl border font-bold text-left flex items-center justify-between gap-1.5 cursor-pointer ui-btn-tactile active:scale-95 ${
                item.val
                  ? 'bg-emerald-500/15 border-emerald-500/55 text-emerald-600 dark:text-emerald-300'
                  : isDark
                  ? 'bg-slate-800/60 border-slate-700 text-slate-300'
                  : 'bg-white border-[#eadfd2] text-slate-600'
              }`}
            >
              <span className="truncate">{item.label}</span>
              <span className="font-mono-nums text-[11px] shrink-0">{item.val ? 'ON' : 'OFF'}</span>
            </button>
          ))}
        </div>

        {/* Kid Mode & First-Time Mini-Guide Quick Strip */}
        <div className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5 text-xs ${cardSurface}`}>
          <div>
            <div className="font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Kid Mode &amp; First-Run Mini-Guide</span>
            </div>
            <p className="text-[11px] opacity-75">
              Bigger buttons, simpler labels, and step-by-step live driving hints
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onCaptureAvatar && (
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
                    if (ctx) ctx.drawImage(video, 0, 0, 160, 160);
                    stream.getTracks().forEach((trk) => trk.stop());
                    onCaptureAvatar(canvas.toDataURL('image/png'));
                  } catch {
                    const canvas = document.createElement('canvas');
                    canvas.width = 160;
                    canvas.height = 160;
                    const ctx = canvas.getContext('2d');
                    if (ctx) {
                      ctx.fillStyle = '#38bdf8';
                      ctx.fillRect(0, 0, 160, 160);
                      ctx.fillStyle = '#ffffff';
                      ctx.font = 'bold 40px sans-serif';
                      ctx.textAlign = 'center';
                      ctx.fillText('❄️', 80, 96);
                    }
                    onCaptureAvatar(canvas.toDataURL('image/png'));
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-sky-500 border border-sky-700 text-white font-bold cursor-pointer hover:brightness-105"
              >
                Avatar Snap
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onUpdateProgress({ tutorialCompleted: false, miniGuideDone: false });
                onClose();
              }}
              className="px-3 py-1.5 rounded-xl bg-amber-400 border border-amber-700 text-amber-950 font-bold cursor-pointer hover:brightness-105"
            >
              Replay Guide
            </button>
          </div>
        </div>

        {/* Sliders: Blizzard Intensity, Haptic Intensity, HUD Opacity, HD Sharpness */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className={`p-3 rounded-2xl border space-y-1.5 ${cardSurface}`}>
            <div className="flex items-center justify-between font-bold">
              <span className="flex items-center gap-1.5">
                <CloudSnow className="w-4 h-4 text-sky-500" />
                <span>{t.blizzardIntensity}</span>
              </span>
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
              onChange={(e) => onUpdateProgress({ blizzardIntensity: Number(e.target.value) })}
              className="w-full accent-sky-500 cursor-pointer"
              aria-label={t.blizzardIntensity}
            />
          </div>

          <div className={`p-3 rounded-2xl border space-y-1.5 ${cardSurface}`}>
            <div className="flex items-center justify-between font-bold">
              <span className="flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-emerald-500" />
                <span>Haptic Intensity</span>
              </span>
              <span className="font-mono-nums uppercase text-[11px] text-emerald-500">
                {progress.hapticIntensity}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold opacity-70">Light</span>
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
                  const next = levels[Number(e.target.value)] ?? 'medium';
                  hapticManager.setIntensity(next);
                  onUpdateProgress({ hapticIntensity: next });
                  hapticManager.trigger('heavyToggle', progress.hapticsEnabled, 0, next);
                }}
                className="flex-1 accent-emerald-500 cursor-pointer"
                aria-label="Haptic Intensity"
              />
              <span className="text-[10px] font-semibold opacity-70">Heavy</span>
            </div>
          </div>

          <div className={`p-3 rounded-2xl border space-y-1.5 ${cardSurface}`}>
            <div className="flex items-center justify-between font-bold">
              <span className="flex items-center gap-1.5">
                <Wind className="w-4 h-4 text-indigo-500" />
                <span>HUD Opacity</span>
              </span>
              <span className="font-mono-nums text-indigo-500">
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
              className="w-full accent-indigo-500 cursor-pointer"
              aria-label="HUD Opacity"
            />
          </div>

          <div className={`p-3 rounded-2xl border space-y-1.5 ${cardSurface}`}>
            <div className="flex items-center justify-between font-bold">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Ultra-HD Sharpness</span>
              </span>
              <span className="font-mono-nums text-amber-500">
                {Math.round((progress.hdSharpness ?? 0.8) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1.0}
              step={0.05}
              value={progress.hdSharpness ?? 0.8}
              onChange={(e) => onUpdateProgress({ hdSharpness: Number(e.target.value) })}
              className="w-full accent-amber-500 cursor-pointer"
              aria-label="Ultra-HD Sharpness"
            />
          </div>
        </div>

        {/* Soundscape Volume Mixer & Ambient Loops */}
        <div className={`p-3 rounded-2xl border space-y-2.5 text-xs ${cardSurface}`}>
          <div className="flex items-center gap-1.5 font-bold">
            <Volume2 className="w-4 h-4 text-violet-500" />
            <span>Soundscape Mixer</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { key: 'distantWind' as const, label: 'Distant Wind', val: progress.soundscape.distantWind },
              { key: 'crackingIce' as const, label: 'Cracking Ice', val: progress.soundscape.crackingIce },
              { key: 'fireCrackle' as const, label: 'Fire Crackle', val: progress.soundscape.fireCrackle },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  onUpdateSoundscape({ ...progress.soundscape, [item.key]: !item.val })
                }
                className={`px-2.5 py-1.5 rounded-xl border font-semibold flex items-center justify-between cursor-pointer ${
                  item.val
                    ? 'bg-sky-500/15 border-sky-400 text-sky-500'
                    : 'border-slate-500/30 opacity-65'
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono-nums text-[11px]">{item.val ? 'ON' : 'OFF'}</span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {(
              [
                { key: 'wind', label: 'Wind' },
                { key: 'piano', label: 'Soft Piano' },
                { key: 'chatter', label: 'Village' },
              ] as const
            ).map((ch) => {
              const val = progress.soundVolumes?.[ch.key] ?? 0.8;
              return (
                <label key={ch.key} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between font-semibold text-[11px]">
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

        {/* Touch Controls Size & Left-Handed Swap */}
        <div className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5 text-xs ${cardSurface}`}>
          <div className="flex items-center gap-2">
            <span className="font-bold">Touch Size</span>
            <div className="flex items-center gap-1">
              {(['sm', 'md', 'lg'] as const).map((sz) => {
                const active = (progress.touchControlSize ?? 'md') === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onUpdateProgress({ touchControlSize: sz })}
                    className={`w-9 py-1.5 rounded-xl border font-mono-nums font-bold uppercase cursor-pointer ui-btn-tactile active:scale-95 ${
                      active
                        ? 'bg-sky-600 border-sky-400 text-white'
                        : isDark
                        ? 'bg-slate-900 border-slate-700 text-slate-300'
                        : 'bg-[#fffaf3] border-[#e4d5c3] text-slate-700'
                    }`}
                  >
                    {sz === 'sm' ? 'S' : sz === 'lg' ? 'L' : 'M'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() =>
                onUpdateProgress({ leftHandedControls: !progress.leftHandedControls })
              }
              className={`px-3 py-1.5 rounded-xl border font-bold cursor-pointer ui-btn-tactile active:scale-95 flex items-center gap-2 ${
                progress.leftHandedControls
                  ? 'bg-emerald-500/15 border-emerald-500/55 text-emerald-600 dark:text-emerald-300'
                  : isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-300'
                  : 'bg-[#fffaf3] border-[#e4d5c3] text-slate-700'
              }`}
            >
              <span>Left-Handed Swap</span>
              <span className="font-mono-nums text-[11px]">
                {progress.leftHandedControls ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateProgress({ autoSteerAssist: !progress.autoSteerAssist })
              }
              className={`px-3 py-1.5 rounded-xl border font-bold cursor-pointer ui-btn-tactile active:scale-95 flex items-center gap-2 ${
                progress.autoSteerAssist
                  ? 'bg-cyan-500/15 border-cyan-500/55 text-cyan-600 dark:text-cyan-300'
                  : isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-300'
                  : 'bg-[#fffaf3] border-[#e4d5c3] text-slate-700'
              }`}
            >
              <span>Auto-Steer Assist</span>
              <span className="font-mono-nums text-[11px]">
                {progress.autoSteerAssist ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </div>

        {/* Offline Install App Row (hidden when already installed) */}
        {!isInstalled && (isInstallable || isIOS) && (
          <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs ${cardSurface}`}>
            <div className="min-w-0">
              <div className="font-bold flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span className="truncate">Install Offline App</span>
              </div>
              <div className="text-[11px] opacity-75 truncate mt-0.5">
                {isIOS
                  ? 'Tap Share → Add to Home Screen'
                  : 'Play fullscreen offline with faster loading'}
              </div>
            </div>
            {isInstallable && (
              <button
                type="button"
                onClick={() => void install()}
                className="px-3.5 py-1.5 rounded-xl bg-sky-500 border border-sky-700 text-white font-bold cursor-pointer whitespace-nowrap shrink-0 hover:brightness-105"
              >
                Install
              </button>
            )}
          </div>
        )}

        {/* Notifications Footer Row */}
        <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs ${cardSurface}`}>
          <div className="min-w-0">
            <div className="font-bold flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="truncate">{t.notifications}</span>
            </div>
            <div className="text-[11px] opacity-75 truncate mt-0.5">{t.weeklyChallenge}</div>
          </div>
          <button
            type="button"
            onClick={onRequestNotifications}
            className="px-3.5 py-1.5 rounded-xl bg-amber-400 border border-amber-700 text-amber-950 font-bold cursor-pointer whitespace-nowrap shrink-0 hover:brightness-105"
          >
            {progress.notificationsEnabled ? 'ON' : 'Enable'}
          </button>
        </div>
      </div>
    </div>
  );
};
