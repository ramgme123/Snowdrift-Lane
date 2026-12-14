import React from 'react';
import { AlertTriangle, CloudSnow, EyeOff, Wind } from 'lucide-react';
import { LiveHudState } from '../types/game';

interface WeatherAlertWidgetProps {
  hud: LiveHudState;
  isDark: boolean;
}

export const WeatherAlertWidget: React.FC<WeatherAlertWidgetProps> = ({ hud, isDark }) => {
  if (!hud.weatherWarning) return null;

  const isSevereBlizzard =
    hud.weatherWarning.kind === 'blizzard' &&
    (hud.climateEvent === 'blizzard' || !hud.heavyBlizzardMode);
  const isLowVisibility =
    hud.weatherWarning.kind === 'blizzard' && hud.heavyBlizzardMode;

  const localizedLabel = isLowVisibility
    ? 'Low Visibility'
    : hud.weatherWarning.kind === 'wind'
    ? 'Heavy Wind'
    : 'Severe Blizzard';

  const toneClass = isSevereBlizzard
    ? isDark
      ? 'bg-sky-950/84 border-sky-400 text-white shadow-[0_0_18px_rgba(56,189,248,0.45)]'
      : 'bg-sky-700/90 border-sky-900 text-white shadow-lg'
    : isLowVisibility
    ? isDark
      ? 'bg-indigo-950/84 border-indigo-400 text-white shadow-[0_0_18px_rgba(129,140,248,0.4)]'
      : 'bg-indigo-700/90 border-indigo-950 text-white shadow-lg'
    : isDark
    ? 'bg-amber-950/84 border-amber-400 text-amber-50 shadow-[0_0_18px_rgba(251,191,36,0.4)]'
    : 'bg-amber-400/92 border-amber-800 text-slate-950 shadow-lg';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none px-3 py-1 rounded-full border-2 text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap ${toneClass}`}
    >
      {isLowVisibility ? (
        <EyeOff className="w-3.5 h-3.5 shrink-0" />
      ) : hud.weatherWarning.kind === 'wind' ? (
        <Wind className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <CloudSnow className="w-3.5 h-3.5 shrink-0" />
      )}
      <span className="font-display tracking-wide">{localizedLabel}</span>
      <span className="font-mono-nums text-[10px] font-semibold">
        · {hud.weatherWarning.kind === 'blizzard' && hud.climateEvent === 'none'
          ? `${hud.weatherWarning.etaSec}s · Boost Ready`
          : `${hud.windSpeedKmh} km/h`}
      </span>
      <AlertTriangle className="w-3 h-3 shrink-0" />
    </div>
  );
};
