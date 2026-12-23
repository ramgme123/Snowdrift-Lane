import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  CheckCircle2,
  Clock,
  CloudSnow,
  Compass,
  ExternalLink,
  Flame,
  Gift,
  Headphones,
  MapPin,
  Mountain,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Star,
  Thermometer,
  TrendingUp,
  Wind,
} from 'lucide-react';
import { createRng, generateNeighborhood } from '../game/levelGenerator';
import { fetchResort7DayForecast } from '../utils/resortWeather';
import { Translations } from '../i18n/translations';
import {
  COSMETIC_VARIANTS,
  CosmeticVariant,
  DailyChallengeDef,
  DailyPuzzleDef,
  getDailyChallengeForDate,
  getDailyPuzzleForDate,
  getLocalDateKey,
  LiveWeatherForecast,
  MOUNTAIN_RESORTS,
  PlayerProgress,
  RADIO_STATIONS,
  RadioStationId,
  Resort7DayForecast,
  RunHistoryEntry,
  TEMP_COSMETICS,
  WeatherPhase,
  WHEEL_PRIZES,
  WheelPrize,
  WORLD_THEMES,
} from '../types/game';
import { SoraCaptainAvatar, ThemeWorldBadge, YukiAvatar } from './AnimeMascotSprites';

/* -------------------------------------------------------------------------- */
/* 1. D3.js Performance Statistics Chart (Last 20 Sessions)                   */
/* -------------------------------------------------------------------------- */

interface StatisticsPanelProps {
  t: Translations;
  isDark: boolean;
  runHistory: RunHistoryEntry[];
  onReplaySeed?: (seed: string) => void;
}

export const StatisticsPanel: React.FC<StatisticsPanelProps> = ({
  t,
  isDark,
  runHistory,
  onReplaySeed,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const sessions = useMemo(() => {
    return runHistory.slice(0, 20).reverse();
  }, [runHistory]);

  const kpis = useMemo(() => {
    if (sessions.length === 0) {
      return { avgScore: 0, bestClear: 0, avgCombo: 0, totalRuns: 0 };
    }
    const avgScore = Math.round(
      sessions.reduce((acc, s) => acc + s.score, 0) / sessions.length
    );
    const bestClear = Math.max(...sessions.map((s) => s.snowClearedPct));
    const avgCombo = (
      sessions.reduce((acc, s) => acc + s.maxCombo, 0) / sessions.length
    ).toFixed(1);
    return {
      avgScore,
      bestClear,
      avgCombo,
      totalRuns: runHistory.length,
    };
  }, [sessions, runHistory.length]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = 640;
    const height = 210;
    const margin = { top: 18, right: 44, bottom: 28, left: 48 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    if (sessions.length === 0) return;

    const xMax = Math.max(1, sessions.length - 1);
    const xScale = d3.scaleLinear().domain([0, xMax]).range([0, innerW]);
    const maxScore = Math.max(1000, d3.max(sessions, (d) => d.score) || 1000);
    const yScore = d3.scaleLinear().domain([0, maxScore * 1.1]).range([innerH, 0]);
    const yClear = d3.scaleLinear().domain([0, 100]).range([innerH, 0]);

    // Gridlines
    g.append('g')
      .attr('opacity', 0.14)
      .call(
        d3
          .axisLeft(yScore)
          .ticks(4)
          .tickSize(-innerW)
          .tickFormat(() => '')
      )
      .selectAll('path')
      .remove();

    // Axes
    const xAxis = d3
      .axisBottom(xScale)
      .ticks(Math.min(sessions.length, 10))
      .tickFormat((d) => `#${Math.round(Number(d)) + 1}`);
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(xAxis)
      .attr('font-size', '10px')
      .attr('color', isDark ? '#94a3b8' : '#64748b');

    g.append('g')
      .call(
        d3
          .axisLeft(yScore)
          .ticks(4)
          .tickFormat((d) =>
            Number(d) >= 1000 ? `${(Number(d) / 1000).toFixed(1)}k` : String(d)
          )
      )
      .attr('font-size', '10px')
      .attr('color', '#f43f5e');

    g.append('g')
      .attr('transform', `translate(${innerW},0)`)
      .call(
        d3
          .axisRight(yClear)
          .ticks(4)
          .tickFormat((d) => `${d}%`)
      )
      .attr('font-size', '10px')
      .attr('color', '#0ea5e9');

    // Gradient for Score area
    const defs = svg.append('defs');
    const grad = defs
      .append('linearGradient')
      .attr('id', 'scoreAreaGrad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    grad.append('stop').attr('offset', '0%').attr('stop-color', '#fb7185').attr('stop-opacity', 0.36);
    grad.append('stop').attr('offset', '100%').attr('stop-color', '#fb7185').attr('stop-opacity', 0.02);

    const scoreArea = d3
      .area<RunHistoryEntry>()
      .x((_, i) => xScale(i))
      .y0(innerH)
      .y1((d) => yScore(d.score))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(sessions)
      .attr('fill', 'url(#scoreAreaGrad)')
      .attr('d', scoreArea);

    const scoreLine = d3
      .line<RunHistoryEntry>()
      .x((_, i) => xScale(i))
      .y((d) => yScore(d.score))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(sessions)
      .attr('fill', 'none')
      .attr('stroke', '#f43f5e')
      .attr('stroke-width', 2.5)
      .attr('d', scoreLine);

    const clearLine = d3
      .line<RunHistoryEntry>()
      .x((_, i) => xScale(i))
      .y((d) => yClear(d.snowClearedPct))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(sessions)
      .attr('fill', 'none')
      .attr('stroke', '#38bdf8')
      .attr('stroke-width', 2.2)
      .attr('stroke-dasharray', '5,3')
      .attr('d', clearLine);

    // Data points
    g.selectAll('.score-dot')
      .data(sessions)
      .enter()
      .append('circle')
      .attr('cx', (_, i) => xScale(i))
      .attr('cy', (d) => yScore(d.score))
      .attr('r', 3.6)
      .attr('fill', '#f43f5e')
      .attr('stroke', isDark ? '#1a2038' : '#ffffff')
      .attr('stroke-width', 1.5);

    g.selectAll('.clear-dot')
      .data(sessions)
      .enter()
      .append('circle')
      .attr('cx', (_, i) => xScale(i))
      .attr('cy', (d) => yClear(d.snowClearedPct))
      .attr('r', 3.2)
      .attr('fill', '#38bdf8')
      .attr('stroke', isDark ? '#1a2038' : '#ffffff')
      .attr('stroke-width', 1.5);

    // Hover interactive targets
    g.selectAll('.hover-band')
      .data(sessions)
      .enter()
      .append('rect')
      .attr('x', (_, i) => xScale(i) - innerW / Math.max(2, sessions.length * 2))
      .attr('y', 0)
      .attr('width', innerW / Math.max(1, sessions.length))
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mouseenter', (_, d) => {
        const idx = sessions.indexOf(d);
        setHoverIdx(idx >= 0 ? idx : null);
      })
      .on('mouseleave', () => setHoverIdx(null));
  }, [sessions, isDark]);

  const hovered = hoverIdx !== null ? sessions[hoverIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-rose-500" />
            {t.statsTitle}
          </h3>
          <p className="text-xs opacity-75 font-medium">{t.statsSubtitle}</p>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-bold">
          <span className="flex items-center gap-1.5 text-rose-500">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            Score
          </span>
          <span className="flex items-center gap-1.5 text-sky-500">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-sky-500" />
            {t.cleared} %
          </span>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        {[
          { label: 'Total Runs', val: kpis.totalRuns.toString(), color: 'text-indigo-500' },
          { label: 'Avg Score', val: kpis.avgScore.toLocaleString(), color: 'text-rose-500' },
          { label: 'Best Clear', val: `${kpis.bestClear}%`, color: 'text-sky-500' },
          { label: 'Avg Combo', val: `x${kpis.avgCombo}`, color: 'text-amber-500' },
        ].map((item) => (
          <div
            key={item.label}
            className={`px-3 py-2 rounded-2xl border-2 ${
              isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-white border-[#eadfd2]'
            }`}
          >
            <div className="text-[10px] opacity-70 font-bold">{item.label}</div>
            <div className={`font-mono-nums font-bold text-sm ${item.color}`}>
              {item.val}
            </div>
          </div>
        ))}
      </div>

      {sessions.length === 0 ? (
        <div
          className={`p-6 rounded-2xl border-2 text-center text-xs font-semibold opacity-75 ${
            isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-[#eadfd2]'
          }`}
        >
          Complete your first neighborhood run to unlock your 20-session D3 performance trend chart!
        </div>
      ) : (
        <div
          className={`relative p-2.5 rounded-2xl border-2 ${
            isDark ? 'bg-slate-900/60 border-slate-700' : 'bg-white border-[#eadfd2]'
          }`}
        >
          {hovered && (
            <div
              className={`absolute top-2 right-14 px-2.5 py-1 rounded-xl border text-[11px] font-bold pointer-events-none shadow-sm ${
                isDark
                  ? 'bg-[#1f2642] border-slate-600 text-slate-100'
                  : 'bg-[#fffaf0] border-amber-300 text-slate-800'
              }`}
            >
              <span className="font-display">{hovered.neighborhoodName}</span> ·{' '}
              <span className="font-mono-nums text-rose-500">
                {hovered.score.toLocaleString()} pts
              </span>{' '}
              · <span className="font-mono-nums text-sky-500">{hovered.snowClearedPct}%</span>
            </div>
          )}
          <svg
            ref={svgRef}
            viewBox="0 0 640 210"
            className="w-full h-44 sm:h-48 overflow-visible"
            role="img"
            aria-label={t.statsTitle}
          />
        </div>
      )}

      {/* Recharts 7-Day Gameplay Stats Chart (Snowflakes Earned & Avg Snowfall Intensity) */}
      <SevenDayGameplayChart isDark={isDark} runHistory={runHistory} />

      {/* Visual Timeline of Last 10 Neighborhoods Played */}
      <RecentNeighborhoodTimeline
        isDark={isDark}
        runHistory={runHistory}
        replayLabel={t.replaySeed}
        onReplaySeed={onReplaySeed}
      />
    </div>
  );
};

const SevenDayGameplayChart: React.FC<{ isDark: boolean; runHistory: RunHistoryEntry[] }> = ({
  isDark,
  runHistory,
}) => {
  const dailyData = useMemo(() => {
    const dayMap = new Map<string, { flakes: number; snowSum: number; runs: number }>();
    for (const run of runHistory) {
      const dk = getLocalDateKey(new Date(run.createdAtMs));
      const cur = dayMap.get(dk) || { flakes: 0, snowSum: 0, runs: 0 };
      const earned =
        typeof run.snowflakesEarned === 'number'
          ? run.snowflakesEarned
          : Math.max(15, Math.round(run.score / 18));
      const intensity =
        typeof run.avgSnowfallIntensity === 'number'
          ? run.avgSnowfallIntensity
          : Number((0.75 + Math.min(1.2, run.maxCombo * 0.05)).toFixed(2));
      cur.flakes += earned;
      cur.snowSum += intensity;
      cur.runs += 1;
      dayMap.set(dk, cur);
    }

    const rows: Array<{
      day: string;
      snowflakes: number;
      avgSnowfallPct: number;
      runs: number;
    }> = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400000);
      const dk = getLocalDateKey(dt);
      const label = dt.toLocaleDateString(undefined, { weekday: 'short' });
      const rec = dayMap.get(dk);
      rows.push({
        day: label,
        snowflakes: rec ? rec.flakes : 0,
        avgSnowfallPct: rec && rec.runs > 0 ? Math.round((rec.snowSum / rec.runs) * 100) : 0,
        runs: rec ? rec.runs : 0,
      });
    }
    return rows;
  }, [runHistory]);

  return (
    <div
      className={`p-3 rounded-2xl border-2 space-y-2 ${
        isDark ? 'bg-slate-900/60 border-slate-700' : 'bg-white border-[#eadfd2]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-display font-bold flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          7-Day Snowflake Earnings & Snowfall Intensity
        </span>
        <span className="text-[10px] font-bold opacity-75 flex items-center gap-3">
          <span className="text-sky-500">▮ Snowflakes (❄️)</span>
          <span className="text-amber-500">● Avg Snowfall (%)</span>
        </span>
      </div>
      <div className="w-full h-44">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={dailyData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
            <XAxis
              dataKey="day"
              tick={{ fontSize: 10, fill: isDark ? '#94a3b8' : '#64748b' }}
            />
            <YAxis
              yAxisId="left"
              tick={{ fontSize: 10, fill: '#38bdf8' }}
              allowDecimals={false}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fontSize: 10, fill: '#f59e0b' }}
              unit="%"
            />
            <Tooltip
              contentStyle={{
                backgroundColor: isDark ? '#1e293b' : '#fffdf8',
                borderColor: isDark ? '#475569' : '#e6d5c2',
                borderRadius: '12px',
                fontSize: '11px',
                fontWeight: 700,
              }}
            />
            <Bar
              yAxisId="left"
              dataKey="snowflakes"
              name="Snowflakes"
              fill="#38bdf8"
              radius={[6, 6, 0, 0]}
              barSize={22}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="avgSnowfallPct"
              name="Snowfall %"
              stroke="#f59e0b"
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: '#f59e0b' }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

const RecentNeighborhoodTimeline: React.FC<{
  isDark: boolean;
  runHistory: RunHistoryEntry[];
  replayLabel: string;
  onReplaySeed?: (seed: string) => void;
}> = ({ isDark, runHistory, replayLabel, onReplaySeed }) => {
  const recent = runHistory.slice(0, 10);
  if (recent.length === 0) return null;

  return (
    <div
      className={`p-3 rounded-2xl border-2 space-y-2.5 ${
        isDark ? 'bg-slate-900/60 border-slate-700' : 'bg-white border-[#eadfd2]'
      }`}
    >
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="font-display flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-emerald-500" />
          Recent Neighborhood Timeline (Last {recent.length})
        </span>
        <span className="text-[10px] opacity-70 font-mono-nums">Top 10 Shifts</span>
      </div>

      <div className="relative pl-4 space-y-2 before:content-[''] before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-sky-500/30">
        {recent.map((run, idx) => (
          <div
            key={run.id}
            className={`relative px-3 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
              isDark ? 'bg-slate-800/75 border-slate-700' : 'bg-[#fffaf2] border-[#eadfd2]'
            }`}
          >
            <span
              className={`absolute -left-[13px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 ${
                idx === 0
                  ? 'bg-amber-400 border-amber-600'
                  : 'bg-sky-400 border-sky-700'
              }`}
            />
            <div className="min-w-0">
              <div className="font-display font-bold truncate flex items-center gap-1.5">
                <span>{run.neighborhoodName}</span>
                <span className="text-[10px] font-mono-nums px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-500">
                  {run.seed}
                </span>
              </div>
              <div className="text-[10px] opacity-75 font-mono-nums">
                {run.biome} · {run.snowClearedPct}% cleared · x{run.maxCombo} combo ·{' '}
                {Math.round(run.durationSec)}s
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono-nums font-bold text-rose-500">
                {run.score.toLocaleString()} pts
              </span>
              {onReplaySeed && (
                <button
                  type="button"
                  onClick={() => onReplaySeed(run.seed)}
                  className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-500 hover:bg-sky-500/25 font-bold flex items-center gap-1 cursor-pointer text-[11px]"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{replayLabel}</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. D3.js Weather Dynamics & Live Snowy Region Forecast                     */
/* -------------------------------------------------------------------------- */

interface WeatherDynamicsPanelProps {
  t: Translations;
  isDark: boolean;
  seed: string;
  blizzardIntensity: number;
  liveWeather: LiveWeatherForecast | null;
  weatherLoading: boolean;
  windSpeedKmh?: number;
  comboDecayRatePerSec?: number;
  comboLevel?: number;
  favoriteResortId?: string;
  onChangeFavoriteResort?: (resortId: string) => void;
  onChangeIntensity: (val: number) => void;
  onRefreshLiveWeather: () => void;
}

interface HourlyForecastPoint {
  hour: number;
  snowCm: number;
  windKmh: number;
  tempC: number;
}

export const WeatherDynamicsPanel: React.FC<WeatherDynamicsPanelProps> = ({
  t,
  isDark,
  seed,
  blizzardIntensity,
  liveWeather,
  weatherLoading,
  windSpeedKmh = 12,
  comboDecayRatePerSec,
  comboLevel = 1,
  favoriteResortId = 'zermatt',
  onChangeFavoriteResort,
  onChangeIntensity,
  onRefreshLiveWeather,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const miniSnowSvgRef = useRef<SVGSVGElement | null>(null);
  const [hoverHour, setHoverHour] = useState<number | null>(null);
  const [hover24h, setHover24h] = useState<number | null>(null);
  const [correlationOpen, setCorrelationOpen] = useState(true);
  const [inspectWindKmh, setInspectWindKmh] = useState<number | null>(null);
  const [selectedResortId, setSelectedResortId] = useState<string>(favoriteResortId);
  const [resortForecast, setResortForecast] = useState<Resort7DayForecast | null>(null);
  const [resortLoading, setResortLoading] = useState(false);

  useEffect(() => {
    setSelectedResortId(favoriteResortId);
  }, [favoriteResortId]);

  const loadResortForecast = React.useCallback(async (resortId: string) => {
    setResortLoading(true);
    try {
      const data = await fetchResort7DayForecast(resortId);
      setResortForecast(data);
    } finally {
      setResortLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadResortForecast(selectedResortId);
  }, [selectedResortId, loadResortForecast]);

  const hourlyData = useMemo<HourlyForecastPoint[]>(() => {
    const rng = createRng(`${seed}-wx-48`);
    const baseMult = blizzardIntensity * (liveWeather?.intensityMult || 1);
    const windBase = 12 * (liveWeather?.windMult || 1);
    const baseTemp = typeof liveWeather?.temperatureC === 'number' ? liveWeather.temperatureC : -6;
    const points: HourlyForecastPoint[] = [];
    const phase = rng() * Math.PI * 2;
    for (let h = 0; h < 48; h++) {
      const wave = 0.5 + 0.5 * Math.sin((h / 24) * Math.PI * 2 + phase);
      const gust = 0.75 + rng() * 0.5;
      const tempWave = Math.cos((h / 24) * Math.PI * 2) * 5;
      points.push({
        hour: h,
        snowCm: Number(((0.6 + wave * 3.1) * baseMult * gust).toFixed(2)),
        windKmh: Number((windBase + wave * 18 * gust).toFixed(1)),
        tempC: Number((baseTemp * 0.4 - 6 + tempWave + rng() * 2).toFixed(1)),
      });
    }
    return points;
  }, [seed, blizzardIntensity, liveWeather]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = 640;
    const height = 200;
    const margin = { top: 18, right: 48, bottom: 26, left: 44 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLinear().domain([0, 47]).range([0, innerW]);
    const maxSnow = Math.max(4, d3.max(hourlyData, (d) => d.snowCm) || 5);
    const ySnow = d3.scaleLinear().domain([0, maxSnow * 1.15]).range([innerH, 0]);
    const maxWind = Math.max(25, d3.max(hourlyData, (d) => d.windKmh) || 35);
    const yWind = d3.scaleLinear().domain([0, maxWind * 1.15]).range([innerH, 0]);
    const minTemp = Math.min(-18, (d3.min(hourlyData, (d) => d.tempC) ?? -15) - 2);
    const maxTemp = Math.max(4, (d3.max(hourlyData, (d) => d.tempC) ?? 0) + 2);
    const yTemp = d3.scaleLinear().domain([minTemp, maxTemp]).range([innerH, 0]);

    g.append('g')
      .attr('opacity', 0.14)
      .call(
        d3
          .axisLeft(ySnow)
          .ticks(4)
          .tickSize(-innerW)
          .tickFormat(() => '')
      )
      .selectAll('path')
      .remove();

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(xScale)
          .tickValues([0, 6, 12, 18, 24, 30, 36, 42, 47])
          .tickFormat((d) => `${Number(d)}h`)
      )
      .attr('font-size', '10px')
      .attr('color', isDark ? '#94a3b8' : '#64748b');

    g.append('g')
      .call(
        d3
          .axisLeft(ySnow)
          .ticks(4)
          .tickFormat((d) => `${d}cm`)
      )
      .attr('font-size', '10px')
      .attr('color', '#38bdf8');

    g.append('g')
      .attr('transform', `translate(${innerW},0)`)
      .call(
        d3
          .axisRight(yWind)
          .ticks(4)
          .tickFormat((d) => `${d}km/h`)
      )
      .attr('font-size', '10px')
      .attr('color', '#a78bfa');

    const barW = Math.max(5, innerW / 54);
    g.selectAll('.snow-bar')
      .data(hourlyData)
      .enter()
      .append('rect')
      .attr('x', (d) => xScale(d.hour) - barW / 2)
      .attr('y', (d) => ySnow(d.snowCm))
      .attr('width', barW)
      .attr('height', (d) => innerH - ySnow(d.snowCm))
      .attr('rx', 2.5)
      .attr('fill', '#38bdf8')
      .attr('opacity', 0.5);

    const windLine = d3
      .line<HourlyForecastPoint>()
      .x((d) => xScale(d.hour))
      .y((d) => yWind(d.windKmh))
      .curve(d3.curveCatmullRom);

    g.append('path')
      .datum(hourlyData)
      .attr('fill', 'none')
      .attr('stroke', '#a78bfa')
      .attr('stroke-width', 2.2)
      .attr('stroke-dasharray', '5,3')
      .attr('d', windLine);

    const tempLine = d3
      .line<HourlyForecastPoint>()
      .x((d) => xScale(d.hour))
      .y((d) => yTemp(d.tempC))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(hourlyData)
      .attr('fill', 'none')
      .attr('stroke', '#fb7185')
      .attr('stroke-width', 2.4)
      .attr('d', tempLine);

    g.selectAll('.wx-hover')
      .data(hourlyData)
      .enter()
      .append('rect')
      .attr('x', (d) => xScale(d.hour) - innerW / 96)
      .attr('y', 0)
      .attr('width', innerW / 48)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mouseenter', (_, d) => setHoverHour(d.hour))
      .on('mouseleave', () => setHoverHour(null));
  }, [hourlyData, isDark]);

  // Dedicated D3 24-Hour Snowfall Intensity Mini-Line Chart
  const next24hSnow = useMemo(() => hourlyData.slice(0, 24), [hourlyData]);

  useEffect(() => {
    const svgEl = miniSnowSvgRef.current;
    if (!svgEl) return;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = 560;
    const height = 128;
    const margin = { top: 12, right: 16, bottom: 22, left: 38 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const xScale = d3.scaleLinear().domain([0, 23]).range([0, innerW]);
    const maxCm = Math.max(3, (d3.max(next24hSnow, (d) => d.snowCm) || 3) * 1.18);
    const yScale = d3.scaleLinear().domain([0, maxCm]).range([innerH, 0]);

    const defs = svg.append('defs');
    const grad = defs
      .append('linearGradient')
      .attr('id', 'miniSnowGrad24')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    grad.append('stop').attr('offset', '0%').attr('stop-color', '#38bdf8').attr('stop-opacity', 0.45);
    grad.append('stop').attr('offset', '100%').attr('stop-color', '#38bdf8').attr('stop-opacity', 0.03);

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(xScale)
          .tickValues([0, 4, 8, 12, 16, 20, 23])
          .tickFormat((d) => `+${Number(d)}h`)
      )
      .attr('font-size', '9.5px')
      .attr('color', isDark ? '#94a3b8' : '#64748b');

    g.append('g')
      .call(
        d3
          .axisLeft(yScale)
          .ticks(3)
          .tickFormat((d) => `${d}cm`)
      )
      .attr('font-size', '9.5px')
      .attr('color', '#38bdf8');

    const area = d3
      .area<HourlyForecastPoint>()
      .x((d) => xScale(d.hour))
      .y0(innerH)
      .y1((d) => yScale(d.snowCm))
      .curve(d3.curveCatmullRom);

    g.append('path').datum(next24hSnow).attr('fill', 'url(#miniSnowGrad24)').attr('d', area);

    const line = d3
      .line<HourlyForecastPoint>()
      .x((d) => xScale(d.hour))
      .y((d) => yScale(d.snowCm))
      .curve(d3.curveCatmullRom);

    g.append('path')
      .datum(next24hSnow)
      .attr('fill', 'none')
      .attr('stroke', '#0ea5e9')
      .attr('stroke-width', 2.4)
      .attr('d', line);

    g.selectAll('.mini-dot')
      .data(next24hSnow.filter((_, idx) => idx % 3 === 0))
      .enter()
      .append('circle')
      .attr('cx', (d) => xScale(d.hour))
      .attr('cy', (d) => yScale(d.snowCm))
      .attr('r', 2.8)
      .attr('fill', '#38bdf8');

    g.selectAll('.mini-hit')
      .data(next24hSnow)
      .enter()
      .append('rect')
      .attr('x', (d) => xScale(d.hour) - innerW / 48)
      .attr('y', 0)
      .attr('width', innerW / 24)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mouseenter', (_, d) => setHover24h(d.hour))
      .on('mouseleave', () => setHover24h(null));
  }, [next24hSnow, isDark]);

  // 5-Day Temperature & Snowfall Probability Trend (Weather Details Recharts Widget)
  const fiveDayTrend = useMemo(() => {
    const rng = createRng(`${seed}-5day-trend`);
    const baseTemp = typeof liveWeather?.temperatureC === 'number' ? liveWeather.temperatureC : -5;
    const baseSnow = typeof liveWeather?.snowfallCmPerHr === 'number' ? liveWeather.snowfallCmPerHr : 2.5;
    const rows: Array<{
      day: string;
      highC: number;
      lowC: number;
      snowProbPct: number;
    }> = [];
    for (let i = 0; i < 5; i++) {
      const dt = new Date(Date.now() + i * 86400000);
      const dayLabel = i === 0 ? 'Today' : dt.toLocaleDateString(undefined, { weekday: 'short' });
      const swing = Math.round((rng() - 0.5) * 6);
      const highC = Math.round(baseTemp + swing + 2);
      const lowC = Math.round(highC - 5 - rng() * 4);
      const snowProbPct = Math.min(
        98,
        Math.max(18, Math.round(45 + baseSnow * 8 * blizzardIntensity + (rng() - 0.35) * 30))
      );
      rows.push({ day: dayLabel, highC, lowC, snowProbPct });
    }
    return rows;
  }, [seed, liveWeather, blizzardIntensity]);

  // Interactive Wind Speed vs. Combo Decay Curve (0..80 km/h)
  const maxComboWin = 2.6 + (Math.max(1, comboLevel) - 1) * 0.35;
  const decayCurve = useMemo(() => {
    const pts: Array<{ wind: number; decayRate: number; windowSec: number }> = [];
    for (let w = 0; w <= 80; w += 5) {
      const penalty = 1 + Math.min(0.65, w / 95);
      const decayRate = Number((penalty / Math.max(1, maxComboWin)).toFixed(3));
      const windowSec = Number((maxComboWin / penalty).toFixed(2));
      pts.push({ wind: w, decayRate, windowSec });
    }
    return pts;
  }, [maxComboWin]);

  const activeWind = inspectWindKmh !== null ? inspectWindKmh : Math.min(80, Math.round(windSpeedKmh));
  const activePenalty = 1 + Math.min(0.65, activeWind / 95);
  const activeDecayRate =
    inspectWindKmh === null && typeof comboDecayRatePerSec === 'number'
      ? comboDecayRatePerSec
      : Number((activePenalty / Math.max(1, maxComboWin)).toFixed(3));
  const activeWindowSec = Number((maxComboWin / activePenalty).toFixed(2));

  const hoveredPoint = hoverHour !== null ? hourlyData[hoverHour] : null;
  const hovered24Point = hover24h !== null ? next24hSnow[hover24h] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <Wind className="w-4 h-4 text-sky-500" />
            {t.weatherDynamicsTitle}
          </h3>
          <p className="text-xs opacity-75 font-medium">{t.weatherDynamicsSubtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCorrelationOpen((v) => !v)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border-2 border-b-4 flex items-center gap-1 cursor-pointer active:translate-y-0.5 active:border-b-2 ${
              correlationOpen
                ? 'bg-violet-500 border-violet-700 text-white'
                : isDark
                ? 'bg-slate-800 border-slate-600 text-slate-200'
                : 'bg-white border-[#eadfd2] text-slate-700'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Wind vs Combo</span>
          </button>

          <button
            type="button"
            onClick={onRefreshLiveWeather}
            disabled={weatherLoading}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-500 border-2 border-sky-700 border-b-4 text-white hover:brightness-105 disabled:opacity-60 flex items-center gap-1.5 cursor-pointer active:translate-y-0.5 active:border-b-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
            <span>{t.refreshForecast}</span>
          </button>
        </div>
      </div>

      {/* Live Snowy Region Weather Card */}
      <div
        className={`p-3 rounded-2xl border-2 text-xs ${
          isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-[#f4faff] border-sky-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold">
            <CloudSnow className="w-4 h-4 text-sky-500" />
            <span>
              {t.liveRegionWeather}:{' '}
              <b className="text-sky-500">{liveWeather?.region || 'Sapporo, Hokkaido'}</b>
            </span>
            {liveWeather?.isLive && (
              <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-500 text-[10px]">
                LIVE SEARCH
              </span>
            )}
          </div>
          {liveWeather && (
            <div className="font-mono-nums font-bold flex items-center gap-3">
              <span>{liveWeather.condition}</span>
              <span>{liveWeather.temperatureC}°C</span>
              <span>💨 {liveWeather.windKmh} km/h</span>
              <span>❄️ {liveWeather.snowfallCmPerHr} cm/h</span>
            </div>
          )}
        </div>
        {liveWeather && (
          <p className="mt-1.5 text-[11px] opacity-80 leading-snug">{liveWeather.summary}</p>
        )}
        {liveWeather && liveWeather.sources.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {liveWeather.sources.slice(0, 3).map((src, idx) => (
              <a
                key={idx}
                href={src.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-300 text-[10px] font-bold hover:underline"
              >
                <span>{src.title}</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Live 7-Day Mountain Resort Winter Temperature & Snowfall Forecast */}
      <div
        className={`p-3 rounded-2xl border-2 space-y-2.5 text-xs ${
          isDark
            ? 'bg-gradient-to-br from-sky-950/60 to-slate-900/90 border-sky-500/45'
            : 'bg-gradient-to-br from-sky-50 to-white border-sky-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold">
            <Mountain className="w-4 h-4 text-sky-500 shrink-0" />
            <span className="font-display">7-Day Mountain Resort Snow &amp; Temp Forecast</span>
            {resortForecast && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                  resortForecast.isLive
                    ? 'bg-emerald-500/20 text-emerald-500'
                    : 'bg-amber-500/20 text-amber-500'
                }`}
              >
                {resortForecast.isLive ? 'LIVE 7D' : 'SEASONAL'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {onChangeFavoriteResort && (
              <button
                type="button"
                onClick={() => onChangeFavoriteResort(selectedResortId)}
                className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  favoriteResortId === selectedResortId
                    ? 'bg-amber-400/20 border-amber-400 text-amber-500'
                    : isDark
                    ? 'bg-slate-800 border-slate-600 text-slate-300 hover:border-amber-400'
                    : 'bg-white border-slate-300 text-slate-700 hover:border-amber-400'
                }`}
                title="Save as favorite mountain resort"
              >
                <Star
                  className={`w-3 h-3 ${
                    favoriteResortId === selectedResortId ? 'fill-amber-400 text-amber-400' : ''
                  }`}
                />
                <span>{favoriteResortId === selectedResortId ? 'Favorite' : 'Set Favorite'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadResortForecast(selectedResortId)}
              disabled={resortLoading}
              className="px-2 py-1 rounded-lg bg-sky-500 border border-sky-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${resortLoading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
          </div>
        </div>

        {/* Mountain Resort Selector Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 cozy-scroll">
          {MOUNTAIN_RESORTS.map((resort) => {
            const active = selectedResortId === resort.id;
            const isFav = favoriteResortId === resort.id;
            return (
              <button
                key={resort.id}
                type="button"
                onClick={() => setSelectedResortId(resort.id)}
                className={`shrink-0 px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ${
                  active
                    ? 'bg-sky-600 border-sky-400 text-white shadow-sm'
                    : isDark
                    ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-slate-500'
                    : 'bg-white border-slate-200 text-slate-800 hover:border-sky-300'
                }`}
              >
                <span>{resort.badge}</span>
                <span>{resort.name}</span>
                {isFav && <Star className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />}
              </button>
            );
          })}
        </div>

        {resortForecast && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-xl bg-slate-500/10">
              <span className="font-bold">
                {resortForecast.resortName}, {resortForecast.country} ({resortForecast.elevationM}m)
              </span>
              <div className="flex items-center gap-3 font-mono-nums font-bold">
                <span className="text-sky-500">
                  ❄️ 7-Day Snow:{' '}
                  {resortForecast.days
                    .reduce((acc, d) => acc + d.snowfallCm, 0)
                    .toFixed(1)}{' '}
                  cm
                </span>
                <span className="text-rose-500">
                  🌡️ {Math.min(...resortForecast.days.map((d) => d.tempMinC))}°C /{' '}
                  {Math.max(...resortForecast.days.map((d) => d.tempMaxC))}°C
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-7 gap-1.5">
              {resortForecast.days.map((day) => {
                const maxSnow = Math.max(
                  4,
                  ...resortForecast.days.map((d) => d.snowfallCm)
                );
                const snowBarPct = Math.round((day.snowfallCm / maxSnow) * 100);
                return (
                  <div
                    key={day.date}
                    className={`p-2 rounded-xl border flex flex-col justify-between gap-1 text-center ${
                      isDark
                        ? 'bg-slate-900/75 border-slate-700'
                        : 'bg-white border-sky-100 shadow-xs'
                    }`}
                  >
                    <div className="text-[11px] font-display font-bold truncate">
                      {day.dayLabel}
                    </div>
                    <div className="text-[10px] opacity-75 truncate">{day.conditionLabel}</div>
                    <div className="font-mono-nums text-[11px] font-bold">
                      <span className="text-rose-500">{day.tempMaxC}°</span>
                      <span className="opacity-45"> / </span>
                      <span className="text-sky-500">{day.tempMinC}°C</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300"
                        style={{ width: `${Math.max(8, snowBarPct)}%` }}
                      />
                    </div>
                    <div className="font-mono-nums text-[10px] font-bold text-sky-500">
                      ❄️ {day.snowfallCm} cm
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Interactive Wind Speed vs. Combo Decay Graph Overlay */}
      {correlationOpen && (
        <div
          className={`p-3 rounded-2xl border-2 space-y-2 ${
            isDark
              ? 'bg-gradient-to-br from-violet-950/60 to-slate-900/80 border-violet-500/50'
              : 'bg-gradient-to-br from-violet-50 to-sky-50 border-violet-300'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-display font-bold flex items-center gap-1.5 text-violet-500">
              <Activity className="w-3.5 h-3.5" />
              Wind Speed vs. Combo Decay Overlay
            </span>
            <div className="flex items-center gap-2 font-mono-nums text-[11px] font-bold">
              <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-500">
                💨 {activeWind} km/h
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-500">
                Decay {Math.round(activeDecayRate * 100)}%/s
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-500">
                Hold {activeWindowSec}s
              </span>
            </div>
          </div>

          <p className="text-[11px] opacity-80 leading-snug">
            Strong crosswinds speed up combo timer decay. Drag or click the curve to simulate how wind intensity affects your Lv.{comboLevel} combo hold window:
          </p>

          <div className="relative">
            <svg
              viewBox="0 0 540 120"
              className="w-full h-28 overflow-visible"
              role="img"
              aria-label="Wind speed versus combo decay correlation chart"
              onMouseLeave={() => setInspectWindKmh(null)}
            >
              <line x1="38" y1="95" x2="520" y2="95" stroke="currentColor" strokeOpacity="0.2" />
              <line x1="38" y1="14" x2="38" y2="95" stroke="currentColor" strokeOpacity="0.2" />
              {/* Curve path */}
              <path
                fill="none"
                stroke="#8b5cf6"
                strokeWidth="2.6"
                d={decayCurve
                  .map((pt, idx) => {
                    const x = 38 + (pt.wind / 80) * 482;
                    const y = 95 - Math.min(1, (pt.decayRate - 0.15) / 0.55) * 76;
                    return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
              />
              {/* Live Wind Marker */}
              {(() => {
                const liveClamped = Math.min(80, Math.max(0, windSpeedKmh));
                const lx = 38 + (liveClamped / 80) * 482;
                const livePen = 1 + Math.min(0.65, liveClamped / 95);
                const liveRate = livePen / Math.max(1, maxComboWin);
                const ly = 95 - Math.min(1, (liveRate - 0.15) / 0.55) * 76;
                return (
                  <g>
                    <line
                      x1={lx}
                      y1={14}
                      x2={lx}
                      y2={95}
                      stroke="#38bdf8"
                      strokeDasharray="3,3"
                      strokeWidth="1.5"
                    />
                    <circle cx={lx} cy={ly} r="5.5" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" />
                  </g>
                );
              })()}
              {/* Interactive hover segments */}
              {decayCurve.map((pt) => {
                const x = 38 + (pt.wind / 80) * 482;
                return (
                  <rect
                    key={pt.wind}
                    x={x - 14}
                    y={10}
                    width={28}
                    height={90}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setInspectWindKmh(pt.wind)}
                    onClick={() => setInspectWindKmh(pt.wind)}
                  />
                );
              })}
              <text x="38" y="112" fontSize="9.5" fill="currentColor" opacity="0.65">
                0 km/h
              </text>
              <text x="260" y="112" fontSize="9.5" fill="currentColor" opacity="0.65" textAnchor="middle">
                40 km/h
              </text>
              <text x="520" y="112" fontSize="9.5" fill="currentColor" opacity="0.65" textAnchor="end">
                80 km/h
              </text>
              <text x="4" y="22" fontSize="9" fill="#f43f5e" fontWeight="bold">
                High
              </text>
              <text x="4" y="92" fontSize="9" fill="#10b981" fontWeight="bold">
                Calm
              </text>
            </svg>
          </div>
        </div>
      )}

      {/* Blizzard Intensity Slider */}
      <div
        className={`p-3 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 text-xs ${
          isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-[#eadfd2]'
        }`}
      >
        <div className="flex items-center gap-2 font-bold">
          <CloudSnow className="w-4 h-4 text-indigo-400" />
          <span>{t.blizzardIntensity}</span>
          <span className="font-mono-nums text-sky-500">
            {Math.round(blizzardIntensity * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0.2}
          max={2.0}
          step={0.05}
          value={blizzardIntensity}
          onChange={(e) => onChangeIntensity(Number(e.target.value))}
          className="flex-1 min-w-[160px] accent-sky-500 cursor-pointer"
          aria-label={t.blizzardIntensity}
        />
      </div>

      {/* D3 24-Hour Snowfall Mini-Line Chart & Recharts 5-Day Temperature/Snow Trend */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          className={`relative p-2.5 rounded-2xl border-2 ${
            isDark ? 'bg-slate-900/60 border-slate-700' : 'bg-white border-[#eadfd2]'
          }`}
        >
          <div className="flex items-center justify-between px-1 mb-1 text-[11px] font-bold">
            <span className="flex items-center gap-1 text-sky-500">
              <CloudSnow className="w-3.5 h-3.5" />
              24h Snowfall Intensity
            </span>
            {hovered24Point && (
              <span className="font-mono-nums text-[10px] text-amber-500">
                +{hovered24Point.hour}h: {hovered24Point.snowCm} cm/h
              </span>
            )}
          </div>
          <svg
            ref={miniSnowSvgRef}
            viewBox="0 0 560 128"
            className="w-full h-28 overflow-visible"
            role="img"
            aria-label="24-hour predicted snowfall intensity"
          />
        </div>

        <div
          className={`p-2.5 rounded-2xl border-2 ${
            isDark ? 'bg-slate-900/60 border-slate-700' : 'bg-white border-[#eadfd2]'
          }`}
        >
          <div className="flex items-center justify-between px-1 mb-1 text-[11px] font-bold">
            <span className="flex items-center gap-1 text-rose-500">
              <Thermometer className="w-3.5 h-3.5" />
              5-Day Temp & Snow Prob.
            </span>
            <span className="text-[10px] opacity-75">°C / %</span>
          </div>
          <div className="w-full h-28">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={fiveDayTrend} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 9.5, fill: isDark ? '#94a3b8' : '#64748b' }}
                />
                <YAxis
                  yAxisId="temp"
                  tick={{ fontSize: 9.5, fill: '#fb7185' }}
                />
                <YAxis
                  yAxisId="prob"
                  orientation="right"
                  domain={[0, 100]}
                  hide
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#1e293b' : '#fffdf8',
                    borderColor: isDark ? '#475569' : '#e6d5c2',
                    borderRadius: '10px',
                    fontSize: '10px',
                    fontWeight: 700,
                  }}
                />
                <Area
                  yAxisId="prob"
                  type="monotone"
                  dataKey="snowProbPct"
                  name="Snow Prob %"
                  stroke="#38bdf8"
                  fill="#38bdf8"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <Area
                  yAxisId="temp"
                  type="monotone"
                  dataKey="highC"
                  name="High °C"
                  stroke="#fb7185"
                  fill="#fb7185"
                  fillOpacity={0.12}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* D3 48-hour chart */}
      <div
        className={`relative p-2.5 rounded-2xl border-2 ${
          isDark ? 'bg-slate-900/60 border-slate-700' : 'bg-white border-[#eadfd2]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 mb-1 text-[10px] font-bold opacity-85">
          <span>48h Forecast · Seed {seed}</span>
          <span className="flex flex-wrap items-center gap-3">
            <span className="text-sky-500">▮ Snowfall (cm/h)</span>
            <span className="text-violet-400">┄ Wind (km/h)</span>
            <span className="text-rose-500">― Temp (°C)</span>
          </span>
        </div>
        {hoveredPoint && (
          <div
            className={`absolute top-8 right-12 px-2.5 py-1 rounded-xl border text-[10px] font-bold pointer-events-none shadow-sm font-mono-nums ${
              isDark
                ? 'bg-[#1f2642] border-slate-600 text-slate-100'
                : 'bg-[#fffaf0] border-amber-300 text-slate-800'
            }`}
          >
            +{hoveredPoint.hour}h · ❄️ {hoveredPoint.snowCm}cm · 💨 {hoveredPoint.windKmh}km/h · 🌡️{' '}
            {hoveredPoint.tempC}°C
          </div>
        )}
        <svg
          ref={svgRef}
          viewBox="0 0 640 200"
          className="w-full h-44 sm:h-48 overflow-visible"
          role="img"
          aria-label={t.weatherDynamicsTitle}
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Daily Lucky Wheel & Rare Metallic Truck Variants                        */
/* -------------------------------------------------------------------------- */

interface LuckyWheelPanelProps {
  t: Translations;
  progress: PlayerProgress;
  onSpinPrize: (prize: WheelPrize) => void;
  onSelectVariant: (variant: CosmeticVariant) => void;
}

export const LuckyWheelPanel: React.FC<LuckyWheelPanelProps> = ({
  t,
  progress,
  onSpinPrize,
  onSelectVariant,
}) => {
  const isDark = progress.darkMode;
  const todayKey = getLocalDateKey();
  const canSpin = progress.lastWheelSpinDate !== todayKey;

  const [spinning, setSpinning] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [lastWon, setLastWon] = useState<WheelPrize | null>(null);

  const handleSpin = () => {
    if (!canSpin || spinning) return;
    setSpinning(true);
    const chosenIdx = Math.floor(Math.random() * WHEEL_PRIZES.length);
    const prize = WHEEL_PRIZES[chosenIdx];
    const segAngle = 360 / WHEEL_PRIZES.length;
    // Land segment chosenIdx at top (0 deg)
    const targetAngle = 360 - (chosenIdx * segAngle + segAngle / 2);
    const nextRot = rotationDeg + 1440 + ((targetAngle - (rotationDeg % 360) + 360) % 360);
    setRotationDeg(nextRot);

    window.setTimeout(() => {
      setSpinning(false);
      setLastWon(prize);
      onSpinPrize(prize);
    }, 3300);
  };

  const segAngle = 360 / WHEEL_PRIZES.length;

  const describeArc = (idx: number) => {
    const startRad = ((idx * segAngle - 90) * Math.PI) / 180;
    const endRad = (((idx + 1) * segAngle - 90) * Math.PI) / 180;
    const r = 100;
    const x1 = 110 + r * Math.cos(startRad);
    const y1 = 110 + r * Math.sin(startRad);
    const x2 = 110 + r * Math.cos(endRad);
    const y2 = 110 + r * Math.sin(endRad);
    return `M 110 110 L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <Gift className="w-4 h-4 text-rose-500" />
            {t.wheelTitle}
          </h3>
          <p className="text-xs opacity-75 font-medium">{t.wheelSubtitle}</p>
        </div>
        <span className="font-mono-nums text-xs font-bold px-3 py-1 rounded-xl bg-sky-500/15 text-sky-500">
          ❄️ {progress.snowflakes.toLocaleString()}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        {/* SVG Spinning Wheel */}
        <div className="flex flex-col items-center">
          <div className="relative w-52 h-52 flex items-center justify-center">
            {/* Pointer Triangle */}
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[16px] border-l-transparent border-r-transparent border-t-rose-500 drop-shadow" />
            <svg
              viewBox="0 0 220 220"
              className="w-full h-full drop-shadow-lg"
              style={{
                transform: `rotate(${rotationDeg}deg)`,
                transition: spinning
                  ? 'transform 3.2s cubic-bezier(0.15, 0.85, 0.25, 1)'
                  : 'none',
              }}
            >
              <circle cx="110" cy="110" r="106" fill="#334155" />
              {WHEEL_PRIZES.map((p, idx) => {
                const midAngle = idx * segAngle + segAngle / 2 - 90;
                const rad = (midAngle * Math.PI) / 180;
                const tx = 110 + 66 * Math.cos(rad);
                const ty = 110 + 66 * Math.sin(rad);
                return (
                  <g key={p.id}>
                    <path
                      d={describeArc(idx)}
                      fill={p.color}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={tx}
                      y={ty}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="16"
                      transform={`rotate(${idx * segAngle + segAngle / 2}, ${tx}, ${ty})`}
                    >
                      {p.badge}
                    </text>
                  </g>
                );
              })}
              <circle cx="110" cy="110" r="22" fill="#fffdf8" stroke="#334155" strokeWidth="4" />
              <text
                x="110"
                y="111"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="14"
              >
                ❄️
              </text>
            </svg>
          </div>
        </div>

        {/* Spin CTA & Rare Metallic Finishes */}
        <div className="space-y-3">
          {lastWon && (
            <div className="p-2.5 rounded-2xl border-2 border-amber-400 bg-amber-400/20 text-xs font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                {lastWon.badge}{' '}
                {lastWon.type === 'variant' && lastWon.variant
                  ? `${COSMETIC_VARIANTS[lastWon.variant].label} (+${lastWon.flakes} ❄️)`
                  : `+${lastWon.flakes} ❄️`}
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={!canSpin || spinning}
            onClick={handleSpin}
            className={`w-full py-3 rounded-2xl font-display font-bold text-sm border-2 border-b-[5px] transition-all flex items-center justify-center gap-2 ${
              canSpin && !spinning
                ? 'bg-gradient-to-b from-[#ff8f85] to-[#e96a60] border-[#b9453c] text-white hover:brightness-105 active:translate-y-0.5 active:border-b-2 cursor-pointer'
                : 'bg-slate-500/20 border-slate-400/30 opacity-60 cursor-not-allowed'
            }`}
          >
            <Gift className="w-4 h-4" />
            <span>{spinning ? 'Spinning...' : canSpin ? t.spinWheelBtn : t.wheelSpunToday}</span>
          </button>

          <div>
            <div className="text-xs font-bold mb-1.5 opacity-85">{t.cosmeticVariantsLabel}</div>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {(Object.keys(COSMETIC_VARIANTS) as CosmeticVariant[]).map((vk) => {
                const v = COSMETIC_VARIANTS[vk];
                const unlocked = vk === 'none' || progress.unlockedVariants.includes(vk);
                const active = progress.activeVariant === vk;
                return (
                  <button
                    key={vk}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectVariant(vk)}
                    className={`px-2.5 py-2 rounded-xl border-2 text-left font-bold flex items-center gap-1.5 transition-all ${
                      active
                        ? 'bg-sky-500/20 border-sky-400 text-sky-500'
                        : unlocked
                        ? isDark
                          ? 'bg-slate-800/70 border-slate-700 hover:border-slate-500 cursor-pointer'
                          : 'bg-white border-[#eadfd2] hover:border-amber-300 cursor-pointer'
                        : 'opacity-45 border-slate-500/20 cursor-not-allowed'
                    }`}
                  >
                    <span>{v.badge}</span>
                    <span className="truncate text-[11px]">{v.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Persistent 2D Mini-Map Atlas of Unlocked Neighborhoods                  */
/* -------------------------------------------------------------------------- */

const MiniMapCanvas: React.FC<{ seed: string; isDark: boolean }> = ({ seed, isDark }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const hood = generateNeighborhood(seed, isDark);
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = isDark ? '#162038' : '#eaf3fc';
    ctx.fillRect(0, 0, w, h);

    const mapCoord = (v: number) => ((v + 21) / 42) * (w - 16) + 8;

    // Road snow cells
    hood.cells.forEach((c) => {
      const px = mapCoord(c.x);
      const py = mapCoord(c.z);
      ctx.fillStyle =
        c.depth === 3
          ? isDark
            ? '#64748b'
            : '#cbd5e1'
          : isDark
          ? '#475569'
          : '#94a3b8';
      ctx.fillRect(px - 2, py - 2, 4.5, 4.5);
      if (c.hasGoldenFlake) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
      }
    });

    // Cottages
    hood.cottages.forEach((cot) => {
      const px = mapCoord(cot.x);
      const py = mapCoord(cot.z);
      ctx.fillStyle = '#f48b82';
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // Spawn marker
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(mapCoord(hood.spawnX), mapCoord(hood.spawnZ), 3.8, 0, Math.PI * 2);
    ctx.fill();
  }, [seed, isDark]);

  return (
    <canvas
      ref={canvasRef}
      width={120}
      height={120}
      className="w-24 h-24 rounded-xl border border-slate-500/25 shrink-0"
    />
  );
};

interface MiniMapAtlasPanelProps {
  t: Translations;
  isDark: boolean;
  unlockedSeeds: string[];
  runHistory: RunHistoryEntry[];
  onPlaySeed: (seed: string) => void;
}

export const MiniMapAtlasPanel: React.FC<MiniMapAtlasPanelProps> = ({
  t,
  isDark,
  unlockedSeeds,
  runHistory,
  onPlaySeed,
}) => {
  const bestBySeed = useMemo(() => {
    const map = new Map<string, number>();
    runHistory.forEach((r) => {
      map.set(r.seed, Math.max(map.get(r.seed) || 0, r.score));
    });
    return map;
  }, [runHistory]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <Compass className="w-4 h-4 text-emerald-500" />
            {t.minimapTitle}
          </h3>
          <p className="text-xs opacity-75 font-medium">{t.minimapSubtitle}</p>
        </div>
        <span className="font-mono-nums text-xs font-bold px-3 py-1 rounded-xl bg-emerald-500/15 text-emerald-500">
          {unlockedSeeds.length} Lanes
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {unlockedSeeds.map((seed) => {
          const preview = generateNeighborhood(seed, isDark);
          const best = bestBySeed.get(seed) || 0;
          return (
            <div
              key={seed}
              className={`p-2.5 rounded-2xl border-2 flex items-center gap-3 ${
                isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-white border-[#eadfd2]'
              }`}
            >
              <MiniMapCanvas seed={seed} isDark={isDark} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="font-display font-bold text-xs truncate">{preview.name}</div>
                <div className="flex items-center gap-1.5 text-[10px] font-mono-nums opacity-75">
                  <MapPin className="w-3 h-3 text-sky-500 shrink-0" />
                  <span className="truncate">{seed}</span>
                </div>
                <div className="text-[11px] font-mono-nums font-bold text-rose-500">
                  {best > 0 ? `Best: ${best.toLocaleString()}` : preview.biome}
                </div>
                <button
                  type="button"
                  onClick={() => onPlaySeed(seed)}
                  className="w-full py-1 px-2 rounded-xl text-[11px] font-bold bg-sky-500 border-2 border-sky-700 border-b-4 text-white hover:brightness-105 active:translate-y-0.5 active:border-b-2 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>{t.plowNow}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Cozy Radio Deck & 8D Spatial Audio Controller                           */
/* -------------------------------------------------------------------------- */

interface RadioPlayerPanelProps {
  t: Translations;
  progress: PlayerProgress;
  weatherPhase: WeatherPhase;
  onSelectStation: (stationId: RadioStationId) => void;
  onTogglePlay: () => void;
  onToggle8d: () => void;
}

export const RadioPlayerPanel: React.FC<RadioPlayerPanelProps> = ({
  t,
  progress,
  weatherPhase,
  onSelectStation,
  onTogglePlay,
  onToggle8d,
}) => {
  const isDark = progress.darkMode;
  const activeIdx = Math.max(
    0,
    RADIO_STATIONS.findIndex((s) => s.id === progress.radioStation)
  );
  const currentStation = RADIO_STATIONS[activeIdx] || RADIO_STATIONS[0];

  const cycleStation = (dir: -1 | 1) => {
    const nextIdx = (activeIdx + dir + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    onSelectStation(RADIO_STATIONS[nextIdx].id);
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <SoraCaptainAvatar className="w-11 h-11 shrink-0" mood="chill" />
          <div>
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <Radio className="w-4 h-4 text-violet-500" />
              {t.radioTab}
            </h3>
            <p className="text-xs opacity-75 font-medium">
              Sora&apos;s Adaptive Weather Synth ·{' '}
              <span className="font-bold text-sky-500">
                {progress.heavyBlizzardMode ? t.heavyBlizzardActive : weatherPhase.toUpperCase()}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggle8d}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 border-b-4 flex items-center gap-1.5 cursor-pointer active:translate-y-0.5 active:border-b-2 ${
            progress.spatial8dEnabled
              ? 'bg-gradient-to-r from-violet-500 to-sky-500 border-violet-700 text-white shadow-sm'
              : isDark
              ? 'bg-slate-800 border-slate-700 text-slate-300'
              : 'bg-white border-[#eadfd2] text-slate-600'
          }`}
        >
          <Headphones className="w-3.5 h-3.5" />
          <span>{t.spatial8dLabel}</span>
          <span className="font-mono-nums text-[10px] px-1.5 py-0.2 rounded-md bg-black/20">
            {progress.spatial8dEnabled ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      {/* Active Broadcast Deck */}
      <div
        className={`p-3.5 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 ${
          isDark
            ? 'bg-gradient-to-r from-indigo-950/75 to-slate-800/80 border-violet-500/50'
            : 'bg-gradient-to-r from-violet-50 to-sky-50 border-violet-200'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-violet-500/20 border-2 border-violet-400/50 flex items-center justify-center text-xl shrink-0">
            {currentStation.badge}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-sm truncate">
                {currentStation.name}
              </span>
              <ThemeWorldBadge theme={progress.worldTheme} size="sm" />
            </div>
            <p className="text-[11px] opacity-75 truncate">{currentStation.tagline}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => cycleStation(-1)}
            aria-label="Previous station"
            className="p-2 rounded-xl border-2 border-slate-500/25 hover:bg-slate-500/10 cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-violet-500 border-2 border-violet-700 border-b-4 text-white hover:brightness-105 active:translate-y-0.5 active:border-b-2 flex items-center gap-1.5 cursor-pointer"
          >
            {progress.radioPlaying && progress.musicEnabled ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => cycleStation(1)}
            aria-label="Next station"
            className="p-2 rounded-xl border-2 border-slate-500/25 hover:bg-slate-500/10 cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Station Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {RADIO_STATIONS.map((station) => {
          const selected = station.id === progress.radioStation;
          return (
            <button
              key={station.id}
              type="button"
              onClick={() => onSelectStation(station.id)}
              className={`p-2.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                selected
                  ? isDark
                    ? 'bg-violet-950/50 border-violet-400 text-violet-100'
                    : 'bg-violet-50 border-violet-400 text-violet-950 shadow-sm'
                  : isDark
                  ? 'bg-slate-800/70 border-slate-700 hover:border-slate-500'
                  : 'bg-white border-[#eadfd2] hover:border-violet-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span className="flex items-center gap-1.5 truncate">
                  <span>{station.badge}</span>
                  <span className="font-display truncate">{station.name}</span>
                </span>
                {selected && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-violet-500 text-white shrink-0">
                    ON AIR
                  </span>
                )}
              </div>
              <p className="text-[11px] opacity-75 mt-1 leading-snug">{station.tagline}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Daily Shift Challenge Briefing & Temporary Aura Reward                  */
/* -------------------------------------------------------------------------- */

interface DailyChallengePanelProps {
  t: Translations;
  progress: PlayerProgress;
  onStartChallenge: (challenge: DailyChallengeDef) => void;
  onStartPuzzle?: (puzzle: DailyPuzzleDef) => void;
}

export const DailyChallengePanel: React.FC<DailyChallengePanelProps> = ({
  t,
  progress,
  onStartChallenge,
  onStartPuzzle,
}) => {
  const isDark = progress.darkMode;
  const todayKey = getLocalDateKey();
  const challenge = useMemo(() => getDailyChallengeForDate(todayKey), [todayKey]);
  const puzzle = useMemo(() => getDailyPuzzleForDate(todayKey), [todayKey]);
  const completedToday = progress.dailyChallengeDoneDate === todayKey;
  const puzzleDoneToday = progress.dailyPuzzleDoneDate === todayKey;
  const rewardCosmetic = TEMP_COSMETICS[challenge.tempCosmetic];
  const worldDef = WORLD_THEMES[challenge.recommendedTheme];
  const puzzleWorldDef = WORLD_THEMES[puzzle.recommendedTheme];

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <YukiAvatar className="w-12 h-12 shrink-0" mood={completedToday ? 'excited' : 'happy'} />
          <div>
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <Flame className="w-4 h-4 text-rose-500" />
              {t.dailyChallengeTitle}
            </h3>
            <p className="text-xs opacity-75 font-medium">
              Seed <span className="font-mono-nums font-bold">{challenge.seed}</span> ·{' '}
              {worldDef.badge} {worldDef.label}
            </p>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-xl text-xs font-bold font-mono-nums ${
            completedToday
              ? 'bg-emerald-500/20 text-emerald-500'
              : 'bg-amber-500/15 text-amber-500'
          }`}
        >
          {completedToday ? `✓ ${t.dailyChallengeDone}` : `+${challenge.rewardFlakes} ❄️`}
        </span>
      </div>

      <div
        className={`p-4 rounded-2xl border-2 space-y-3 ${
          isDark
            ? 'bg-gradient-to-br from-rose-950/35 to-slate-800/80 border-rose-500/45'
            : 'bg-gradient-to-br from-[#fff5f5] to-[#fffaf0] border-rose-300'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-display font-bold">
              <span className="text-xl">{challenge.badge}</span>
              <span>{challenge.title}</span>
            </div>
            <p className="text-xs opacity-85 mt-1 leading-relaxed font-medium">
              {challenge.ruleDesc}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-400/50 text-amber-600 dark:text-amber-300 font-mono-nums">
            ❄️ +{challenge.rewardFlakes} Snowflakes
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-violet-500/15 border border-violet-400/40 text-violet-600 dark:text-violet-300 flex items-center gap-1">
            <span>{rewardCosmetic.badge}</span>
            <span>24h {rewardCosmetic.label}</span>
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          {completedToday ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-500">
              <CheckCircle2 className="w-4 h-4" />
              <span>{t.dailyChallengeDone}</span>
            </div>
          ) : (
            <span className="text-[11px] opacity-75 font-semibold">
              Switches world to {worldDef.label} for this shift
            </span>
          )}

          <button
            type="button"
            onClick={() => onStartChallenge(challenge)}
            className="px-4 py-2 rounded-xl font-display font-bold text-xs text-white bg-gradient-to-b from-[#ff8f85] to-[#e96a60] border-2 border-[#b9453c] border-b-4 hover:brightness-105 active:translate-y-0.5 active:border-b-2 flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{t.dailyChallengePlay}</span>
          </button>
        </div>
      </div>

      {/* Daily Procedural Puzzle Seed Card */}
      <div
        className={`p-4 rounded-2xl border-2 space-y-3 ${
          isDark
            ? 'bg-gradient-to-br from-sky-950/45 to-slate-800/80 border-sky-400/50'
            : 'bg-gradient-to-br from-[#f0f9ff] to-[#fffaf0] border-sky-300'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-display font-bold">
              <span className="text-xl">{puzzle.badge}</span>
              <span>
                {t.dailyPuzzleTitle}: {puzzle.title}
              </span>
            </div>
            <p className="text-xs opacity-80 mt-0.5 font-medium">
              Seed <span className="font-mono-nums font-bold">{puzzle.seed}</span> ·{' '}
              {puzzle.patternLabel} · {puzzleWorldDef.badge} {puzzleWorldDef.label}
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-xl text-xs font-bold font-mono-nums ${
              puzzleDoneToday
                ? 'bg-emerald-500/20 text-emerald-500'
                : 'bg-sky-500/15 text-sky-500'
            }`}
          >
            {puzzleDoneToday ? `✓ ${t.dailyPuzzleDone}` : `+${puzzle.bonusFlakes} ❄️`}
          </span>
        </div>

        <p className="text-xs opacity-85 font-medium">{t.dailyPuzzleDesc}</p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-400/50 text-amber-600 dark:text-amber-300 font-mono-nums">
              ❄️ +{puzzle.bonusFlakes} Bonus
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-sky-500/15 border border-sky-400/40 text-sky-600 dark:text-sky-300 font-mono-nums">
              ✨ {puzzle.goldenFlakeCount} Starlight Flakes
            </span>
          </div>

          {onStartPuzzle && (
            <button
              type="button"
              onClick={() => onStartPuzzle(puzzle)}
              className="px-4 py-2 rounded-xl font-display font-bold text-xs text-white bg-gradient-to-b from-[#38bdf8] to-[#0284c7] border-2 border-[#0369a1] border-b-4 hover:brightness-105 active:translate-y-0.5 active:border-b-2 flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{t.dailyPuzzlePlay}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. Historical 5-Day Weather Data Visualization (Recharts)                  */
/* -------------------------------------------------------------------------- */

interface HistoricalWeatherPanelProps {
  isDark: boolean;
  seed: string;
  liveWeather: LiveWeatherForecast | null;
  blizzardIntensity: number;
  windSpeedKmh?: number;
}

export const HistoricalWeatherPanel: React.FC<HistoricalWeatherPanelProps> = ({
  isDark,
  seed,
  liveWeather,
  blizzardIntensity,
  windSpeedKmh = 14,
}) => {
  const historyRows = useMemo(() => {
    const rng = createRng(`hist_${seed}_${getLocalDateKey()}`);
    const now = Date.now();
    const out: Array<{
      day: string;
      snowfallCm: number;
      windKmh: number;
    }> = [];

    for (let i = 4; i >= 0; i--) {
      const dt = new Date(now - i * 86400000);
      const label =
        i === 0
          ? 'Today'
          : dt.toLocaleDateString(undefined, { weekday: 'short', month: 'numeric', day: 'numeric' });
      const baseSnow =
        i === 0
          ? Number(
              Math.max(
                0.8,
                (liveWeather?.snowfallCmPerHr ?? 2.4) * Math.max(0.6, blizzardIntensity)
              ).toFixed(1)
            )
          : Number((1.2 + rng() * 5.8).toFixed(1));
      const baseWind =
        i === 0
          ? Math.round(windSpeedKmh)
          : Math.round(8 + rng() * 34);
      out.push({
        day: label,
        snowfallCm: baseSnow,
        windKmh: baseWind,
      });
    }
    return out;
  }, [blizzardIntensity, liveWeather?.snowfallCmPerHr, seed, windSpeedKmh]);

  const peakSnow = useMemo(
    () => Math.max(...historyRows.map((d) => d.snowfallCm)),
    [historyRows]
  );
  const avgWind = useMemo(
    () =>
      Math.round(
        historyRows.reduce((sum, d) => sum + d.windKmh, 0) / Math.max(1, historyRows.length)
      ),
    [historyRows]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-sky-500" />
            <span>5-Day Neighborhood Climate Log</span>
          </h3>
          <p className="text-xs opacity-75 font-medium">
            Snowfall accumulation (cm/h) & wind gusts (km/h) over the past 5 days
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono-nums font-bold">
          <span className="px-2.5 py-1 rounded-xl bg-sky-500/15 text-sky-500">
            Peak: {peakSnow.toFixed(1)} cm/h
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-500">
            Avg Wind: {avgWind} km/h
          </span>
        </div>
      </div>

      <div
        className={`p-3 rounded-2xl border-2 ${
          isDark ? 'bg-slate-900/75 border-slate-700' : 'bg-white border-[#eadfd2]'
        }`}
      >
        <div className="w-full h-44">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={historyRows} margin={{ top: 8, right: 12, left: -14, bottom: 2 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isDark ? 'rgba(148,163,184,0.18)' : 'rgba(100,116,139,0.16)'}
              />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 10, fill: isDark ? '#cbd5e1' : '#475569' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 10, fill: '#38bdf8' }}
                axisLine={false}
                tickLine={false}
                unit="cm"
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 10, fill: '#fbbf24' }}
                axisLine={false}
                tickLine={false}
                unit="km/h"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#0f172a' : '#fffdf8',
                  borderColor: isDark ? '#334155' : '#e2d5c4',
                  borderRadius: '12px',
                  fontSize: '11px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="snowfallCm"
                name="Snowfall (cm/h)"
                stroke="#38bdf8"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#38bdf8' }}
                activeDot={{ r: 5 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="windKmh"
                name="Wind (km/h)"
                stroke="#f59e0b"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#f59e0b' }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

