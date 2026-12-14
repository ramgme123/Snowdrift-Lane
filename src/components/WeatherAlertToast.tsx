import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CloudLightning, Wind, X } from 'lucide-react';
import { LiveWeatherForecast } from '../types/game';

interface WeatherAlertToastProps {
  liveWeather: LiveWeatherForecast | null;
  isDark: boolean;
  suppressed?: boolean;
}

export const WeatherAlertToast: React.FC<WeatherAlertToastProps> = ({
  liveWeather,
  isDark,
  suppressed = false,
}) => {
  const [visibleWarning, setVisibleWarning] = useState<{
    id: string;
    message: string;
    region: string;
    windKmh: number;
  } | null>(null);
  const lastShownKeyRef = useRef<string>('');

  useEffect(() => {
    if (suppressed) {
      setVisibleWarning(null);
      return;
    }
    const warning = liveWeather?.weatherWarning;
    if (!liveWeather || !warning) return;
    const key = `${liveWeather.region}_${warning}_${liveWeather.fetchedAtMs}`;
    if (key === lastShownKeyRef.current) return;
    lastShownKeyRef.current = key;

    setVisibleWarning({
      id: key,
      message: warning,
      region: liveWeather.region,
      windKmh: liveWeather.windKmh,
    });

    const timer = window.setTimeout(() => {
      setVisibleWarning(null);
    }, 5200);
    return () => clearTimeout(timer);
  }, [liveWeather, suppressed]);

  if (suppressed) return null;

  return (
    <div className="fixed top-2.5 left-1/2 -translate-x-1/2 z-30 pointer-events-none w-full max-w-sm px-3">
      <AnimatePresence>
        {visibleWarning && (
          <motion.div
            key={visibleWarning.id}
            initial={{ opacity: 0, y: -36, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -28, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className={`pointer-events-auto px-3.5 py-2.5 rounded-2xl border-2 border-b-4 shadow-2xl flex items-center gap-2.5 ${
              isDark
                ? 'bg-slate-950/94 border-sky-400 text-white'
                : 'bg-white/96 border-sky-600 text-slate-900'
            }`}
          >
            <div className="w-8 h-8 rounded-xl bg-sky-500/20 text-sky-500 flex items-center justify-center shrink-0">
              {visibleWarning.windKmh >= 24 ? (
                <Wind className="w-4 h-4" />
              ) : (
                <CloudLightning className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold text-xs leading-tight truncate">
                {visibleWarning.message}
              </div>
              <div className="text-[10px] opacity-75 font-semibold truncate">
                {visibleWarning.region} · {visibleWarning.windKmh} km/h gusts
              </div>
            </div>
            <button
              type="button"
              onClick={() => setVisibleWarning(null)}
              className="pointer-events-auto p-1 rounded-lg opacity-65 hover:opacity-100 cursor-pointer shrink-0"
              aria-label="Dismiss weather alert"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
