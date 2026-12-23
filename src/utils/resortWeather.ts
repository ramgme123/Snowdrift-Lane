import {
  MOUNTAIN_RESORTS,
  MountainResortDef,
  Resort7DayForecast,
  ResortForecastDay,
} from '../types/game';

function wmoCodeToLabel(code: number, snowCm: number): string {
  if (code >= 71 && code <= 77) return 'Snowfall';
  if (code === 85 || code === 86) return 'Snow Showers';
  if (code >= 95) return 'Alpine Storm';
  if (code === 45 || code === 48) return 'Mountain Fog';
  if (code >= 51 && code <= 67) return snowCm > 0.5 ? 'Wintry Mix' : 'Cold Mist';
  if (code === 3) return 'Overcast';
  if (code === 1 || code === 2) return 'Partly Cloudy';
  if (snowCm >= 2) return 'Fresh Powder';
  return 'Crisp Clear';
}

export function buildSeasonalResortFallback(resort: MountainResortDef): Resort7DayForecast {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < resort.id.length; i++) {
    hash ^= resort.id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const elevOffset = Math.round((resort.elevationM - 1500) / 280);
  const days: ResortForecastDay[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(Date.now() + i * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    const dayLabel =
      i === 0 ? 'Today' : dt.toLocaleDateString(undefined, { weekday: 'short' });
    const seedVal = Math.abs(Math.sin(hash * 0.001 + i * 1.93));
    const maxC = Math.round(-1 - elevOffset + (seedVal - 0.45) * 6);
    const minC = Math.round(maxC - 6 - (seedVal * 4));
    const snowCm = Number((0.4 + Math.pow(seedVal, 1.35) * 14.5).toFixed(1));
    const windKmh = Math.round(12 + seedVal * 26);
    const code = snowCm >= 6 ? 75 : snowCm >= 2 ? 73 : 2;
    days.push({
      date: iso,
      dayLabel,
      tempMaxC: maxC,
      tempMinC: minC,
      snowfallCm: snowCm,
      windMaxKmh: windKmh,
      weatherCode: code,
      conditionLabel: wmoCodeToLabel(code, snowCm),
    });
  }
  return {
    resortId: resort.id,
    resortName: resort.name,
    country: resort.country,
    elevationM: resort.elevationM,
    isLive: false,
    fetchedAtMs: Date.now(),
    days,
  };
}

export async function fetchResort7DayForecast(
  resortId: string
): Promise<Resort7DayForecast> {
  const resort =
    MOUNTAIN_RESORTS.find((r) => r.id === resortId) || MOUNTAIN_RESORTS[0];
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return buildSeasonalResortFallback(resort);
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5500);
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${resort.lat}&longitude=${resort.lon}` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,wind_speed_10m_max` +
      `&timezone=auto&forecast_days=7`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      daily?: {
        time?: string[];
        weather_code?: number[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        snowfall_sum?: number[];
        wind_speed_10m_max?: number[];
      };
    };
    const daily = json.daily;
    if (!daily?.time || daily.time.length === 0) {
      throw new Error('Missing daily forecast');
    }

    const days: ResortForecastDay[] = daily.time.slice(0, 7).map((dateStr, idx) => {
      const dt = new Date(`${dateStr}T12:00:00`);
      const dayLabel =
        idx === 0 ? 'Today' : dt.toLocaleDateString(undefined, { weekday: 'short' });
      const maxC = Math.round(daily.temperature_2m_max?.[idx] ?? -2);
      const minC = Math.round(daily.temperature_2m_min?.[idx] ?? maxC - 6);
      const rawSnow = Number(daily.snowfall_sum?.[idx] ?? 0);
      const snowCm = Number(Math.max(0, rawSnow).toFixed(1));
      const windKmh = Math.round(daily.wind_speed_10m_max?.[idx] ?? 14);
      const code = Math.round(daily.weather_code?.[idx] ?? (snowCm > 0 ? 73 : 2));
      return {
        date: dateStr,
        dayLabel,
        tempMaxC: maxC,
        tempMinC: minC,
        snowfallCm: snowCm,
        windMaxKmh: windKmh,
        weatherCode: code,
        conditionLabel: wmoCodeToLabel(code, snowCm),
      };
    });

    return {
      resortId: resort.id,
      resortName: resort.name,
      country: resort.country,
      elevationM: resort.elevationM,
      isLive: true,
      fetchedAtMs: Date.now(),
      days,
    };
  } catch {
    return buildSeasonalResortFallback(resort);
  } finally {
    window.clearTimeout(timeout);
  }
}
