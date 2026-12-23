import React, { useState } from 'react';
import { Compass, Snowflake, Thermometer, X } from 'lucide-react';
import { Translations } from '../i18n/translations';
import {
  LiveHudState,
  LiveWeatherForecast,
  PlayerProgress,
  WeatherMode,
  WeatherPhase,
} from '../types/game';

interface WeatherInfoWidgetProps {
  t: Translations;
  hud: LiveHudState;
  progress: PlayerProgress;
  liveWeather?: LiveWeatherForecast | null;
}

export function formatInGameClock(timeOfDay: number): {
  clock: string;
  periodLabel: string;
  skyGradient: string;
  isNight: boolean;
} {
  const norm = ((timeOfDay % 1) + 1) % 1;
  const totalMinutes = Math.round(norm * 24 * 60) % (24 * 60);
  const hour24 = Math.floor(totalMinutes / 60);
  const min = totalMinutes % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const clock = `${String(hour12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${suffix}`;

  if (norm < 0.22 || norm >= 0.85) {
    return {
      clock,
      periodLabel: 'Aurora Night',
      skyGradient: 'linear-gradient(90deg, #0f172a 0%, #1e1b4b 55%, #065f46 100%)',
      isNight: true,
    };
  }
  if (norm < 0.42) {
    return {
      clock,
      periodLabel: 'Crisp Dawn',
      skyGradient: 'linear-gradient(90deg, #38bdf8 0%, #bae6fd 55%, #fde68a 100%)',
      isNight: false,
    };
  }
  if (norm < 0.66) {
    return {
      clock,
      periodLabel: 'Winter Day',
      skyGradient: 'linear-gradient(90deg, #0284c7 0%, #7dd3fc 55%, #e0f2fe 100%)',
      isNight: false,
    };
  }
  return {
    clock,
    periodLabel: 'Golden Dusk',
    skyGradient: 'linear-gradient(90deg, #4338ca 0%, #f43f5e 52%, #fbbf24 100%)',
    isNight: false,
  };
}

export const DynamicWindSvg: React.FC<{
  windKmh: number;
  isDark: boolean;
  className?: string;
}> = ({ windKmh, isDark, className = 'w-4 h-4 shrink-0' }) => {
  const tier = windKmh >= 35 ? 'gale' : windKmh >= 18 ? 'brisk' : 'calm';
  const primaryStroke =
    tier === 'gale'
      ? isDark
        ? '#fb7185'
        : '#e11d48'
      : tier === 'brisk'
      ? isDark
        ? '#fbbf24'
        : '#d97706'
      : isDark
      ? '#38bdf8'
      : '#0284c7';
  const secondaryStroke =
    tier === 'gale'
      ? isDark
        ? '#fda4af'
        : '#f43f5e'
      : isDark
      ? '#7dd3fc'
      : '#0369a1';
  const animClass =
    tier === 'gale' ? 'wind-stream-gale' : tier === 'brisk' ? 'wind-stream-brisk' : '';

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3 8h11.5a2.5 2.5 0 1 0-2.4-3.2"
        stroke={primaryStroke}
        strokeWidth={tier === 'gale' ? 2.4 : 2}
        strokeLinecap="round"
        className={animClass}
      />
      <path
        d="M2.5 13h15.5a2.75 2.75 0 1 1-2.6 3.6"
        stroke={secondaryStroke}
        strokeWidth={tier === 'gale' ? 2.4 : 2}
        strokeLinecap="round"
        className={animClass}
      />
      {tier !== 'calm' && (
        <path
          d="M5 17.5h8.5a2 2 0 1 1-1.9 2.6"
          stroke={primaryStroke}
          strokeWidth={1.9}
          strokeLinecap="round"
          className={animClass}
        />
      )}
      {tier === 'gale' && (
        <>
          <circle cx="20.5" cy="7.5" r="1.4" fill={primaryStroke} />
          <line
            x1="2"
            y1="5.2"
            x2="6.5"
            y2="5.2"
            stroke={secondaryStroke}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
};

export const DynamicWeatherConditionSvg: React.FC<{
  phase: WeatherPhase;
  heavyBlizzard: boolean;
  climateEvent: LiveHudState['climateEvent'];
  conditionText?: string;
  isDark: boolean;
  className?: string;
}> = ({ phase, heavyBlizzard, climateEvent, conditionText, isDark, className = 'w-4 h-4 shrink-0' }) => {
  const lowerCond = (conditionText || '').toLowerCase();
  const kind =
    heavyBlizzard || climateEvent === 'blizzard' || lowerCond.includes('blizzard') || lowerCond.includes('gale')
      ? 'blizzard'
      : climateEvent === 'sunshine'
      ? 'morning'
      : phase;

  if (kind === 'blizzard') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M6.5 14h10.8a3.2 3.2 0 0 0 .4-6.38A4.8 4.8 0 0 0 8.3 6.2 3.6 3.6 0 0 0 6.5 14Z"
          fill={isDark ? '#7dd3fc' : '#0284c7'}
          fillOpacity={0.22}
          stroke={isDark ? '#7dd3fc' : '#0369a1'}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M7 17l-1.5 3.5M12 16.5l-1.5 4M17 17l-1.5 3.5"
          stroke={isDark ? '#e0f2fe' : '#0284c7'}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="19.5" cy="15.5" r="1.2" fill={isDark ? '#bae6fd' : '#0284c7'} />
      </svg>
    );
  }

  if (kind === 'morning') {
    const sunColor = isDark ? '#fbbf24' : '#d97706';
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="4.3" fill={sunColor} fillOpacity={0.3} stroke={sunColor} strokeWidth="2" />
        <path
          d="M12 2.5v2.4M12 19.1v2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7"
          stroke={sunColor}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (kind === 'sunset') {
    const sunColor = isDark ? '#fb7185' : '#e11d48';
    const goldColor = isDark ? '#fbbf24' : '#d97706';
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M7 14.5a5 5 0 0 1 10 0"
          fill={goldColor}
          fillOpacity={0.35}
          stroke={sunColor}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M3 16.5h18M5.5 19.5h13"
          stroke={goldColor}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M12 4.5v2.2M6.4 7.4l1.5 1.5M17.6 7.4l-1.5 1.5"
          stroke={sunColor}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (kind === 'aurora') {
    const auroraColor = isDark ? '#34d399' : '#059669';
    const moonColor = isDark ? '#c4b5fd' : '#6d28d9';
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M3 15c3-3.5 6.5-3.5 9.5 0s6.5 3.5 8.5 0"
          stroke={auroraColor}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M4 19c2.8-2.4 5.8-2.4 8.5 0s5.7 2.4 7.5 0"
          stroke={moonColor}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M15.2 4.2a4.3 4.3 0 1 0 4.6 5.8 3.6 3.6 0 0 1-4.6-5.8Z"
          fill={moonColor}
          fillOpacity={0.28}
          stroke={moonColor}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (kind === 'morning_fog') {
    const mistColor = isDark ? '#cbd5e1' : '#64748b';
    const sunColor = isDark ? '#fde68a' : '#d97706';
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="8.5" r="3.4" fill={sunColor} fillOpacity={0.38} stroke={sunColor} strokeWidth="1.8" />
        <path
          d="M4 13.5h16M5.5 16.8h13M7 20h10"
          stroke={mistColor}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Default: flurry / crisp snow cloud
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.5 13.5h10.8a3.1 3.1 0 0 0 .4-6.18A4.7 4.7 0 0 0 8.3 6 3.5 3.5 0 0 0 6.5 13.5Z"
        fill={isDark ? '#38bdf8' : '#0284c7'}
        fillOpacity={0.2}
        stroke={isDark ? '#7dd3fc' : '#0369a1'}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <circle cx="8.5" cy="17.5" r="1.35" fill={isDark ? '#e0f2fe' : '#0284c7'} />
      <circle cx="12.2" cy="19.5" r="1.35" fill={isDark ? '#7dd3fc' : '#0369a1'} />
      <circle cx="15.8" cy="17.5" r="1.35" fill={isDark ? '#e0f2fe' : '#0284c7'} />
    </svg>
  );
};

export const WeatherInfoWidget: React.FC<WeatherInfoWidgetProps> = ({
  t,
  hud,
  progress,
  liveWeather,
}) => {
  const [expanded, setExpanded] = useState(false);
  const isDark = progress.darkMode;

  const modeLabels: Record<WeatherMode, string> = {
    auto: t.weatherAuto,
    morning: t.weatherMorning,
    flurry: t.weatherFlurry,
    sunset: t.weatherSunset,
    aurora: t.weatherAurora,
    morning_fog: t.weatherMorningFog,
  };

  const windKmh = liveWeather
    ? Math.round((hud.windSpeedKmh + liveWeather.windKmh) * 0.5)
    : hud.windSpeedKmh;
  const skyInfo = formatInGameClock(hud.timeOfDay);

  return (
    <div className="relative pointer-events-none">
      {/* Compact Top-Perimeter Trigger Pill with dark-slate contrast (zero backdrop blur) */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-label="Climate Details"
        className="pointer-events-auto px-2.5 py-1 rounded-lg bg-slate-900/70 border border-slate-400/35 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all hover:bg-slate-900/85 shadow-md"
      >
        <span
          className={`flex items-center gap-1 font-mono-nums ${
            windKmh >= 35
              ? 'text-rose-300'
              : windKmh >= 18
              ? 'text-amber-300'
              : 'text-sky-300'
          }`}
        >
          <DynamicWindSvg windKmh={windKmh} isDark={true} />
          <span>{windKmh} km/h</span>
        </span>
        <span className="text-slate-400">|</span>
        <span className="flex items-center gap-1 font-mono-nums text-cyan-200">
          <Snowflake className="w-3.5 h-3.5 shrink-0 text-cyan-300" />
          <span>{progress.snowflakes.toLocaleString()}</span>
        </span>
        <span className="hidden sm:inline text-slate-400">|</span>
        <span className="hidden sm:flex items-center gap-1 max-w-[120px]">
          <DynamicWeatherConditionSvg
            phase={hud.weather.phase}
            heavyBlizzard={hud.heavyBlizzardMode}
            climateEvent={hud.climateEvent}
            conditionText={liveWeather?.condition}
            isDark={true}
          />
          <span className="truncate">
            {hud.heavyBlizzardMode ? t.heavyBlizzardActive : modeLabels[progress.weatherMode]}
          </span>
        </span>
        <span className="font-mono-nums text-[10px] font-bold text-amber-200">
          {liveWeather
            ? `${liveWeather.temperatureC}°C`
            : hud.weather.phase === 'aurora'
            ? '-11°C'
            : hud.weather.phase === 'sunset'
            ? '-6°C'
            : '-4°C'}
        </span>
      </button>

      {/* Expandable Climate Details Popover (z-30 Tooltip/Popover Tier) */}
      {expanded && (
        <div
          className={`pointer-events-auto absolute right-0 top-11 w-72 p-3.5 rounded-2xl border-2 border-b-4 z-30 space-y-2.5 text-xs shadow-2xl ${
            isDark
              ? 'bg-slate-950/95 border-slate-300/35 text-white'
              : 'bg-white/96 border-slate-900/25 text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-display font-bold text-sm">
              <DynamicWeatherConditionSvg
                phase={hud.weather.phase}
                heavyBlizzard={hud.heavyBlizzardMode}
                climateEvent={hud.climateEvent}
                conditionText={liveWeather?.condition}
                isDark={isDark}
                className="w-4.5 h-4.5 shrink-0"
              />
              <span>Climate Telemetry</span>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className={`pointer-events-auto p-1 rounded-lg cursor-pointer transition-colors ${
                isDark ? 'text-slate-300 hover:text-white hover:bg-white/10' : 'text-slate-600 hover:text-slate-950 hover:bg-slate-900/10'
              }`}
              aria-label="Close climate widget"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Time-of-Day Gradient Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-bold">
              <span>{skyInfo.periodLabel}</span>
              <span className="font-mono-nums">{skyInfo.clock}</span>
            </div>
            <div
              className="relative h-2.5 w-full rounded-full overflow-hidden border border-black/20"
              style={{ background: skyInfo.skyGradient }}
            >
              <div
                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full border shadow ${
                  skyInfo.isNight
                    ? 'bg-slate-100 border-indigo-400'
                    : 'bg-amber-300 border-amber-700'
                }`}
                style={{ left: `${Math.round((((hud.timeOfDay % 1) + 1) % 1) * 100)}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div
              className={`p-2 rounded-xl border ${
                isDark ? 'bg-slate-900/75 border-slate-700' : 'bg-sky-50/90 border-sky-300/80'
              }`}
            >
              <div
                className={`text-[10px] font-semibold flex items-center gap-1 ${
                  isDark ? 'text-slate-200' : 'text-slate-700'
                }`}
              >
                <DynamicWindSvg windKmh={windKmh} isDark={isDark} className="w-3.5 h-3.5 shrink-0" />
                Wind Speed
              </div>
              <div className="font-mono-nums font-bold text-sm mt-0.5">{windKmh} km/h</div>
            </div>

            <div
              className={`p-2 rounded-xl border ${
                isDark ? 'bg-slate-900/75 border-slate-700' : 'bg-cyan-50/90 border-cyan-300/80'
              }`}
            >
              <div
                className={`text-[10px] font-semibold flex items-center gap-1 ${
                  isDark ? 'text-slate-200' : 'text-slate-700'
                }`}
              >
                <Snowflake className={`w-3.5 h-3.5 ${isDark ? 'text-cyan-300' : 'text-cyan-700'}`} />
                Snowflakes
              </div>
              <div className="font-mono-nums font-bold text-sm mt-0.5">
                {progress.snowflakes.toLocaleString()}
              </div>
            </div>

            <div
              className={`p-2 rounded-xl border ${
                isDark ? 'bg-slate-900/75 border-slate-700' : 'bg-amber-50/90 border-amber-300/80'
              }`}
            >
              <div
                className={`text-[10px] font-semibold flex items-center gap-1 ${
                  isDark ? 'text-slate-200' : 'text-slate-700'
                }`}
              >
                <Compass className={`w-3.5 h-3.5 ${isDark ? 'text-amber-300' : 'text-amber-700'}`} />
                Weather Mode
              </div>
              <div className="font-bold text-xs mt-0.5 truncate flex items-center gap-1">
                <DynamicWeatherConditionSvg
                  phase={hud.weather.phase}
                  heavyBlizzard={hud.heavyBlizzardMode}
                  climateEvent={hud.climateEvent}
                  conditionText={liveWeather?.condition}
                  isDark={isDark}
                  className="w-3.5 h-3.5 shrink-0"
                />
                <span className="truncate">
                  {hud.heavyBlizzardMode ? t.heavyBlizzardActive : modeLabels[progress.weatherMode]}
                </span>
              </div>
            </div>

            <div
              className={`p-2 rounded-xl border ${
                isDark ? 'bg-slate-900/75 border-slate-700' : 'bg-rose-50/90 border-rose-300/80'
              }`}
            >
              <div
                className={`text-[10px] font-semibold flex items-center gap-1 ${
                  isDark ? 'text-slate-200' : 'text-slate-700'
                }`}
              >
                <Thermometer className={`w-3.5 h-3.5 ${isDark ? 'text-rose-300' : 'text-rose-700'}`} />
                Live Region
              </div>
              <div className="font-mono-nums font-bold text-xs mt-0.5 truncate">
                {liveWeather
                  ? `${liveWeather.temperatureC}°C · ${liveWeather.snowfallCmPerHr}cm/h`
                  : 'Seasonal'}
              </div>
            </div>
          </div>

          {liveWeather && (
            <div
              className={`text-[10px] font-semibold truncate ${
                isDark ? 'text-slate-200' : 'text-slate-700'
              }`}
            >
              {liveWeather.region}: {liveWeather.condition} · Intensity{' '}
              {Math.round(liveWeather.intensityMult * 100)}%
            </div>
          )}
        </div>
      )}
    </div>
  );
};
