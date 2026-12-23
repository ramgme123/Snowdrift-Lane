import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  CloudFog,
  CloudSnow,
  Compass,
  Flame,
  Home,
  RotateCcw,
  Snowflake,
  Sparkles,
  Star,
  ThermometerSnowflake,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { cozyAudio } from '../audio/cozyAudio';
import { Translations } from '../i18n/translations';
import { getLocalDateKey, PlayerProgress } from '../types/game';
import { isSpeechSupported, speakHint, stopSpeech } from '../utils/speechHelper';

interface PlowAcademyPanelProps {
  t: Translations;
  progress: PlayerProgress;
  onClaimQuizBonus: () => void;
  onClaimMathBonus?: () => void;
}

interface LessonModule {
  id: 'volume' | 'cottages' | 'momentum' | 'weather';
  title: string;
  subtitle: string;
  keyFormula: string;
  takeaway: string;
  icon: React.ReactNode;
}

const LESSONS: LessonModule[] = [
  {
    id: 'volume',
    title: '01. Blade Swath & Snow Volume',
    subtitle: 'Wider V-blades clear exponentially more cubic meters per pass.',
    keyFormula: 'Volume (m³) = Swath Width × Path Length × Drift Depth',
    takeaway:
      'Deep snowdrifts hold 3× the volume of light powder. Aim straight through deep corridors during Boost to finish Snow Volume quests 3× faster.',
    icon: <Snowflake className="w-4 h-4 text-sky-500" />,
  },
  {
    id: 'cottages',
    title: '02. Hearth Warmth & Cottage Windows',
    subtitle: 'Clearing driveways ignites warm glowing window frames step by step.',
    keyFormula: 'Driveway 100% → Warm Window Glow + 1.5s Combo Extension',
    takeaway:
      'As you clear paths around a cottage, its front-left, front-right, and side windows warm up sequentially. Finishing the driveway lights the porch and refills your combo timer.',
    icon: <Home className="w-4 h-4 text-amber-500" />,
  },
  {
    id: 'momentum',
    title: '03. Combo Chains & Heavy Drift Breaking',
    subtitle: 'Smooth figure-8 routing prevents combo drops on long lanes.',
    keyFormula: 'Boost Active OR Blade Lv.3+ → Shatters Heavy Snowdrifts',
    takeaway:
      'Sharp turns on deep snow throw frost spray and preserve momentum, while Ice Patches boost top speed at lower traction. Save Boost for dense mound clusters.',
    icon: <Flame className="w-4 h-4 text-rose-500" />,
  },
  {
    id: 'weather',
    title: '04. Alpine Weather & Wind Strategy',
    subtitle: 'Blizzards double flake rewards while Morning Fog softens glare.',
    keyFormula: 'Higher Snowfall Intensity = Faster Fever & Bonus Flakes',
    takeaway:
      'Watch the top HUD Visibility gauge and Wind Compass. Driving with tailwind gusts saves speed, and heavy snowfall modes award extra flake multipliers.',
    icon: <Wind className="w-4 h-4 text-emerald-500" />,
  },
];

const QUIZ_QUESTIONS: Array<{
  q: string;
  options: string[];
  correctIdx: number;
  hint: string;
}> = [
  {
    q: 'How do you break through a Heavy Snowdrift mound without stalling?',
    options: [
      'Reverse slowly into it',
      'Use Boost, Fever mode, or upgrade Blade to Lv.3+',
      'Wait for fog to lift',
    ],
    correctIdx: 1,
    hint: 'Heavy drifts shatter cleanly with Boost, Fever, or Blade Lv.3+.',
  },
  {
    q: 'Which snowdrift depth tier contributes 3× snow volume (m³) per cell?',
    options: ['Light Powder (Tier 1)', 'Medium Drift (Tier 2)', 'Deep Drift (Tier 3)'],
    correctIdx: 2,
    hint: 'Each snow tier adds its depth value (1, 2, or 3 m³) to Snow Volume quests.',
  },
  {
    q: 'What happens to nearby cottages when you clear their snow-covered driveway?',
    options: [
      'Windows ignite warmly, extending your Combo timer by +1.5s',
      'Your truck stops moving',
      'Wind speed drops to zero',
    ],
    correctIdx: 0,
    hint: 'Clearing cottage paths lights their animated hearth windows and rewards bonus flakes!',
  },
];

const ROUTE_PLANS: Array<{
  id: 'cottage_first' | 'edge_random' | 'heavy_early';
  label: string;
  steps: string;
  efficiencyPct: number;
  comboUptime: string;
  flakeYield: string;
  tip: string;
}> = [
  {
    id: 'cottage_first',
    label: 'Cottage Loop → Deep Lane → Boost Smash',
    steps: '1. Light nearby Cottage Driveways (+1.5s Combo) → 2. Sweep Deep Tier-3 Drifts → 3. Use Boost on Heavy Mounds',
    efficiencyPct: 98,
    comboUptime: '94% Uptime',
    flakeYield: '2.4× Yield',
    tip: 'Best Pro Route: Cottage driveways extend your combo timer so you carry high multipliers right into deep snow corridors.',
  },
  {
    id: 'edge_random',
    label: 'Outer Corners → Scattered Single Passes',
    steps: '1. Wander outer borders → 2. Clear isolated light snow → 3. Leave cottages for last',
    efficiencyPct: 54,
    comboUptime: '42% Uptime',
    flakeYield: '1.1× Yield',
    tip: 'Combo timer often expires between sparse cells, and deep drifts remain unboosted until late.',
  },
  {
    id: 'heavy_early',
    label: 'Ram Heavy Mounds First (No Boost)',
    steps: '1. Hit Heavy Mounds at Lv.1 without Boost → 2. Lose speed → 3. Rebuild momentum slowly',
    efficiencyPct: 39,
    comboUptime: '28% Uptime',
    flakeYield: '0.9× Yield',
    tip: 'Heavy mounds bounce unboosted low-level blades. Charge Boost or Fever on regular lanes first!',
  },
];

interface KidsMathChallenge {
  id: string;
  title: string;
  prompt: string;
  rows: number;
  cols: number;
  depthPerTile: number;
  unitLabel: string;
  options: number[];
  answer: number;
  hint: string;
}

const KIDS_MATH_CHALLENGES: KidsMathChallenge[] = [
  {
    id: 'lane-area',
    title: 'Tap & Count the Snow Lane',
    prompt: 'Tap every snow tile to plow the lane! How many tiles is 3 rows × 4 columns?',
    rows: 3,
    cols: 4,
    depthPerTile: 1,
    unitLabel: 'tiles',
    options: [9, 12, 14, 16],
    answer: 12,
    hint: '3 rows with 4 tiles in each row = 4 + 4 + 4 = 12 snow tiles!',
  },
  {
    id: 'drift-volume',
    title: 'Deep Snow Volume Puzzle',
    prompt: 'Each blue drift holds 2 m³ of snow. Clear 2 rows × 5 tiles — how many m³ total?',
    rows: 2,
    cols: 5,
    depthPerTile: 2,
    unitLabel: 'm³',
    options: [10, 14, 20, 24],
    answer: 20,
    hint: '2 × 5 = 10 tiles, and 10 tiles × 2 m³ each = 20 m³ of snow!',
  },
  {
    id: 'cottage-yard',
    title: 'Cottage Hearth Driveway',
    prompt: 'A cozy cottage yard has 3 rows × 3 deep drifts (3 m³ each). Total snow cleared?',
    rows: 3,
    cols: 3,
    depthPerTile: 3,
    unitLabel: 'm³',
    options: [18, 21, 27, 30],
    answer: 27,
    hint: '3 × 3 = 9 tiles, and 9 × 3 m³ = 27 m³!',
  },
];

interface WeatherCompassScenario {
  id: string;
  badge: string;
  kind: 'blizzard' | 'ice' | 'fog' | 'compass';
  prompt: string;
  options: string[];
  correctIdx: number;
  explanation: string;
  highlightDir?: 'N' | 'E' | 'S' | 'W';
}

const WEATHER_COMPASS_SCENARIOS: WeatherCompassScenario[] = [
  {
    id: 'blizzard-gear',
    badge: 'Blizzard Prep',
    kind: 'blizzard',
    prompt: 'A heavy blizzard piles deep drifts across the road! What helps your plow smash straight through?',
    options: [
      'Hold Boost or upgrade your V-Blade to Lv.3+',
      'Coast in reverse without boosting',
      'Turn off the plow headlights',
    ],
    correctIdx: 0,
    explanation: 'Extra pushing force from Boost (or a Lv.3+ V-Blade) punches right through packed snow mounds!',
  },
  {
    id: 'icy-bridge',
    badge: 'Ice Safety',
    kind: 'ice',
    prompt: 'The lane ahead glitters with slick blue ice below 0°C. How does the snowplow handle on ice?',
    options: [
      'Stops instantly like sticky glue',
      'Faster speed with less grip — steer gently!',
      'Starts flying upward',
    ],
    correctIdx: 1,
    explanation: 'Ice has low friction, so trucks glide faster and need smooth, early steering turns.',
  },
  {
    id: 'morning-fog',
    badge: 'Morning Fog',
    kind: 'fog',
    prompt: 'Soft morning fog blankets the valley, hiding distant corners. What is fog actually made of?',
    options: [
      'Tiny water droplets & mist floating near the ground',
      'Giant falling bowling balls',
      'Dry desert sand',
    ],
    correctIdx: 0,
    explanation: 'Fog is basically a cozy cloud resting right on the ground, made of millions of tiny droplets!',
  },
  {
    id: 'compass-turn',
    badge: 'Compass Sense',
    kind: 'compass',
    prompt: 'You are driving straight North (N) and make one sharp turn to your right. Which way are you heading?',
    options: ['West (W)', 'South (S)', 'East (E)'],
    correctIdx: 2,
    explanation: 'Going clockwise around a compass rose: North → East → South → West. Right from North is East!',
    highlightDir: 'E',
  },
];

export const PlowAcademyPanel: React.FC<PlowAcademyPanelProps> = ({
  t,
  progress,
  onClaimQuizBonus,
  onClaimMathBonus,
}) => {
  const isDark = progress.darkMode;
  const [selectedLesson, setSelectedLesson] = useState<LessonModule['id']>('volume');
  const [simBladeLevel, setSimBladeLevel] = useState<number>(progress.bladeLevel);
  const [simDepthTier, setSimDepthTier] = useState<1 | 2 | 3>(2);
  const [selectedRouteId, setSelectedRouteId] = useState<'cottage_first' | 'edge_random' | 'heavy_early'>('cottage_first');
  const [answers, setAnswers] = useState<Record<number, number>>({});

  // Kids Snow-Lane Math Mini-Game state
  const [mathRoundIdx, setMathRoundIdx] = useState<number>(0);
  const [plowedTiles, setPlowedTiles] = useState<Record<number, boolean>>({});
  const [pickedMathOption, setPickedMathOption] = useState<number | null>(null);
  const [solvedRounds, setSolvedRounds] = useState<Record<string, boolean>>({});
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const speechReady = isSpeechSupported();

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const toggleReadAloud = (id: string, text: string) => {
    if (speakingId === id) {
      stopSpeech();
      setSpeakingId(null);
      return;
    }
    cozyAudio.unlock();
    const ok = speakHint(text, progress.language, () => setSpeakingId(null));
    if (ok) setSpeakingId(id);
  };

  const renderVoiceBtn = (id: string, text: string, label = 'Read') => {
    if (!speechReady) return null;
    const active = speakingId === id;
    return (
      <button
        type="button"
        onClick={() => toggleReadAloud(id, text)}
        aria-label={active ? 'Stop reading' : 'Read hint aloud'}
        className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
          active
            ? 'bg-sky-600 border-sky-400 text-white'
            : isDark
            ? 'bg-slate-800 border-slate-600 text-sky-300 hover:border-sky-400'
            : 'bg-white border-sky-200 text-sky-700 hover:border-sky-400'
        }`}
      >
        {active ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        <span>{active ? 'Stop' : label}</span>
      </button>
    );
  };

  // Kids Winter Weather & Compass Match Mini-Game state
  const [weatherIdx, setWeatherIdx] = useState<number>(0);
  const [weatherPicks, setWeatherPicks] = useState<Record<string, number>>({});
  const [weatherSolved, setWeatherSolved] = useState<Record<string, boolean>>({});

  const activeWeatherScenario =
    WEATHER_COMPASS_SCENARIOS[weatherIdx] ?? WEATHER_COMPASS_SCENARIOS[0];
  const weatherPicked = weatherPicks[activeWeatherScenario.id];
  const isWeatherCorrect = weatherPicked === activeWeatherScenario.correctIdx;
  const weatherSolvedCount = Object.values(weatherSolved).filter(Boolean).length;

  const activeMath = KIDS_MATH_CHALLENGES[mathRoundIdx] ?? KIDS_MATH_CHALLENGES[0];
  const totalMathTiles = activeMath.rows * activeMath.cols;
  const plowedCount = Object.values(plowedTiles).filter(Boolean).length;
  const totalVolumeCleared = plowedCount * activeMath.depthPerTile;
  const allMathTilesCleared = plowedCount >= totalMathTiles;
  const isCurrentRoundSolved = pickedMathOption === activeMath.answer;
  const solvedCount = Object.values(solvedRounds).filter(Boolean).length;
  const todayKey = getLocalDateKey();
  const mathBonusClaimedToday = progress.academyMathSolvedDate === todayKey;

  const handleToggleTile = (idx: number) => {
    cozyAudio.unlock();
    setPlowedTiles((prev) => {
      const nextVal = !prev[idx];
      if (nextVal) {
        const nextCount = Object.values(prev).filter(Boolean).length + 1;
        cozyAudio.playSnowClearChime(Math.min(8, nextCount));
      } else {
        cozyAudio.playUiClick();
      }
      return { ...prev, [idx]: nextVal };
    });
  };

  const handleSelectMathRound = (idx: number) => {
    cozyAudio.unlock();
    cozyAudio.playUiClick();
    setMathRoundIdx(idx);
    setPlowedTiles({});
    setPickedMathOption(null);
  };

  const handlePickMathAnswer = (val: number) => {
    cozyAudio.unlock();
    setPickedMathOption(val);
    if (val === activeMath.answer) {
      cozyAudio.playGoldChime();
      setSolvedRounds((prev) => ({ ...prev, [activeMath.id]: true }));
    } else {
      cozyAudio.playUiClick();
    }
  };

  const activeRoute = useMemo(
    () => ROUTE_PLANS.find((r) => r.id === selectedRouteId) ?? ROUTE_PLANS[0],
    [selectedRouteId]
  );

  const activeLesson = useMemo(
    () => LESSONS.find((l) => l.id === selectedLesson) ?? LESSONS[0],
    [selectedLesson]
  );

  const swathWidthM = Number((1.6 + (simBladeLevel - 1) * 0.2).toFixed(2));
  const volumePerPass = Math.round(swathWidthM * 10 * simDepthTier * 0.85);
  const scoreEstPerPass = Math.round(volumePerPass * (1 + progress.comboLevel * 0.15) * 4);

  const allAnsweredCorrectly = QUIZ_QUESTIONS.every(
    (item, idx) => answers[idx] === item.correctIdx
  );

  const cardSurface = isDark
    ? 'bg-slate-800/75 border-slate-700 text-slate-100'
    : 'bg-white border-[#eadfd2] text-slate-900';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 text-sky-500" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold leading-tight">{t.academyTitle}</h3>
            <p className="text-xs opacity-75">{t.academySubtitle}</p>
          </div>
        </div>
        <span
          className={`text-xs font-bold font-mono-nums ${
            progress.academyQuizDone ? 'text-emerald-500' : 'text-amber-500'
          }`}
        >
          {progress.academyQuizDone ? '✓ Academy Graduate' : '+100 ❄️ Quiz Bonus'}
        </span>
      </div>

      {/* Kids Interactive Snow-Lane Math & Counting Mini-Game */}
      <div
        className={`p-3.5 rounded-2xl border-2 space-y-3 ${
          isDark
            ? 'bg-gradient-to-br from-sky-950/75 to-indigo-950/65 border-sky-500/45 text-slate-100'
            : 'bg-gradient-to-br from-[#f0f9ff] to-[#fff8ed] border-sky-300 text-slate-900'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4 text-amber-500" />
            </div>
            <div>
              <h4 className="font-display text-sm font-bold leading-tight">
                Snow-Lane Math Challenge · {solvedCount}/{KIDS_MATH_CHALLENGES.length} Stars
              </h4>
              <p className="text-[11px] opacity-80">
                Tap snow tiles to plow them, then solve the puzzle to earn Snowflakes!
              </p>
            </div>
          </div>

          {onClaimMathBonus && (
            mathBonusClaimedToday ? (
              <span className="text-xs font-bold text-emerald-500 flex items-center gap-1 whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>+60 ❄️ Claimed Today</span>
              </span>
            ) : (
              <button
                type="button"
                disabled={solvedCount === 0}
                onClick={() => {
                  cozyAudio.unlock();
                  onClaimMathBonus();
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 border-b-4 flex items-center gap-1.5 transition-all whitespace-nowrap ${
                  solvedCount > 0
                    ? 'bg-amber-400 border-amber-700 text-amber-950 hover:brightness-105 active:translate-y-0.5 cursor-pointer'
                    : 'bg-slate-500/15 border-slate-400/30 opacity-55 cursor-not-allowed'
                }`}
              >
                <Star className="w-3.5 h-3.5 fill-current" />
                <span>Claim +60 ❄️</span>
              </button>
            )
          )}
        </div>

        {/* Round Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {KIDS_MATH_CHALLENGES.map((ch, idx) => {
              const active = idx === mathRoundIdx;
              const solved = Boolean(solvedRounds[ch.id]);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSelectMathRound(idx)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                    active
                      ? 'bg-sky-600 border-sky-400 text-white'
                      : solved
                      ? isDark
                        ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-200'
                      : 'bg-white border-[#e4d5c3] text-slate-700'
                  }`}
                >
                  {solved && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
                  <span>Puzzle {idx + 1}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              cozyAudio.playUiClick();
              setPlowedTiles({});
              setPickedMathOption(null);
            }}
            className={`px-2 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1 cursor-pointer ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                : 'bg-white border-slate-200 text-slate-700 hover:border-sky-400'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Tiles</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          {/* Interactive Clickable Snow Grid */}
          <div
            className={`p-2.5 rounded-xl border ${
              isDark ? 'bg-slate-900/80 border-slate-700' : 'bg-white border-sky-200'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold mb-2">
              <span className="font-mono-nums">
                {activeMath.rows} rows × {activeMath.cols} cols
              </span>
              <span className="font-mono-nums text-sky-500">
                Cleared: {plowedCount}/{totalMathTiles} ({totalVolumeCleared} {activeMath.unitLabel})
              </span>
            </div>

            <div
              className="grid gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${activeMath.cols}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: totalMathTiles }).map((_, idx) => {
                const cleared = Boolean(plowedTiles[idx]);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleToggleTile(idx)}
                    aria-label={`Snow tile ${idx + 1}`}
                    className={`h-9 rounded-lg border font-mono-nums text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center ${
                      cleared
                        ? 'bg-gradient-to-b from-amber-300 to-amber-400 border-amber-600 text-amber-950 scale-[0.97] shadow-inner'
                        : isDark
                        ? 'bg-sky-900/55 border-sky-400/40 text-sky-200 hover:border-sky-300'
                        : 'bg-sky-100 border-sky-300 text-sky-900 hover:bg-sky-200'
                    }`}
                  >
                    {cleared ? '🚜' : activeMath.depthPerTile > 1 ? `${activeMath.depthPerTile}m³` : '❄️'}
                  </button>
                );
              })}
            </div>

            {allMathTilesCleared && (
              <div className="mt-1.5 text-[11px] font-bold text-emerald-500 text-center">
                ✓ Lane fully plowed! ({totalVolumeCleared} {activeMath.unitLabel})
              </div>
            )}
          </div>

          {/* Question & Answer Buttons */}
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-bold leading-snug">{activeMath.prompt}</div>
              {renderVoiceBtn(`math-${activeMath.id}`, `${activeMath.prompt} Hint: ${activeMath.hint}`, 'Read')}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {activeMath.options.map((opt) => {
                const selected = pickedMathOption === opt;
                const correct = opt === activeMath.answer;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handlePickMathAnswer(opt)}
                    className={`py-2 px-3 rounded-xl border text-xs font-mono-nums font-bold transition-all cursor-pointer ${
                      selected
                        ? correct
                          ? 'bg-emerald-500 border-emerald-700 text-white shadow-sm'
                          : 'bg-rose-500 border-rose-700 text-white'
                        : isDark
                        ? 'bg-slate-800 border-slate-600 text-slate-100 hover:border-sky-400'
                        : 'bg-white border-slate-300 text-slate-800 hover:border-sky-500'
                    }`}
                  >
                    {opt} {activeMath.unitLabel}
                  </button>
                );
              })}
            </div>

            {pickedMathOption !== null && (
              <div
                className={`p-2 rounded-xl text-[11px] font-semibold ${
                  isCurrentRoundSolved
                    ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/40'
                    : 'bg-rose-500/15 text-rose-500 border border-rose-500/40'
                }`}
              >
                {isCurrentRoundSolved
                  ? `★ Awesome! ${activeMath.hint}`
                  : 'Not quite — tap the snow tiles to count them again!'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Kids Interactive Winter Weather & Compass Match Mini-Game */}
      <div
        className={`p-3.5 rounded-2xl border-2 space-y-3 ${
          isDark
            ? 'bg-gradient-to-br from-emerald-950/60 to-teal-950/55 border-emerald-500/45 text-slate-100'
            : 'bg-gradient-to-br from-[#ecfdf5] to-[#f0f9ff] border-emerald-300 text-slate-900'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4 text-emerald-500" />
            </div>
            <div>
              <h4 className="font-display text-sm font-bold leading-tight">
                Winter Weather &amp; Compass Match · {weatherSolvedCount}/{WEATHER_COMPASS_SCENARIOS.length} Stars
              </h4>
              <p className="text-[11px] opacity-80">
                Match each alpine weather clue and compass direction to become a Junior Snow Ranger!
              </p>
            </div>
          </div>
          {weatherSolvedCount === WEATHER_COMPASS_SCENARIOS.length && (
            <span className="text-xs font-bold text-emerald-500 flex items-center gap-1 whitespace-nowrap">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>Junior Snow Ranger!</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {WEATHER_COMPASS_SCENARIOS.map((sc, idx) => {
            const active = idx === weatherIdx;
            const solved = Boolean(weatherSolved[sc.id]);
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  cozyAudio.unlock();
                  cozyAudio.playUiClick();
                  setWeatherIdx(idx);
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : solved
                    ? isDark
                      ? 'bg-emerald-950/65 border-emerald-500/60 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-200'
                    : 'bg-white border-emerald-200 text-slate-700'
                }`}
              >
                {solved && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
                <span>{sc.badge}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[136px_1fr] gap-3 items-center">
          {/* Illustrated Clue Card / Compass Rose */}
          <div
            className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 min-h-[108px] ${
              isDark ? 'bg-slate-900/80 border-slate-700' : 'bg-white border-emerald-200'
            }`}
          >
            {activeWeatherScenario.kind === 'compass' ? (
              <svg viewBox="0 0 88 88" className="w-20 h-20" role="img" aria-label="Compass Rose">
                <circle
                  cx="44"
                  cy="44"
                  r="34"
                  fill={isDark ? '#0f172a' : '#f0f9ff'}
                  stroke={isDark ? '#38bdf8' : '#0284c7'}
                  strokeWidth="2.5"
                />
                <polygon points="44,14 49,40 44,44 39,40" fill="#ef4444" />
                <polygon points="44,74 49,48 44,44 39,48" fill={isDark ? '#64748b' : '#94a3b8'} />
                <polygon
                  points="74,44 48,39 44,44 48,49"
                  fill={isWeatherCorrect ? '#10b981' : '#f59e0b'}
                />
                <polygon points="14,44 40,39 44,44 40,49" fill={isDark ? '#475569' : '#cbd5e1'} />
                <circle cx="44" cy="44" r="3.5" fill={isDark ? '#f8fafc' : '#0f172a'} />
                <text x="44" y="10" textAnchor="middle" fontSize="9" fontWeight="800" fill="#ef4444">N</text>
                <text x="44" y="85" textAnchor="middle" fontSize="9" fontWeight="700" fill={isDark ? '#cbd5e1' : '#334155'}>S</text>
                <text x="82" y="47" textAnchor="middle" fontSize="9" fontWeight="800" fill={isWeatherCorrect ? '#10b981' : '#d97706'}>{isWeatherCorrect ? 'E' : '?'}</text>
                <text x="6" y="47" textAnchor="middle" fontSize="9" fontWeight="700" fill={isDark ? '#cbd5e1' : '#334155'}>W</text>
              </svg>
            ) : activeWeatherScenario.kind === 'blizzard' ? (
              <CloudSnow className="w-11 h-11 text-sky-500" />
            ) : activeWeatherScenario.kind === 'ice' ? (
              <ThermometerSnowflake className="w-11 h-11 text-cyan-500" />
            ) : (
              <CloudFog className="w-11 h-11 text-indigo-400" />
            )}
            <span className="text-[11px] font-bold tracking-wide text-emerald-500">
              {activeWeatherScenario.badge}
            </span>
          </div>

          {/* Prompt & Choices */}
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-bold leading-snug">{activeWeatherScenario.prompt}</div>
              {renderVoiceBtn(
                `weather-${activeWeatherScenario.id}`,
                `${activeWeatherScenario.prompt} Tip: ${activeWeatherScenario.explanation}`,
                'Read'
              )}
            </div>
            <div className="space-y-1.5">
              {activeWeatherScenario.options.map((opt, oIdx) => {
                const selected = weatherPicked === oIdx;
                const correct = oIdx === activeWeatherScenario.correctIdx;
                return (
                  <button
                    key={oIdx}
                    type="button"
                    onClick={() => {
                      cozyAudio.unlock();
                      setWeatherPicks((prev) => ({
                        ...prev,
                        [activeWeatherScenario.id]: oIdx,
                      }));
                      if (correct) {
                        cozyAudio.playGoldChime();
                        setWeatherSolved((prev) => ({
                          ...prev,
                          [activeWeatherScenario.id]: true,
                        }));
                      } else {
                        cozyAudio.playUiClick();
                      }
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      selected
                        ? correct
                          ? 'bg-emerald-500 border-emerald-700 text-white shadow-sm'
                          : 'bg-rose-500 border-rose-700 text-white'
                        : isDark
                        ? 'bg-slate-800 border-slate-600 text-slate-100 hover:border-emerald-400'
                        : 'bg-white border-slate-300 text-slate-800 hover:border-emerald-500'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {weatherPicked !== undefined && (
              <div
                className={`p-2 rounded-xl text-[11px] font-semibold ${
                  isWeatherCorrect
                    ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/40'
                    : 'bg-rose-500/15 text-rose-500 border border-rose-500/40'
                }`}
              >
                {isWeatherCorrect
                  ? `★ Great catch! ${activeWeatherScenario.explanation}`
                  : 'Good try — peek at the winter clue and pick another answer!'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lesson Selector Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {LESSONS.map((lesson) => {
          const active = lesson.id === selectedLesson;
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => setSelectedLesson(lesson.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                active
                  ? 'bg-sky-600 border-sky-400 text-white shadow-sm'
                  : isDark
                  ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-slate-500'
                  : 'bg-[#fff7ec] border-[#e6d6c3] text-slate-800 hover:border-amber-400'
              }`}
            >
              {lesson.icon}
              <span>{lesson.title.replace(/^\d+\.\s*/, '')}</span>
            </button>
          );
        })}
      </div>

      {/* Active Lesson Card + Interactive Simulator */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className={`p-3.5 rounded-2xl border space-y-2.5 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {activeLesson.icon}
              <h4 className="font-display text-sm font-bold truncate">{activeLesson.title}</h4>
            </div>
            {renderVoiceBtn(
              `lesson-${activeLesson.id}`,
              `${activeLesson.title}. ${activeLesson.subtitle} ${activeLesson.takeaway}`,
              'Listen'
            )}
          </div>
          <p className="text-xs opacity-80 leading-relaxed">{activeLesson.subtitle}</p>
          <div
            className={`p-2.5 rounded-xl text-[11px] font-mono-nums font-bold ${
              isDark ? 'bg-slate-900/90 text-sky-300' : 'bg-sky-50 text-sky-900'
            }`}
          >
            {activeLesson.keyFormula}
          </div>
          <p className="text-xs leading-relaxed opacity-90">{activeLesson.takeaway}</p>
        </div>

        {/* Interactive Swath & Snow Volume Lab */}
        <div className={`p-3.5 rounded-2xl border space-y-3 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-sky-500" />
              <span>Interactive Swath & Volume Lab</span>
            </span>
            <span className="font-mono-nums text-sky-500">Blade Lv.{simBladeLevel}</span>
          </div>

          {/* Inline SVG Diagram of V-Blade Swath Width */}
          <div
            className={`p-2 rounded-xl border ${
              isDark ? 'bg-slate-900/85 border-slate-700' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <svg viewBox="0 0 260 66" className="w-full h-14" role="img" aria-label="V-Blade Swath Diagram">
              <rect x="8" y="10" width="244" height="46" rx="8" fill={isDark ? '#1e293b' : '#e0f2fe'} />
              <rect
                x={130 - swathWidthM * 28}
                y="14"
                width={swathWidthM * 56}
                height="38"
                rx="6"
                fill={isDark ? '#334155' : '#ffffff'}
                stroke="#38bdf8"
                strokeWidth="2"
              />
              <polygon
                points={`${130 - swathWidthM * 26},24 130,16 ${130 + swathWidthM * 26},24 130,30`}
                fill="#f59e0b"
              />
              <rect x="116" y="30" width="28" height="18" rx="4" fill="#f48b82" />
              <text
                x="130"
                y="51"
                textAnchor="middle"
                fontSize="9"
                fontWeight="700"
                fill={isDark ? '#bae6fd' : '#0369a1'}
              >
                {swathWidthM.toFixed(2)}m Swath · ~{volumePerPass} m³ / 10m Pass
              </text>
            </svg>
          </div>

          <div className="space-y-2 text-xs">
            <label className="flex items-center justify-between gap-3">
              <span className="font-semibold opacity-80">Test Blade Level:</span>
              <input
                type="range"
                min={1}
                max={10}
                value={simBladeLevel}
                onChange={(e) => setSimBladeLevel(Number(e.target.value))}
                className="w-36 accent-sky-500 cursor-pointer"
              />
            </label>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold opacity-80">Snow Tier:</span>
              <div className="flex items-center gap-1">
                {([1, 2, 3] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setSimDepthTier(tier)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono-nums cursor-pointer ${
                      simDepthTier === tier
                        ? 'bg-sky-600 text-white'
                        : isDark
                        ? 'bg-slate-700 text-slate-200'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Tier {tier} ({tier}×)
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-slate-500/15 text-[11px] font-mono-nums">
              <span>Cleared / 10m: <strong>{volumePerPass} m³</strong></span>
              <span className="text-amber-500 font-bold">Est. +{scoreEstPerPass} PTS</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Pro Route Efficiency Drill */}
      <div className={`p-3.5 rounded-2xl border space-y-2.5 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-500" />
            <span>Route Strategy Drill · Compare Combo &amp; Yield</span>
          </span>
          <span className="font-mono-nums px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-500">
            Efficiency {activeRoute.efficiencyPct}% · {activeRoute.flakeYield}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ROUTE_PLANS.map((plan) => {
            const active = plan.id === selectedRouteId;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setSelectedRouteId(plan.id)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : isDark
                    ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                    : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-emerald-400'
                }`}
              >
                {plan.label}
              </button>
            );
          })}
        </div>
        <div className="space-y-1.5 text-[11px]">
          <div className="h-2 rounded-full bg-slate-500/20 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                activeRoute.efficiencyPct >= 80
                  ? 'bg-gradient-to-r from-emerald-400 to-sky-400'
                  : activeRoute.efficiencyPct >= 50
                  ? 'bg-amber-400'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${activeRoute.efficiencyPct}%` }}
            />
          </div>
          <div className="font-mono-nums opacity-85">{activeRoute.steps}</div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold opacity-90">
            <span>{activeRoute.tip}</span>
            <span className="font-mono-nums text-sky-500 shrink-0">{activeRoute.comboUptime}</span>
          </div>
        </div>
      </div>

      {/* Interactive Mastery Quiz */}
      <div className={`p-3.5 rounded-2xl border space-y-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Award className="w-4 h-4 text-amber-500" />
            <span>Quick Driver Quiz · Earn +100 ❄️</span>
            {renderVoiceBtn(
              'driver-quiz',
              QUIZ_QUESTIONS.map((q, i) => `Question ${i + 1}: ${q.q}`).join(' '),
              'Read Quiz'
            )}
          </div>
          {progress.academyQuizDone ? (
            <span className="text-xs font-bold text-emerald-500 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Bonus Claimed
            </span>
          ) : (
            <button
              type="button"
              disabled={!allAnsweredCorrectly}
              onClick={onClaimQuizBonus}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 border-b-4 flex items-center gap-1.5 transition-all ${
                allAnsweredCorrectly
                  ? 'bg-amber-400 border-amber-700 text-amber-950 hover:brightness-105 active:translate-y-0.5 cursor-pointer'
                  : 'bg-slate-500/15 border-slate-400/25 opacity-55 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Claim +100 ❄️</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {QUIZ_QUESTIONS.map((item, qIdx) => {
            const picked = answers[qIdx];
            const isCorrect = picked === item.correctIdx;
            return (
              <div
                key={qIdx}
                className={`p-2.5 rounded-xl border text-xs space-y-2 ${
                  isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-[#fffaf2] border-[#eadfd2]'
                }`}
              >
                <div className="font-bold leading-snug">{qIdx + 1}. {item.q}</div>
                <div className="space-y-1">
                  {item.options.map((opt, oIdx) => {
                    const selected = picked === oIdx;
                    const optCorrect = oIdx === item.correctIdx;
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                          selected
                            ? optCorrect
                              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-500 font-bold'
                              : 'bg-rose-500/20 border-rose-500 text-rose-500 font-bold'
                            : isDark
                            ? 'bg-slate-800 border-slate-700 hover:border-slate-500'
                            : 'bg-white border-slate-200 hover:border-sky-400'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {picked !== undefined && (
                  <div className={`text-[10px] font-semibold ${isCorrect ? 'text-emerald-500' : 'text-rose-400'}`}>
                    {isCorrect ? `✓ ${item.hint}` : 'Try another answer!'}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
