export type TruckColor =
  | 'coral'
  | 'mint'
  | 'lavender'
  | 'butter'
  | 'cocoa'
  | 'peppermint'
  | 'holly'
  | 'starlight';

export type TruckChassisId = 'classic' | 'monster' | 'cyber' | 'retro' | 'turbine';

export interface TruckChassisDef {
  id: TruckChassisId;
  name: string;
  badge: string;
  perkShort: string;
  cost: number;
  bladeMult: number;
  speedMult: number;
  magnetAdd: number;
  boostChargeMult: number;
  bossSmashMult: number;
  accentCss: string;
}

export const TRUCK_CHASSIS_CATALOG: TruckChassisDef[] = [
  {
    id: 'classic',
    name: 'Alpine Classic',
    badge: '🚜',
    perkShort: 'Balanced V-Blade',
    cost: 0,
    bladeMult: 1.0,
    speedMult: 1.0,
    magnetAdd: 0,
    boostChargeMult: 1.0,
    bossSmashMult: 1.0,
    accentCss: '#38BDF8',
  },
  {
    id: 'monster',
    name: 'Yeti Monster',
    badge: '🦍',
    perkShort: '+18% Blade · Boss Smash',
    cost: 420,
    bladeMult: 1.18,
    speedMult: 0.98,
    magnetAdd: 0.15,
    boostChargeMult: 1.0,
    bossSmashMult: 2.0,
    accentCss: '#F59E0B',
  },
  {
    id: 'cyber',
    name: 'Glacier Cyber',
    badge: '⚡',
    perkShort: '+15% Speed · Sharp Drift',
    cost: 680,
    bladeMult: 1.06,
    speedMult: 1.15,
    magnetAdd: 0.2,
    boostChargeMult: 1.1,
    bossSmashMult: 1.25,
    accentCss: '#22D3EE',
  },
  {
    id: 'retro',
    name: 'Fireside Camper',
    badge: '🏕️',
    perkShort: '+Magnet · Bonus Flakes',
    cost: 920,
    bladeMult: 1.08,
    speedMult: 1.05,
    magnetAdd: 1.1,
    boostChargeMult: 1.05,
    bossSmashMult: 1.15,
    accentCss: '#FB7185',
  },
  {
    id: 'turbine',
    name: 'Aurora Jet-Plow',
    badge: '🚀',
    perkShort: '+25% Boost · All-Rounder',
    cost: 1350,
    bladeMult: 1.14,
    speedMult: 1.12,
    magnetAdd: 0.5,
    boostChargeMult: 1.25,
    bossSmashMult: 1.5,
    accentCss: '#A78BFA',
  },
];

export interface RadarData {
  truckX: number;
  truckZ: number;
  truckYaw: number;
  halfExtent: number;
  cabins: Array<{ x: number; z: number; lit: boolean }>;
  crates: Array<{ x: number; z: number; kind: 'turbo' | 'magnet' | 'wide' | 'frozen' }>;
  bosses: Array<{ x: number; z: number; hpPct: number }>;
  coins: Array<{ x: number; z: number }>;
  nearestArrowAngleDeg: number | null;
  nearestArrowKind: 'boss' | 'cabin' | 'crate' | 'snow' | null;
}

export type LanguageCode = 'en' | 'es' | 'fr' | 'ja' | 'hi';
export type BiomeType = 'dawn' | 'twilight' | 'frost';
export type WeatherMode = 'auto' | 'morning' | 'flurry' | 'sunset' | 'aurora' | 'morning_fog';
export type WeatherPhase = 'morning' | 'flurry' | 'sunset' | 'aurora' | 'morning_fog';
export type GameScreen = 'title' | 'playing' | 'paused' | 'victory';
export type DockTab =
  | 'none'
  | 'garage'
  | 'upgrades'
  | 'buddies'
  | 'challenge'
  | 'radio'
  | 'festival'
  | 'wheel'
  | 'stats'
  | 'weather'
  | 'weather_history'
  | 'minimap'
  | 'missions'
  | 'academy'
  | 'daily_leaderboard'
  | 'leaderboard'
  | 'cloud'
  | 'history'
  | 'settings';
export type CosmeticVariant = 'none' | 'frost_chrome' | 'rose_quartz' | 'aurora_gold';
export type DynamicClimateEvent = 'none' | 'blizzard' | 'sunshine' | 'ice_storm';

export interface RunProgressSample {
  t: number;
  pct: number;
  flakes: number;
}

export type WorldTheme = 'winter' | 'jungle' | 'desert' | 'ocean' | 'sakura' | 'morning_fog';
export type RadioStationId =
  | 'winter_chill'
  | 'hearth_lofi'
  | 'frost_synth'
  | 'sakura_beats'
  | 'aurora_8d';
export type DailyChallengeId = 'no_boost' | 'powder_only' | 'speed_90s' | 'full_cottages';
export type TempCosmeticId = 'halo_aura' | 'sakura_crown' | 'neon_underglow' | 'rainbow_plow';

export type SnowmanStyle = 'classic' | 'cocoa_chef' | 'aurora_wizard' | 'royal_frost';
export type PetKind = 'none' | 'penguin' | 'husky' | 'fox' | 'polar_cub';
export type AccessoryColor = 'coral' | 'mint' | 'lavender' | 'butter' | 'gold';
export type LayoutVariant =
  | 'standard'
  | 'spiral'
  | 'starlight'
  | 'double_harbor'
  | 'puzzle_labyrinth'
  | 'puzzle_snowflake'
  | 'puzzle_switchback';
export type AmbientProfile = 'balanced' | 'wind_chimes' | 'distant_village' | 'train_whistle';
export type HapticIntensity = 'light' | 'medium' | 'heavy';
export type SnowTrailId =
  | 'classic_white'
  | 'golden_sparkles'
  | 'colorful_ribbons'
  | 'geometric_patterns'
  | 'neon_cyan';

export interface SnowTrailDef {
  id: SnowTrailId;
  label: string;
  desc: string;
  cost: number;
  badge: string;
  style: 'classic' | 'sparkle' | 'ribbon' | 'geometric';
  colors: [number, number, number];
  previewCss: string;
}

export const SNOW_TRAIL_CATALOG: SnowTrailDef[] = [
  {
    id: 'classic_white',
    label: 'Crisp Powder Mist',
    desc: 'Classic soft alpine snow puff behind the blade',
    cost: 0,
    badge: '❄️',
    style: 'classic',
    colors: [0xffffff, 0xe0f2fe, 0xbae6fd],
    previewCss: 'linear-gradient(135deg, #ffffff, #bae6fd)',
  },
  {
    id: 'golden_sparkles',
    label: 'Glittering Sparkles',
    desc: 'Shimmering starlight & gold dust crystals',
    cost: 120,
    badge: '✨',
    style: 'sparkle',
    colors: [0xfde047, 0xfbbf24, 0xfffbeb],
    previewCss: 'linear-gradient(135deg, #fde047, #f59e0b)',
  },
  {
    id: 'colorful_ribbons',
    label: 'Colorful Ribbons',
    desc: 'Festive pastel coral, mint & lavender ribbons',
    cost: 180,
    badge: '🎀',
    style: 'ribbon',
    colors: [0xfb7185, 0x34d399, 0xa78bfa],
    previewCss: 'linear-gradient(135deg, #fb7185, #34d399, #a78bfa)',
  },
  {
    id: 'geometric_patterns',
    label: 'Geometric Prisms',
    desc: 'Crisp diamond & prism crystal shards',
    cost: 240,
    badge: '🔷',
    style: 'geometric',
    colors: [0x38bdf8, 0xf472b6, 0xfacc15],
    previewCss: 'linear-gradient(135deg, #38bdf8, #f472b6)',
  },
  {
    id: 'neon_cyan',
    label: 'Aurora Neon Wake',
    desc: 'Glowing glacial cyan & emerald aurora wake',
    cost: 300,
    badge: '🌌',
    style: 'sparkle',
    colors: [0x22d3ee, 0x34d399, 0x818cf8],
    previewCss: 'linear-gradient(135deg, #22d3ee, #34d399)',
  },
];

export interface ActiveWeatherState {
  phase: WeatherPhase;
  snowfallIntensity: number; // 0.5..2.5
  windX: number;
  windZ: number;
  gustStrength: number; // 0..1
}

export interface LiveWeatherForecast {
  region: string;
  condition: string;
  temperatureC: number;
  windKmh: number;
  snowfallCmPerHr: number;
  intensityMult: number;
  windMult: number;
  summary: string;
  sources: Array<{ title: string; uri: string }>;
  fetchedAtMs: number;
  isLive: boolean;
  weatherWarning?: string | null;
}

export interface MountainResortDef {
  id: string;
  name: string;
  country: string;
  elevationM: number;
  lat: number;
  lon: number;
  badge: string;
}

export interface ResortForecastDay {
  date: string;
  dayLabel: string;
  tempMaxC: number;
  tempMinC: number;
  snowfallCm: number;
  windMaxKmh: number;
  weatherCode: number;
  conditionLabel: string;
}

export interface Resort7DayForecast {
  resortId: string;
  resortName: string;
  country: string;
  elevationM: number;
  isLive: boolean;
  fetchedAtMs: number;
  days: ResortForecastDay[];
}

export const MOUNTAIN_RESORTS: MountainResortDef[] = [
  {
    id: 'zermatt',
    name: 'Zermatt',
    country: 'Switzerland',
    elevationM: 1620,
    lat: 46.0207,
    lon: 7.7491,
    badge: '🏔️',
  },
  {
    id: 'niseko',
    name: 'Niseko United',
    country: 'Japan',
    elevationM: 1308,
    lat: 42.8634,
    lon: 140.6991,
    badge: '🗻',
  },
  {
    id: 'aspen',
    name: 'Aspen Snowmass',
    country: 'USA',
    elevationM: 2438,
    lat: 39.1911,
    lon: -106.8175,
    badge: '⛷️',
  },
  {
    id: 'chamonix',
    name: 'Chamonix-Mont-Blanc',
    country: 'France',
    elevationM: 1035,
    lat: 45.9237,
    lon: 6.8694,
    badge: '❄️',
  },
  {
    id: 'banff',
    name: 'Banff Sunshine',
    country: 'Canada',
    elevationM: 1660,
    lat: 51.1784,
    lon: -115.5708,
    badge: '🌲',
  },
  {
    id: 'gulmarg',
    name: 'Gulmarg Gondola',
    country: 'India',
    elevationM: 2650,
    lat: 34.0484,
    lon: 74.3805,
    badge: '🏔️',
  },
];

export interface DailyWeatherForecast {
  seed: string;
  dateKey: string;
  weatherMode: WeatherPhase;
  condition: string;
  snowfallLabel: string;
  windKmh: number;
  tempC: number;
  modifierLabel: string;
  bonusFlakes: number;
}

export interface WheelPrize {
  id: string;
  labelKey: string;
  type: 'flakes' | 'variant';
  flakes: number;
  variant?: Exclude<CosmeticVariant, 'none'>;
  color: string;
  badge: string;
}

export type QuestCategory = 'snow' | 'cottage' | 'combo' | 'gift';

export interface DailyMission {
  id: string;
  titleKey: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
  category?: QuestCategory;
  unitLabel?: string;
}

export const DAILY_QUEST_MASTER_REWARD = 250;

export function getDailyQuestBoard(dateKey = getLocalDateKey()): DailyMission[] {
  let h = 2166136261 >>> 0;
  const tag = `QUEST_${dateKey}`;
  for (let i = 0; i < tag.length; i++) {
    h ^= tag.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const tier1Snow = 140 + ((h % 3) * 20); // 140..180 m³
  const tier2Snow = 380 + (((h >> 2) % 3) * 40); // 380..460 m³
  const cottageRunTarget = 4;
  const cottageWarmTarget = 7 + ((h >> 4) % 3); // 7..9 cottages
  return [
    {
      id: 'm_snow',
      titleKey: 'missionSnowTitle',
      target: tier1Snow,
      progress: 0,
      reward: 100,
      claimed: false,
      category: 'snow',
      unitLabel: 'm³',
    },
    {
      id: 'm_snow_deep',
      titleKey: 'questSnowVolumeDeepTitle',
      target: tier2Snow,
      progress: 0,
      reward: 185,
      claimed: false,
      category: 'snow',
      unitLabel: 'm³',
    },
    {
      id: 'm_cottage',
      titleKey: 'missionCottageTitle',
      target: cottageRunTarget,
      progress: 0,
      reward: 145,
      claimed: false,
      category: 'cottage',
      unitLabel: '🏠',
    },
    {
      id: 'm_cottage_warm',
      titleKey: 'questCottageWarmTitle',
      target: cottageWarmTarget,
      progress: 0,
      reward: 210,
      claimed: false,
      category: 'cottage',
      unitLabel: '🏠',
    },
    {
      id: 'm_combo',
      titleKey: 'missionComboTitle',
      target: 6,
      progress: 1,
      reward: 115,
      claimed: false,
      category: 'combo',
      unitLabel: 'x',
    },
    {
      id: 'm_gift',
      titleKey: 'missionGiftTitle',
      target: 2,
      progress: 0,
      reward: 130,
      claimed: false,
      category: 'gift',
      unitLabel: '🎁',
    },
  ];
}

export interface GhostFrame {
  t: number;
  x: number;
  z: number;
  yaw: number;
}

export interface GhostRecording {
  seed: string;
  score: number;
  durationSec: number;
  frames: GhostFrame[];
}

export interface GlobalEventState {
  eventId: string;
  title: string;
  goalSnow: number;
  totalSnowCleared: number;
  contributorsCount: number;
  updatedAtMs: number;
}

export interface FestivalEventDef {
  id: string;
  titleKey: string;
  descKey: string;
  seed: string;
  layoutVariant: LayoutVariant;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  rewardFlakes: number;
  badge: string;
  accentColor: string;
}

export interface PlayerProgress {
  displayName: string;
  snowflakes: number;
  totalSnowCleared: number;
  highScore: number;
  highestCombo: number;
  levelsCompleted: number;
  bladeLevel: number;
  speedLevel: number;
  comboLevel: number;
  magnetLevel: number;
  crewLevel: number;
  buddyLevel: number;
  giftsOpened: number;
  weatherMode: WeatherMode;
  truckColor: TruckColor;
  language: LanguageCode;
  darkMode: boolean;
  lastActiveMs: number;
  streakDays: number;
  lastStreakDate: string;
  streakClaimedDate: string;
  streakMultiplier: number;
  equippedSnowman: SnowmanStyle;
  unlockedSnowmen: SnowmanStyle[];
  snowmanScarfColor: AccessoryColor;
  equippedPet: PetKind;
  unlockedPets: Exclude<PetKind, 'none'>[];
  petAccessoryColor: AccessoryColor;
  claimedFestivalIds: string[];
  isPublicLeaderboard: boolean;
  hapticsEnabled: boolean;
  hapticIntensity: HapticIntensity;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  ambientEnabled: boolean;
  blizzardIntensity: number;
  lastWheelSpinDate: string;
  dailyWeatherBonusDate: string;
  activeVariant: CosmeticVariant;
  unlockedVariants: Array<Exclude<CosmeticVariant, 'none'>>;
  unlockedSeeds: string[];
  notificationsEnabled: boolean;
  tutorialCompleted: boolean;
  worldTheme: WorldTheme;
  heavyBlizzardMode: boolean;
  radioStation: RadioStationId;
  radioPlaying: boolean;
  spatial8dEnabled: boolean;
  dailyChallengeDoneDate: string;
  dailyPuzzleDoneDate: string;
  tempCosmeticReward: TempCosmeticId | '';
  tempCosmeticExpiresDate: string;
  adsWatchedCount: number;
  snowTrail: string;
  unlockedTrails: string[];
  soundscape: { distantWind: boolean; crackingIce: boolean; fireCrackle: boolean };
  proWeatherParticles: boolean;
  wildlifeAudioEnabled: boolean;
  ambientProfile: AmbientProfile;
  dailyLoginClaimedDays: number;
  avatarDataUrl: string;
  hudOpacity: number;
  weatherAudioEnabled: boolean;
  soundVolumes: { wind: number; piano: number; chatter: number };
  favoriteResortId: string;
  hdSharpness: number;
  dailyQuestBonusDate: string;
  academyQuizDone: boolean;
  academyMathSolvedDate: string;
  dailyScoreDate: string;
  dailyScoreTotal: number;
  dailyBestRunScore: number;
  dailyRunsToday: number;
  dailyBestCombo: number;
  kidMode: boolean;
  ghostEnabled: boolean;
  miniGuideDone: boolean;
  touchControlSize: 'sm' | 'md' | 'lg';
  leftHandedControls: boolean;
  levelStars: Record<string, number>;
  cratesCollected: number;
  gatesPassed: number;
  rampsJumped: number;
  spinStreakDays: number;
  lastSpinDate: string;
  unlockedChassis: TruckChassisId[];
  equippedChassis: TruckChassisId;
  bossesCleared: number;
  coinsCollected: number;
  autoSteerAssist: boolean;
}

export interface RunHistoryEntry {
  id: string;
  neighborhoodName: string;
  seed: string;
  biome: BiomeType;
  score: number;
  snowClearedPct: number;
  maxCombo: number;
  durationSec: number;
  createdAtMs: number;
  avgSnowfallIntensity?: number;
  snowflakesEarned?: number;
}

export interface LeaderboardEntry {
  ownerId: string;
  displayName: string;
  highScore: number;
  totalSnowCleared: number;
  highestCombo: number;
  levelsCompleted: number;
  truckColor: TruckColor;
  isPublic: boolean;
  updatedAtMs: number;
}

export interface DailyLeaderboardEntry {
  ownerId: string;
  dateKey: string;
  displayName: string;
  dailyScore: number;
  bestRunScore: number;
  runsToday: number;
  bestCombo: number;
  truckColor: TruckColor;
  isPublic: boolean;
  updatedAtMs: number;
}

export interface ComboTrailMarker {
  x: number;
  z: number;
  combo: number;
  ageSec: number;
}

export interface LiveHudState {
  neighborhoodName: string;
  seed: string;
  biome: BiomeType;
  clearedPct: number;
  clearedCells: number;
  totalCells: number;
  runScore: number;
  runSnowflakes: number;
  combo: number;
  comboTimerPct: number; // 0..1
  boostCharge: number; // 0..1
  isBoosting: boolean;
  feverMeter: number; // 0..1
  feverActive: boolean;
  feverTimeLeft: number;
  cottagesLit: number;
  totalCottages: number;
  snowmenGreeted: number;
  giftsOpenedInRun: number;
  elapsedSec: number;
  hasGhost: boolean;
  ghostBestSec: number | null;
  bestSeedDurationSec: number | null;
  streakMultiplier: number;
  weather: ActiveWeatherState;
  climateEvent: DynamicClimateEvent;
  climateTimeLeft: number;
  weatherWarning: { kind: 'blizzard' | 'wind'; etaSec: number } | null;
  wildlifeBonusClaimed: number;
  wildlifeTotal: number;
  liveWeatherLabel: string | null;
  toastMessage: string | null;
  worldTheme: WorldTheme;
  heavyBlizzardMode: boolean;
  windAngleDeg: number;
  windSpeedKmh: number;
  comboDecayRatePerSec: number;
  comboTrailMarkers: ComboTrailMarker[];
  timeOfDay: number; // 0..1
  timeOfDayPct: number;
  deepDriftSlowing: boolean;
  activeChallengeId: DailyChallengeId | null;
  challengeFailed: boolean;
  challengeCompleted: boolean;
  spatial8dEnabled: boolean;
  localSnowDepthCm: number;
  localSnowCellsNearby: number;
  rescuedCabins?: number;
  sledRunActive?: boolean;
  sledRunTimeLeft?: number;
  ghostAheadSec?: number | null;
  activeCrateBuff?: { kind: 'turbo' | 'magnet' | 'wide' | 'frozen'; timeLeft: number } | null;
  airborne?: boolean;
  radarData?: RadarData | null;
  coinChain?: number;
}

export interface TutorialProgress {
  moved: boolean;
  clearedTen: boolean;
  reachedCombo3: boolean;
  litCottageOrBoosted: boolean;
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPreviousDateKey(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    const dt = new Date();
    dt.setDate(dt.getDate() - 1);
    return getLocalDateKey(dt);
  }
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

export function computeStreakMultiplier(streakDays: number): number {
  const clamped = Math.max(1, Math.min(3650, Math.floor(streakDays)));
  return Number(Math.min(2.5, 1 + (clamped - 1) * 0.1).toFixed(2));
}

export function getDailyStreakReward(streakDays: number): number {
  const clamped = Math.max(1, Math.min(30, Math.floor(streakDays)));
  return 40 + clamped * 20;
}

export const GLOBAL_EVENT_ID = 'winter_harvest_2026';
export const GLOBAL_EVENT_GOAL = 50000;

export const GLOBAL_EVENT_MILESTONES: Array<{
  threshold: number;
  skin: TruckColor;
  label: string;
}> = [
  { threshold: 1500, skin: 'peppermint', label: 'Peppermint Candy' },
  { threshold: 15000, skin: 'holly', label: 'Festive Holly' },
  { threshold: 50000, skin: 'starlight', label: 'Aurora Starlight' },
];

export interface WorldThemeDef {
  id: WorldTheme;
  label: string;
  badge: string;
  driftNoun: string;
  accentCss: string;
  terrainHex: number;
  roadHex: number;
  driftColors: [number, number, number];
  foliageTints: number[];
  trunkHex: number;
  roofPalette: number[];
  wallPalette: number[];
  particleHex: number;
  skyBgOverride?: number;
  fogScale: number;
}

export const WORLD_THEMES: Record<WorldTheme, WorldThemeDef> = {
  winter: {
    id: 'winter',
    label: 'Frost Village',
    badge: '❄️',
    driftNoun: 'Snowdrifts',
    accentCss: '#38BDF8',
    terrainHex: 0x7ea6ca,
    roadHex: 0x35455e,
    driftColors: [0xffffff, 0xd4ecff, 0x8cc3f2],
    foliageTints: [0x1c5947, 0x26735c, 0x164538, 0x32826a, 0x12382d],
    trunkHex: 0x5c3d28,
    roofPalette: [0xd94848, 0x2b7cb3, 0x3d8b5e, 0x8c5db8, 0xd97d2b],
    wallPalette: [0xf7ebd9, 0xeee0cf, 0xe4ebf3, 0xf4ecd0, 0xe8dff1],
    particleHex: 0xffffff,
    skyBgOverride: 0xbce0fb,
    fogScale: 0.58,
  },
  jungle: {
    id: 'jungle',
    label: 'Emerald Jungle',
    badge: '🌴',
    driftNoun: 'Leaf Drifts',
    accentCss: '#10B981',
    terrainHex: 0x2a6b36,
    roadHex: 0x633b1e,
    driftColors: [0xb4f08e, 0x67cc67, 0x2f9442],
    foliageTints: [0x1b7a42, 0x2ea662, 0x56b859, 0x156e23, 0x3fa342],
    trunkHex: 0x4f2d14,
    roofPalette: [0xe0963b, 0xc97036, 0x58b847, 0xeb984e, 0x9b59b6],
    wallPalette: [0xf7ebd5, 0xeed9bd, 0xfcf3e3, 0xe6f5e8, 0xfdf0e4],
    particleHex: 0xa7f3d0,
    skyBgOverride: 0x9fe3c0,
    fogScale: 0.6,
  },
  desert: {
    id: 'desert',
    label: 'Sunbeam Dunes',
    badge: '🏜️',
    driftNoun: 'Sand Dunes',
    accentCss: '#F59E0B',
    terrainHex: 0xc26e28,
    roadHex: 0x47230e,
    driftColors: [0xffe794, 0xf2b54b, 0xcf7b1f],
    foliageTints: [0x1f8247, 0x2fa15b, 0xe37024, 0xc24914, 0x176336],
    trunkHex: 0x4a2a12,
    roofPalette: [0xc84628, 0x0d9488, 0xea580c, 0xbe123c, 0xd97706],
    wallPalette: [0xfcf0dc, 0xfbe4c3, 0xf8dbb4, 0xfdedcd, 0xf9e1a2],
    particleHex: 0xfef08a,
    skyBgOverride: 0xfad38c,
    fogScale: 0.56,
  },
  ocean: {
    id: 'ocean',
    label: 'Coral Cove',
    badge: '🌊',
    driftNoun: 'Seafoam Drifts',
    accentCss: '#06B6D4',
    terrainHex: 0x0b5875,
    roadHex: 0xd9b26f,
    driftColors: [0xe6fcff, 0x67e8f9, 0x0284c7],
    foliageTints: [0xf43f5e, 0x10b981, 0xf97316, 0xa855f7, 0xec4899],
    trunkHex: 0x73310d,
    roofPalette: [0xf43f5e, 0x0284c7, 0xf59e0b, 0x10b981, 0xe11d48],
    wallPalette: [0xf0fdfa, 0xe0f2fe, 0xfff1f2, 0xfffbeb, 0xecfdf5],
    particleHex: 0xdcf7ff,
    skyBgOverride: 0x98daf7,
    fogScale: 0.58,
  },
  sakura: {
    id: 'sakura',
    label: 'Sakura Shrine',
    badge: '🌸',
    driftNoun: 'Petal Drifts',
    accentCss: '#EC4899',
    terrainHex: 0x2d5e3a,
    roadHex: 0x2b2638,
    driftColors: [0xffe6f0, 0xf472b6, 0xd92674],
    foliageTints: [0xff8eb8, 0xf43f5e, 0xf472b6, 0xe11d48, 0xffa8cb],
    trunkHex: 0x3d241a,
    roofPalette: [0xbe123c, 0x9f1239, 0x7c3aed, 0xd97706, 0xe11d48],
    wallPalette: [0xfff5f7, 0xfdf2f8, 0xf8fafc, 0xfffbeb, 0xf5f3ff],
    particleHex: 0xffcce2,
    skyBgOverride: 0xfac7e2,
    fogScale: 0.58,
  },
  morning_fog: {
    id: 'morning_fog',
    label: 'Tranquil Fog',
    badge: '🌫️',
    driftNoun: 'Mist Drifts',
    accentCss: '#64748B',
    terrainHex: 0x8ea3b0,
    roadHex: 0x475569,
    driftColors: [0xf8fafc, 0xdbe6ef, 0xb0c4d4],
    foliageTints: [0x476b5e, 0x5d8275, 0x6f9486, 0x3b594e, 0x84a599],
    trunkHex: 0x5c4b3f,
    roofPalette: [0x6b8cae, 0xc47d6b, 0x6f9486, 0x8b7ea8, 0xc49a6c],
    wallPalette: [0xf4f7f9, 0xeef2f5, 0xfaf6f0, 0xe8eff2, 0xf2f0f5],
    particleHex: 0xf1f5f9,
    skyBgOverride: 0xdbe6ef,
    fogScale: 1.42,
  },
};

export interface RadioStationDef {
  id: RadioStationId;
  name: string;
  tagline: string;
  badge: string;
  tempoMs: number;
  baseMidiOffset: number;
  filterHz: number;
  wave: OscillatorType;
}

export const RADIO_STATIONS: RadioStationDef[] = [
  {
    id: 'winter_chill',
    name: 'Winter Chill FM',
    tagline: 'Soft felt piano & snowy vinyl warmth',
    badge: '❄️',
    tempoMs: 900,
    baseMidiOffset: 0,
    filterHz: 1450,
    wave: 'triangle',
  },
  {
    id: 'hearth_lofi',
    name: 'Midnight Hearth Lo-Fi',
    tagline: 'Warm Rhodes chords & cozy crackling beat',
    badge: '☕',
    tempoMs: 780,
    baseMidiOffset: -2,
    filterHz: 1120,
    wave: 'sine',
  },
  {
    id: 'frost_synth',
    name: 'Frostbite Synthwave',
    tagline: 'Crisp pastel arpeggios for fast drifts',
    badge: '🎹',
    tempoMs: 620,
    baseMidiOffset: 3,
    filterHz: 2200,
    wave: 'triangle',
  },
  {
    id: 'sakura_beats',
    name: 'Sakura Cocoa Beats',
    tagline: 'Dreamy koto pentatonics & gentle bounce',
    badge: '🌸',
    tempoMs: 720,
    baseMidiOffset: 5,
    filterHz: 1750,
    wave: 'sine',
  },
  {
    id: 'aurora_8d',
    name: 'Aurora 8D Drift',
    tagline: 'Lush spatial pads swirling across your ears',
    badge: '🌌',
    tempoMs: 1020,
    baseMidiOffset: -5,
    filterHz: 1350,
    wave: 'sine',
  },
];

export interface TempCosmeticDef {
  id: TempCosmeticId;
  label: string;
  badge: string;
  glowHex: number;
}

export const TEMP_COSMETICS: Record<TempCosmeticId, TempCosmeticDef> = {
  halo_aura: {
    id: 'halo_aura',
    label: 'Golden Halo Aura',
    badge: '😇',
    glowHex: 0xfde047,
  },
  sakura_crown: {
    id: 'sakura_crown',
    label: 'Sakura Blossom Crown',
    badge: '🌸',
    glowHex: 0xf472b6,
  },
  neon_underglow: {
    id: 'neon_underglow',
    label: 'Cyber Frost Underglow',
    badge: '⚡',
    glowHex: 0x38bdf8,
  },
  rainbow_plow: {
    id: 'rainbow_plow',
    label: 'Prism Rainbow Trail',
    badge: '🌈',
    glowHex: 0xa78bfa,
  },
};

export interface DailyChallengeDef {
  id: DailyChallengeId;
  dateKey: string;
  seed: string;
  title: string;
  ruleDesc: string;
  badge: string;
  rewardFlakes: number;
  tempCosmetic: TempCosmeticId;
  recommendedTheme: WorldTheme;
}

export function getDailyChallengeForDate(dateKey = getLocalDateKey()): DailyChallengeDef {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const defs: Array<Omit<DailyChallengeDef, 'dateKey' | 'seed'>> = [
    {
      id: 'no_boost',
      title: 'Purist Cruise Shift',
      ruleDesc: 'Clear the lane without using Space Boost. Pure cozy driving!',
      badge: '🛑',
      rewardFlakes: 180,
      tempCosmetic: 'halo_aura',
      recommendedTheme: 'winter',
    },
    {
      id: 'powder_only',
      title: 'Combo Keeper Focus',
      ruleDesc: 'Reach Combo x6+ and finish the lane without hitting Ice Patches!',
      badge: '🧊',
      rewardFlakes: 200,
      tempCosmetic: 'neon_underglow',
      recommendedTheme: 'ocean',
    },
    {
      id: 'speed_90s',
      title: '90-Second Blitz',
      ruleDesc: 'Clear 95% of the neighborhood in under 90 seconds!',
      badge: '⏱️',
      rewardFlakes: 240,
      tempCosmetic: 'rainbow_plow',
      recommendedTheme: 'desert',
    },
    {
      id: 'full_cottages',
      title: 'Village Lantern Keeper',
      ruleDesc: 'Light up ALL 5 cottages before finishing the neighborhood!',
      badge: '🏮',
      rewardFlakes: 210,
      tempCosmetic: 'sakura_crown',
      recommendedTheme: 'sakura',
    },
  ];
  const chosen = defs[h % defs.length];
  return {
    ...chosen,
    dateKey,
    seed: `CHAL-${dateKey.replace(/-/g, '')}`,
  };
}

export interface DailyPuzzleDef {
  dateKey: string;
  seed: string;
  title: string;
  patternLabel: string;
  layoutVariant: 'puzzle_labyrinth' | 'puzzle_snowflake' | 'puzzle_switchback';
  badge: string;
  bonusFlakes: number;
  goldenFlakeCount: number;
  recommendedTheme: WorldTheme;
}

export function getDailyPuzzleForDate(dateKey = getLocalDateKey()): DailyPuzzleDef {
  let h = 2166136261 >>> 0;
  const tag = `PUZZLE_${dateKey}`;
  for (let i = 0; i < tag.length; i++) {
    h ^= tag.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const presets: Array<Omit<DailyPuzzleDef, 'dateKey' | 'seed'>> = [
    {
      title: 'Frostgate Labyrinth',
      patternLabel: 'Concentric Ring Maze & Golden Corners',
      layoutVariant: 'puzzle_labyrinth',
      badge: '🧩',
      bonusFlakes: 240,
      goldenFlakeCount: 10,
      recommendedTheme: 'winter',
    },
    {
      title: 'Crystal Six-Spoke',
      patternLabel: 'Symmetric Snowflake Plaza & Ribbons',
      layoutVariant: 'puzzle_snowflake',
      badge: '❄️',
      bonusFlakes: 260,
      goldenFlakeCount: 12,
      recommendedTheme: 'sakura',
    },
    {
      title: 'Alpine Switchbacks',
      patternLabel: 'Precision S-Curve Berms & Drift Gates',
      layoutVariant: 'puzzle_switchback',
      badge: '🏔️',
      bonusFlakes: 250,
      goldenFlakeCount: 10,
      recommendedTheme: 'ocean',
    },
  ];
  const chosen = presets[h % presets.length];
  return {
    ...chosen,
    dateKey,
    seed: `PUZZLE-${dateKey.replace(/-/g, '')}`,
  };
}

export const DEFAULT_PROGRESS: PlayerProgress = {
  displayName: 'CozyPlower',
  snowflakes: 65,
  totalSnowCleared: 0,
  highScore: 0,
  highestCombo: 1,
  levelsCompleted: 0,
  bladeLevel: 1,
  speedLevel: 1,
  comboLevel: 1,
  magnetLevel: 1,
  crewLevel: 1,
  buddyLevel: 1,
  giftsOpened: 0,
  weatherMode: 'auto',
  truckColor: 'coral',
  language: 'en',
  darkMode: false,
  lastActiveMs: Date.now(),
  streakDays: 1,
  lastStreakDate: getLocalDateKey(),
  streakClaimedDate: '',
  streakMultiplier: 1.0,
  equippedSnowman: 'classic',
  unlockedSnowmen: ['classic'],
  snowmanScarfColor: 'coral',
  equippedPet: 'none',
  unlockedPets: [],
  petAccessoryColor: 'mint',
  claimedFestivalIds: [],
  isPublicLeaderboard: true,
  hapticsEnabled: true,
  hapticIntensity: 'medium',
  musicEnabled: true,
  sfxEnabled: true,
  ambientEnabled: true,
  blizzardIntensity: 1.0,
  lastWheelSpinDate: '',
  dailyWeatherBonusDate: '',
  activeVariant: 'none',
  unlockedVariants: [],
  unlockedSeeds: ['FROST-101'],
  notificationsEnabled: false,
  tutorialCompleted: false,
  worldTheme: 'winter',
  heavyBlizzardMode: false,
  radioStation: 'winter_chill',
  radioPlaying: true,
  spatial8dEnabled: true,
  dailyChallengeDoneDate: '',
  dailyPuzzleDoneDate: '',
  tempCosmeticReward: '',
  tempCosmeticExpiresDate: '',
  adsWatchedCount: 0,
  snowTrail: 'classic_white',
  unlockedTrails: ['classic_white'],
  soundscape: { distantWind: true, crackingIce: true, fireCrackle: true },
  proWeatherParticles: true,
  wildlifeAudioEnabled: true,
  ambientProfile: 'balanced',
  dailyLoginClaimedDays: 0,
  avatarDataUrl: '',
  hudOpacity: 1.0,
  weatherAudioEnabled: true,
  soundVolumes: { wind: 0.85, piano: 0.85, chatter: 0.75 },
  favoriteResortId: 'zermatt',
  hdSharpness: 0.8,
  dailyQuestBonusDate: '',
  academyQuizDone: false,
  academyMathSolvedDate: '',
  dailyScoreDate: '',
  dailyScoreTotal: 0,
  dailyBestRunScore: 0,
  dailyRunsToday: 0,
  dailyBestCombo: 1,
  kidMode: false,
  ghostEnabled: true,
  miniGuideDone: false,
  touchControlSize: 'md',
  leftHandedControls: false,
  levelStars: {},
  cratesCollected: 0,
  gatesPassed: 0,
  rampsJumped: 0,
  spinStreakDays: 0,
  lastSpinDate: '',
  unlockedChassis: ['classic'],
  equippedChassis: 'classic',
  bossesCleared: 0,
  coinsCollected: 0,
  autoSteerAssist: false,
};

export const COSMETIC_VARIANTS: Record<
  CosmeticVariant,
  {
    id: CosmeticVariant;
    label: string;
    badge: string;
    metalness: number;
    roughness: number;
    clearcoat: number;
    tintHex?: number;
    emissiveHex?: number;
  }
> = {
  none: {
    id: 'none',
    label: 'Standard Finish',
    badge: '🎨',
    metalness: 0.14,
    roughness: 0.34,
    clearcoat: 0.1,
  },
  frost_chrome: {
    id: 'frost_chrome',
    label: 'Frost Chrome',
    badge: '💎',
    metalness: 0.85,
    roughness: 0.14,
    clearcoat: 1.0,
    tintHex: 0xd8f3ff,
    emissiveHex: 0x38bdf8,
  },
  rose_quartz: {
    id: 'rose_quartz',
    label: 'Rose Quartz',
    badge: '🌸',
    metalness: 0.55,
    roughness: 0.18,
    clearcoat: 0.95,
    tintHex: 0xfbcfe8,
    emissiveHex: 0xf472b6,
  },
  aurora_gold: {
    id: 'aurora_gold',
    label: 'Aurora Gold',
    badge: '✨',
    metalness: 0.9,
    roughness: 0.12,
    clearcoat: 1.0,
    tintHex: 0xfde68a,
    emissiveHex: 0xf59e0b,
  },
};

export const WHEEL_PRIZES: WheelPrize[] = [
  { id: 'w1', labelKey: 'wheelFlakes50', type: 'flakes', flakes: 50, color: '#7DD3FC', badge: '❄️' },
  { id: 'w2', labelKey: 'wheelChrome', type: 'variant', flakes: 75, variant: 'frost_chrome', color: '#38BDF8', badge: '💎' },
  { id: 'w3', labelKey: 'wheelFlakes100', type: 'flakes', flakes: 100, color: '#86EFAC', badge: '❄️' },
  { id: 'w4', labelKey: 'wheelRose', type: 'variant', flakes: 90, variant: 'rose_quartz', color: '#F9A8D4', badge: '🌸' },
  { id: 'w5', labelKey: 'wheelFlakes150', type: 'flakes', flakes: 150, color: '#FDE047', badge: '🌟' },
  { id: 'w6', labelKey: 'wheelAurora', type: 'variant', flakes: 120, variant: 'aurora_gold', color: '#FBBF24', badge: '✨' },
  { id: 'w7', labelKey: 'wheelFlakes75', type: 'flakes', flakes: 75, color: '#C4B5FD', badge: '❄️' },
  { id: 'w8', labelKey: 'wheelJackpot', type: 'flakes', flakes: 250, color: '#FB7185', badge: '🎁' },
];

export function getDailySeedForecast(dateKey = getLocalDateKey()): DailyWeatherForecast {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const modes: WeatherPhase[] = ['morning', 'flurry', 'sunset', 'aurora', 'morning_fog'];
  const weatherMode = modes[h % modes.length];
  const conditions: Record<WeatherPhase, string> = {
    morning: 'Sunlit Powder',
    flurry: 'Crisp Flurry',
    sunset: 'Alpenglow Drift',
    aurora: 'Aurora Squall',
    morning_fog: 'Tranquil Morning Fog',
  };
  const snowfallLabel = weatherMode === 'flurry' || weatherMode === 'aurora' ? 'Heavy (3.2 cm/h)' : 'Light (1.1 cm/h)';
  const windKmh = 10 + (h % 26);
  const tempC = -12 + ((h >> 3) % 10);
  const bonusFlakes = weatherMode === 'aurora' || weatherMode === 'flurry' ? 95 : 70;
  return {
    seed: `DAILY-${dateKey.replace(/-/g, '')}`,
    dateKey,
    weatherMode,
    condition: conditions[weatherMode],
    snowfallLabel,
    windKmh,
    tempC,
    modifierLabel: weatherMode === 'flurry' || weatherMode === 'aurora' ? '+35% Flake Gusts' : '+20% Morning Clarity',
    bonusFlakes,
  };
}

export const TRUCK_PALETTE: Record<
  TruckColor,
  {
    label: string;
    body: string;
    accent: string;
    hex: number;
    accentHex: number;
    eventThreshold?: number;
  }
> = {
  coral: { label: 'Pastel Coral', body: '#F48B82', accent: '#FFF1E6', hex: 0xf48b82, accentHex: 0xfff1e6 },
  mint: { label: 'Mint Frost', body: '#7FD1B9', accent: '#F0FDF9', hex: 0x7fd1b9, accentHex: 0xf0fdf9 },
  lavender: { label: 'Lavender Mist', body: '#B5A6E8', accent: '#F5F3FF', hex: 0xb5a6e8, accentHex: 0xf5f3ff },
  butter: { label: 'Butterscotch', body: '#F5C97B', accent: '#FFFBEB', hex: 0xf5c97b, accentHex: 0xfffbeb },
  cocoa: { label: 'Warm Cocoa', body: '#A67B68', accent: '#FDE8D7', hex: 0xa67b68, accentHex: 0xfde8d7 },
  peppermint: {
    label: 'Peppermint Candy',
    body: '#FB7185',
    accent: '#FFFFFF',
    hex: 0xfb7185,
    accentHex: 0xffffff,
    eventThreshold: 1500,
  },
  holly: {
    label: 'Festive Holly',
    body: '#2F9E66',
    accent: '#FCA5A5',
    hex: 0x2f9e66,
    accentHex: 0xfca5a5,
    eventThreshold: 15000,
  },
  starlight: {
    label: 'Aurora Starlight',
    body: '#F59E0B',
    accent: '#E0F2FE',
    hex: 0xf59e0b,
    accentHex: 0xe0f2fe,
    eventThreshold: 50000,
  },
};

export const ACCESSORY_PALETTE: Record<
  AccessoryColor,
  { label: string; css: string; hex: number }
> = {
  coral: { label: 'Berry Coral', css: '#F48B82', hex: 0xf48b82 },
  mint: { label: 'Evergreen Mint', css: '#6EC3B2', hex: 0x6ec3b2 },
  lavender: { label: 'Sugarplum', css: '#B39DDB', hex: 0xb39ddb },
  butter: { label: 'Honey Butter', css: '#F5B963', hex: 0xf5b963 },
  gold: { label: 'Starlight Gold', css: '#FBBF24', hex: 0xfbbf24 },
};

export const SNOWMAN_CATALOG: Record<
  SnowmanStyle,
  {
    id: SnowmanStyle;
    nameKey: string;
    cost: number;
    badge: string;
    magnetBonus: number;
    passiveFlakes: number;
    intervalSec: number;
  }
> = {
  classic: {
    id: 'classic',
    nameKey: 'snowmanClassic',
    cost: 0,
    badge: '⛄',
    magnetBonus: 0.25,
    passiveFlakes: 2,
    intervalSec: 5.5,
  },
  cocoa_chef: {
    id: 'cocoa_chef',
    nameKey: 'snowmanChef',
    cost: 120,
    badge: '👨‍🍳',
    magnetBonus: 0.55,
    passiveFlakes: 4,
    intervalSec: 4.5,
  },
  aurora_wizard: {
    id: 'aurora_wizard',
    nameKey: 'snowmanWizard',
    cost: 260,
    badge: '🧙',
    magnetBonus: 0.85,
    passiveFlakes: 7,
    intervalSec: 3.8,
  },
  royal_frost: {
    id: 'royal_frost',
    nameKey: 'snowmanRoyal',
    cost: 480,
    badge: '👑',
    magnetBonus: 1.2,
    passiveFlakes: 12,
    intervalSec: 3.0,
  },
};

export const COZY_PET_CATALOG: Record<
  Exclude<PetKind, 'none'>,
  {
    id: Exclude<PetKind, 'none'>;
    nameKey: string;
    cost: number;
    badge: string;
    radiusBonus: number;
  }
> = {
  penguin: {
    id: 'penguin',
    nameKey: 'petPenguin',
    cost: 80,
    badge: '🐧',
    radiusBonus: 0.45,
  },
  husky: {
    id: 'husky',
    nameKey: 'petHusky',
    cost: 160,
    badge: '🐺',
    radiusBonus: 0.75,
  },
  fox: {
    id: 'fox',
    nameKey: 'petFox',
    cost: 280,
    badge: '🦊',
    radiusBonus: 1.05,
  },
  polar_cub: {
    id: 'polar_cub',
    nameKey: 'petPolar',
    cost: 420,
    badge: '🐻‍❄️',
    radiusBonus: 1.35,
  },
};

export const WINTER_FESTIVAL_EVENTS: FestivalEventDef[] = [
  {
    id: 'fest_frost_kickoff',
    titleKey: 'festFrostTitle',
    descKey: 'festFrostDesc',
    seed: 'FEST-HARBOR-1',
    layoutVariant: 'double_harbor',
    startDate: '2026-11-01',
    endDate: '2026-11-22',
    rewardFlakes: 140,
    badge: '❄️',
    accentColor: '#38BDF8',
  },
  {
    id: 'fest_aurora_night',
    titleKey: 'festAuroraTitle',
    descKey: 'festAuroraDesc',
    seed: 'FEST-AURORA-2',
    layoutVariant: 'starlight',
    startDate: '2026-11-10',
    endDate: '2026-12-02',
    rewardFlakes: 180,
    badge: '🌌',
    accentColor: '#A78BFA',
  },
  {
    id: 'fest_peppermint_parade',
    titleKey: 'festPeppermintTitle',
    descKey: 'festPeppermintDesc',
    seed: 'FEST-CANDY-3',
    layoutVariant: 'spiral',
    startDate: '2026-12-01',
    endDate: '2026-12-18',
    rewardFlakes: 220,
    badge: '🍬',
    accentColor: '#FB7185',
  },
  {
    id: 'fest_solstice_gala',
    titleKey: 'festSolsticeTitle',
    descKey: 'festSolsticeDesc',
    seed: 'FEST-SOLSTICE-4',
    layoutVariant: 'starlight',
    startDate: '2026-12-18',
    endDate: '2026-12-26',
    rewardFlakes: 260,
    badge: '✨',
    accentColor: '#F59E0B',
  },
  {
    id: 'fest_cocoa_carols',
    titleKey: 'festCocoaTitle',
    descKey: 'festCocoaDesc',
    seed: 'FEST-COCOA-5',
    layoutVariant: 'spiral',
    startDate: '2026-12-26',
    endDate: '2027-01-04',
    rewardFlakes: 300,
    badge: '☕',
    accentColor: '#EA580C',
  },
  {
    id: 'fest_newyear_sprint',
    titleKey: 'festNewYearTitle',
    descKey: 'festNewYearDesc',
    seed: 'FEST-NEWYEAR-6',
    layoutVariant: 'double_harbor',
    startDate: '2027-01-01',
    endDate: '2027-01-20',
    rewardFlakes: 350,
    badge: '🎆',
    accentColor: '#10B981',
  },
];

export function getPlayerRank(levelsCompleted: number, highScore: number): {
  title: string;
  badge: string;
  color: string;
} {
  if (levelsCompleted >= 15 || highScore >= 60000) {
    return { title: 'Aurora Legend', badge: '👑', color: '#F59E0B' };
  }
  if (levelsCompleted >= 8 || highScore >= 30000) {
    return { title: 'Winter Mayor', badge: '🏛️', color: '#8B5CF6' };
  }
  if (levelsCompleted >= 4 || highScore >= 12000) {
    return { title: 'Blizzard Ace', badge: '⚡', color: '#0EA5E9' };
  }
  if (levelsCompleted >= 1 || highScore >= 3500) {
    return { title: 'Drift Captain', badge: '❄️', color: '#10B981' };
  }
  return { title: 'Powder Rookie', badge: '🧣', color: '#F48B82' };
}

export function resolveWeatherForHour(mode: WeatherMode, hour: number): WeatherPhase {
  if (mode !== 'auto') return mode;
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'flurry';
  if (hour >= 17 && hour < 21) return 'sunset';
  return 'aurora';
}

export function sanitizeProgress(raw: Partial<PlayerProgress>): PlayerProgress {
  const clampInt = (v: unknown, min: number, max: number, fallback: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : fallback;
    return Math.max(min, Math.min(max, n));
  };
  const validColors: TruckColor[] = [
    'coral',
    'mint',
    'lavender',
    'butter',
    'cocoa',
    'peppermint',
    'holly',
    'starlight',
  ];
  const validLangs: LanguageCode[] = ['en', 'es', 'fr', 'ja', 'hi'];
  const validWeather: WeatherMode[] = ['auto', 'morning', 'flurry', 'sunset', 'aurora', 'morning_fog'];
  const validSnowmen: SnowmanStyle[] = ['classic', 'cocoa_chef', 'aurora_wizard', 'royal_frost'];
  const validPets: PetKind[] = ['none', 'penguin', 'husky', 'fox', 'polar_cub'];
  const validNonEmptyPets: Array<Exclude<PetKind, 'none'>> = ['penguin', 'husky', 'fox', 'polar_cub'];
  const validAccColors: AccessoryColor[] = ['coral', 'mint', 'lavender', 'butter', 'gold'];
  const validFestIds = new Set(WINTER_FESTIVAL_EVENTS.map((f) => f.id));

  const safeName =
    typeof raw.displayName === 'string' && raw.displayName.trim().length > 0
      ? raw.displayName.trim().slice(0, 40)
      : DEFAULT_PROGRESS.displayName;

  const streakDays = clampInt(raw.streakDays, 1, 3650, DEFAULT_PROGRESS.streakDays);
  const lastStreakDate =
    typeof raw.lastStreakDate === 'string' && raw.lastStreakDate.length <= 16
      ? raw.lastStreakDate
      : DEFAULT_PROGRESS.lastStreakDate;
  const streakClaimedDate =
    typeof raw.streakClaimedDate === 'string' && raw.streakClaimedDate.length <= 16
      ? raw.streakClaimedDate
      : DEFAULT_PROGRESS.streakClaimedDate;

  const unlockedSnowmenRaw = Array.isArray(raw.unlockedSnowmen)
    ? (raw.unlockedSnowmen.filter((s) =>
        validSnowmen.includes(s as SnowmanStyle)
      ) as SnowmanStyle[])
    : [];
  const unlockedSnowmen: SnowmanStyle[] = Array.from(
    new Set<SnowmanStyle>(['classic', ...unlockedSnowmenRaw])
  ).slice(0, 8);

  const unlockedPetsRaw = Array.isArray(raw.unlockedPets)
    ? (raw.unlockedPets.filter((p) =>
        validNonEmptyPets.includes(p as Exclude<PetKind, 'none'>)
      ) as Array<Exclude<PetKind, 'none'>>)
    : [];
  const unlockedPets = Array.from(new Set(unlockedPetsRaw)).slice(0, 8);

  const claimedFestRaw = Array.isArray(raw.claimedFestivalIds)
    ? raw.claimedFestivalIds.filter((id) => typeof id === 'string' && validFestIds.has(id))
    : [];
  const claimedFestivalIds = Array.from(new Set(claimedFestRaw)).slice(0, 16);

  const equippedSnowman = validSnowmen.includes(raw.equippedSnowman as SnowmanStyle)
    ? (raw.equippedSnowman as SnowmanStyle)
    : DEFAULT_PROGRESS.equippedSnowman;
  const equippedPet = validPets.includes(raw.equippedPet as PetKind)
    ? (raw.equippedPet as PetKind)
    : DEFAULT_PROGRESS.equippedPet;

  const validVariants: CosmeticVariant[] = ['none', 'frost_chrome', 'rose_quartz', 'aurora_gold'];
  const validNonEmptyVariants: Array<Exclude<CosmeticVariant, 'none'>> = [
    'frost_chrome',
    'rose_quartz',
    'aurora_gold',
  ];
  const unlockedVariantsRaw = Array.isArray(raw.unlockedVariants)
    ? (raw.unlockedVariants.filter((v) =>
        validNonEmptyVariants.includes(v as Exclude<CosmeticVariant, 'none'>)
      ) as Array<Exclude<CosmeticVariant, 'none'>>)
    : [];
  const unlockedVariants = Array.from(new Set(unlockedVariantsRaw)).slice(0, 6);
  const activeVariant = validVariants.includes(raw.activeVariant as CosmeticVariant)
    ? (raw.activeVariant as CosmeticVariant)
    : DEFAULT_PROGRESS.activeVariant;
  const safeActiveVariant =
    activeVariant === 'none' || unlockedVariants.includes(activeVariant) ? activeVariant : 'none';

  const unlockedSeedsRaw = Array.isArray(raw.unlockedSeeds)
    ? raw.unlockedSeeds
        .filter((s) => typeof s === 'string' && s.trim().length > 0 && s.trim().length <= 32)
        .map((s) => s.trim())
    : [];
  const unlockedSeeds = Array.from(new Set(['FROST-101', ...unlockedSeedsRaw])).slice(0, 24);

  const blizzardRaw =
    typeof raw.blizzardIntensity === 'number' && Number.isFinite(raw.blizzardIntensity)
      ? raw.blizzardIntensity
      : DEFAULT_PROGRESS.blizzardIntensity;
  const blizzardIntensity = Number(Math.max(0.2, Math.min(2.0, blizzardRaw)).toFixed(2));

  const lastWheelSpinDate =
    typeof raw.lastWheelSpinDate === 'string' && raw.lastWheelSpinDate.length <= 16
      ? raw.lastWheelSpinDate
      : DEFAULT_PROGRESS.lastWheelSpinDate;
  const dailyWeatherBonusDate =
    typeof raw.dailyWeatherBonusDate === 'string' && raw.dailyWeatherBonusDate.length <= 16
      ? raw.dailyWeatherBonusDate
      : DEFAULT_PROGRESS.dailyWeatherBonusDate;

  const validThemes: WorldTheme[] = ['winter', 'jungle', 'desert', 'ocean', 'sakura', 'morning_fog'];
  const validStations: RadioStationId[] = [
    'winter_chill',
    'hearth_lofi',
    'frost_synth',
    'sakura_beats',
    'aurora_8d',
  ];
  const validTempCosmetics: Array<TempCosmeticId | ''> = [
    '',
    'halo_aura',
    'sakura_crown',
    'neon_underglow',
    'rainbow_plow',
  ];

  const dailyChallengeDoneDate =
    typeof raw.dailyChallengeDoneDate === 'string' && raw.dailyChallengeDoneDate.length <= 16
      ? raw.dailyChallengeDoneDate
      : DEFAULT_PROGRESS.dailyChallengeDoneDate;
  const dailyPuzzleDoneDate =
    typeof raw.dailyPuzzleDoneDate === 'string' && raw.dailyPuzzleDoneDate.length <= 16
      ? raw.dailyPuzzleDoneDate
      : DEFAULT_PROGRESS.dailyPuzzleDoneDate;
  const tempCosmeticExpiresDate =
    typeof raw.tempCosmeticExpiresDate === 'string' && raw.tempCosmeticExpiresDate.length <= 16
      ? raw.tempCosmeticExpiresDate
      : DEFAULT_PROGRESS.tempCosmeticExpiresDate;
  const tempCosmeticReward = validTempCosmetics.includes(
    raw.tempCosmeticReward as TempCosmeticId | ''
  )
    ? (raw.tempCosmeticReward as TempCosmeticId | '')
    : DEFAULT_PROGRESS.tempCosmeticReward;

  return {
    displayName: safeName,
    snowflakes: clampInt(raw.snowflakes, 0, 1_000_000_000, DEFAULT_PROGRESS.snowflakes),
    totalSnowCleared: clampInt(raw.totalSnowCleared, 0, 1_000_000_000, DEFAULT_PROGRESS.totalSnowCleared),
    highScore: clampInt(raw.highScore, 0, 1_000_000_000, DEFAULT_PROGRESS.highScore),
    highestCombo: clampInt(raw.highestCombo, 1, 1000, DEFAULT_PROGRESS.highestCombo),
    levelsCompleted: clampInt(raw.levelsCompleted, 0, 1_000_000, DEFAULT_PROGRESS.levelsCompleted),
    bladeLevel: clampInt(raw.bladeLevel, 1, 10, DEFAULT_PROGRESS.bladeLevel),
    speedLevel: clampInt(raw.speedLevel, 1, 10, DEFAULT_PROGRESS.speedLevel),
    comboLevel: clampInt(raw.comboLevel, 1, 10, DEFAULT_PROGRESS.comboLevel),
    magnetLevel: clampInt(raw.magnetLevel, 1, 10, DEFAULT_PROGRESS.magnetLevel),
    crewLevel: clampInt(raw.crewLevel, 0, 10, DEFAULT_PROGRESS.crewLevel),
    buddyLevel: clampInt(raw.buddyLevel, 0, 10, DEFAULT_PROGRESS.buddyLevel),
    giftsOpened: clampInt(raw.giftsOpened, 0, 1_000_000, DEFAULT_PROGRESS.giftsOpened),
    weatherMode: validWeather.includes(raw.weatherMode as WeatherMode)
      ? (raw.weatherMode as WeatherMode)
      : DEFAULT_PROGRESS.weatherMode,
    truckColor: validColors.includes(raw.truckColor as TruckColor)
      ? (raw.truckColor as TruckColor)
      : DEFAULT_PROGRESS.truckColor,
    language: validLangs.includes(raw.language as LanguageCode)
      ? (raw.language as LanguageCode)
      : DEFAULT_PROGRESS.language,
    darkMode: typeof raw.darkMode === 'boolean' ? raw.darkMode : DEFAULT_PROGRESS.darkMode,
    lastActiveMs:
      typeof raw.lastActiveMs === 'number' && Number.isFinite(raw.lastActiveMs) && raw.lastActiveMs >= 0
        ? raw.lastActiveMs
        : Date.now(),
    streakDays,
    lastStreakDate,
    streakClaimedDate,
    streakMultiplier: computeStreakMultiplier(streakDays),
    equippedSnowman: unlockedSnowmen.includes(equippedSnowman) ? equippedSnowman : 'classic',
    unlockedSnowmen,
    snowmanScarfColor: validAccColors.includes(raw.snowmanScarfColor as AccessoryColor)
      ? (raw.snowmanScarfColor as AccessoryColor)
      : DEFAULT_PROGRESS.snowmanScarfColor,
    equippedPet:
      equippedPet === 'none' || unlockedPets.includes(equippedPet) ? equippedPet : 'none',
    unlockedPets,
    petAccessoryColor: validAccColors.includes(raw.petAccessoryColor as AccessoryColor)
      ? (raw.petAccessoryColor as AccessoryColor)
      : DEFAULT_PROGRESS.petAccessoryColor,
    claimedFestivalIds,
    isPublicLeaderboard:
      typeof raw.isPublicLeaderboard === 'boolean'
        ? raw.isPublicLeaderboard
        : DEFAULT_PROGRESS.isPublicLeaderboard,
    hapticsEnabled:
      typeof raw.hapticsEnabled === 'boolean' ? raw.hapticsEnabled : DEFAULT_PROGRESS.hapticsEnabled,
    hapticIntensity: (['light', 'medium', 'heavy'] as HapticIntensity[]).includes(
      raw.hapticIntensity as HapticIntensity
    )
      ? (raw.hapticIntensity as HapticIntensity)
      : DEFAULT_PROGRESS.hapticIntensity,
    musicEnabled:
      typeof raw.musicEnabled === 'boolean' ? raw.musicEnabled : DEFAULT_PROGRESS.musicEnabled,
    sfxEnabled: typeof raw.sfxEnabled === 'boolean' ? raw.sfxEnabled : DEFAULT_PROGRESS.sfxEnabled,
    ambientEnabled:
      typeof raw.ambientEnabled === 'boolean' ? raw.ambientEnabled : DEFAULT_PROGRESS.ambientEnabled,
    blizzardIntensity,
    lastWheelSpinDate,
    dailyWeatherBonusDate,
    activeVariant: safeActiveVariant,
    unlockedVariants,
    unlockedSeeds,
    notificationsEnabled:
      typeof raw.notificationsEnabled === 'boolean'
        ? raw.notificationsEnabled
        : DEFAULT_PROGRESS.notificationsEnabled,
    tutorialCompleted:
      typeof raw.tutorialCompleted === 'boolean'
        ? raw.tutorialCompleted
        : DEFAULT_PROGRESS.tutorialCompleted,
    worldTheme: validThemes.includes(raw.worldTheme as WorldTheme)
      ? (raw.worldTheme as WorldTheme)
      : DEFAULT_PROGRESS.worldTheme,
    heavyBlizzardMode:
      typeof raw.heavyBlizzardMode === 'boolean'
        ? raw.heavyBlizzardMode
        : DEFAULT_PROGRESS.heavyBlizzardMode,
    radioStation: validStations.includes(raw.radioStation as RadioStationId)
      ? (raw.radioStation as RadioStationId)
      : DEFAULT_PROGRESS.radioStation,
    radioPlaying:
      typeof raw.radioPlaying === 'boolean' ? raw.radioPlaying : DEFAULT_PROGRESS.radioPlaying,
    spatial8dEnabled:
      typeof raw.spatial8dEnabled === 'boolean'
        ? raw.spatial8dEnabled
        : DEFAULT_PROGRESS.spatial8dEnabled,
    dailyChallengeDoneDate,
    dailyPuzzleDoneDate,
    tempCosmeticReward,
    tempCosmeticExpiresDate,
    adsWatchedCount: clampInt(raw.adsWatchedCount, 0, 1_000_000, DEFAULT_PROGRESS.adsWatchedCount),
    snowTrail: typeof raw.snowTrail === 'string' && raw.snowTrail.length <= 40 ? raw.snowTrail : DEFAULT_PROGRESS.snowTrail,
    unlockedTrails: Array.isArray(raw.unlockedTrails)
      ? Array.from(new Set(['classic_white', ...raw.unlockedTrails.filter((t) => typeof t === 'string' && t.length <= 40)])).slice(0, 12)
      : ['classic_white'],
    soundscape: {
      distantWind: typeof (raw.soundscape as any)?.distantWind === 'boolean' ? (raw.soundscape as any).distantWind : true,
      crackingIce: typeof (raw.soundscape as any)?.crackingIce === 'boolean' ? (raw.soundscape as any).crackingIce : true,
      fireCrackle: typeof (raw.soundscape as any)?.fireCrackle === 'boolean' ? (raw.soundscape as any).fireCrackle : true,
    },
    proWeatherParticles:
      typeof raw.proWeatherParticles === 'boolean'
        ? raw.proWeatherParticles
        : DEFAULT_PROGRESS.proWeatherParticles,
    wildlifeAudioEnabled:
      typeof raw.wildlifeAudioEnabled === 'boolean'
        ? raw.wildlifeAudioEnabled
        : DEFAULT_PROGRESS.wildlifeAudioEnabled,
    ambientProfile: (['balanced', 'wind_chimes', 'distant_village', 'train_whistle'] as AmbientProfile[]).includes(
      raw.ambientProfile as AmbientProfile
    )
      ? (raw.ambientProfile as AmbientProfile)
      : DEFAULT_PROGRESS.ambientProfile,
    dailyLoginClaimedDays: clampInt(raw.dailyLoginClaimedDays, 0, 7, DEFAULT_PROGRESS.dailyLoginClaimedDays),
    avatarDataUrl: typeof raw.avatarDataUrl === 'string' && raw.avatarDataUrl.length < 50000 ? raw.avatarDataUrl : '',
    hudOpacity:
      typeof raw.hudOpacity === 'number' && Number.isFinite(raw.hudOpacity)
        ? Number(Math.max(0.35, Math.min(1.0, raw.hudOpacity)).toFixed(2))
        : DEFAULT_PROGRESS.hudOpacity,
    weatherAudioEnabled:
      typeof raw.weatherAudioEnabled === 'boolean'
        ? raw.weatherAudioEnabled
        : DEFAULT_PROGRESS.weatherAudioEnabled,
    soundVolumes: {
      wind:
        typeof (raw.soundVolumes as { wind?: unknown } | undefined)?.wind === 'number' &&
        Number.isFinite((raw.soundVolumes as { wind?: number }).wind)
          ? Number(Math.max(0, Math.min(1, (raw.soundVolumes as { wind: number }).wind)).toFixed(2))
          : DEFAULT_PROGRESS.soundVolumes.wind,
      piano:
        typeof (raw.soundVolumes as { piano?: unknown } | undefined)?.piano === 'number' &&
        Number.isFinite((raw.soundVolumes as { piano?: number }).piano)
          ? Number(Math.max(0, Math.min(1, (raw.soundVolumes as { piano: number }).piano)).toFixed(2))
          : DEFAULT_PROGRESS.soundVolumes.piano,
      chatter:
        typeof (raw.soundVolumes as { chatter?: unknown } | undefined)?.chatter === 'number' &&
        Number.isFinite((raw.soundVolumes as { chatter?: number }).chatter)
          ? Number(Math.max(0, Math.min(1, (raw.soundVolumes as { chatter: number }).chatter)).toFixed(2))
          : DEFAULT_PROGRESS.soundVolumes.chatter,
    },
    favoriteResortId: MOUNTAIN_RESORTS.some((r) => r.id === raw.favoriteResortId)
      ? String(raw.favoriteResortId)
      : DEFAULT_PROGRESS.favoriteResortId,
    hdSharpness:
      typeof raw.hdSharpness === 'number' && Number.isFinite(raw.hdSharpness)
        ? Number(Math.max(0, Math.min(1, raw.hdSharpness)).toFixed(2))
        : DEFAULT_PROGRESS.hdSharpness,
    dailyQuestBonusDate:
      typeof raw.dailyQuestBonusDate === 'string' && raw.dailyQuestBonusDate.length <= 16
        ? raw.dailyQuestBonusDate
        : DEFAULT_PROGRESS.dailyQuestBonusDate,
    academyQuizDone:
      typeof raw.academyQuizDone === 'boolean'
        ? raw.academyQuizDone
        : DEFAULT_PROGRESS.academyQuizDone,
    academyMathSolvedDate:
      typeof raw.academyMathSolvedDate === 'string' && raw.academyMathSolvedDate.length <= 16
        ? raw.academyMathSolvedDate
        : DEFAULT_PROGRESS.academyMathSolvedDate,
    dailyScoreDate:
      typeof raw.dailyScoreDate === 'string' && raw.dailyScoreDate.length <= 16
        ? raw.dailyScoreDate
        : DEFAULT_PROGRESS.dailyScoreDate,
    dailyScoreTotal:
      typeof raw.dailyScoreTotal === 'number' && Number.isFinite(raw.dailyScoreTotal)
        ? Math.max(0, Math.min(1_000_000_000, Math.floor(raw.dailyScoreTotal)))
        : DEFAULT_PROGRESS.dailyScoreTotal,
    dailyBestRunScore:
      typeof raw.dailyBestRunScore === 'number' && Number.isFinite(raw.dailyBestRunScore)
        ? Math.max(0, Math.min(1_000_000_000, Math.floor(raw.dailyBestRunScore)))
        : DEFAULT_PROGRESS.dailyBestRunScore,
    dailyRunsToday:
      typeof raw.dailyRunsToday === 'number' && Number.isFinite(raw.dailyRunsToday)
        ? Math.max(0, Math.min(100_000, Math.floor(raw.dailyRunsToday)))
        : DEFAULT_PROGRESS.dailyRunsToday,
    dailyBestCombo:
      typeof raw.dailyBestCombo === 'number' && Number.isFinite(raw.dailyBestCombo)
        ? Math.max(1, Math.min(1000, Math.floor(raw.dailyBestCombo)))
        : DEFAULT_PROGRESS.dailyBestCombo,
    kidMode: typeof raw.kidMode === 'boolean' ? raw.kidMode : DEFAULT_PROGRESS.kidMode,
    ghostEnabled:
      typeof raw.ghostEnabled === 'boolean' ? raw.ghostEnabled : DEFAULT_PROGRESS.ghostEnabled,
    miniGuideDone:
      typeof raw.miniGuideDone === 'boolean' ? raw.miniGuideDone : DEFAULT_PROGRESS.miniGuideDone,
    touchControlSize:
      raw.touchControlSize === 'sm' || raw.touchControlSize === 'md' || raw.touchControlSize === 'lg'
        ? raw.touchControlSize
        : DEFAULT_PROGRESS.touchControlSize,
    leftHandedControls:
      typeof raw.leftHandedControls === 'boolean'
        ? raw.leftHandedControls
        : DEFAULT_PROGRESS.leftHandedControls,
    levelStars:
      raw.levelStars && typeof raw.levelStars === 'object' && !Array.isArray(raw.levelStars)
        ? Object.fromEntries(
            Object.entries(raw.levelStars as Record<string, unknown>)
              .filter(
                ([k, v]) =>
                  k.length > 0 &&
                  k.length <= 48 &&
                  typeof v === 'number' &&
                  Number.isFinite(v)
              )
              .slice(0, 120)
              .map(([k, v]) => [k, Math.max(0, Math.min(3, Math.floor(v as number)))])
          )
        : {},
    cratesCollected:
      typeof raw.cratesCollected === 'number' && Number.isFinite(raw.cratesCollected)
        ? Math.max(0, Math.min(1_000_000, Math.floor(raw.cratesCollected)))
        : 0,
    gatesPassed:
      typeof raw.gatesPassed === 'number' && Number.isFinite(raw.gatesPassed)
        ? Math.max(0, Math.min(1_000_000, Math.floor(raw.gatesPassed)))
        : 0,
    rampsJumped:
      typeof raw.rampsJumped === 'number' && Number.isFinite(raw.rampsJumped)
        ? Math.max(0, Math.min(1_000_000, Math.floor(raw.rampsJumped)))
        : 0,
    spinStreakDays:
      typeof raw.spinStreakDays === 'number' && Number.isFinite(raw.spinStreakDays)
        ? Math.max(0, Math.min(3650, Math.floor(raw.spinStreakDays)))
        : 0,
    lastSpinDate:
      typeof raw.lastSpinDate === 'string' && raw.lastSpinDate.length <= 16
        ? raw.lastSpinDate
        : '',
    unlockedChassis: (() => {
      const valid = new Set<TruckChassisId>(['classic', 'monster', 'cyber', 'retro', 'turbine']);
      const list = Array.isArray(raw.unlockedChassis)
        ? raw.unlockedChassis.filter((id): id is TruckChassisId => typeof id === 'string' && valid.has(id as TruckChassisId))
        : [];
      return Array.from(new Set<TruckChassisId>(['classic', ...list]));
    })(),
    equippedChassis: (() => {
      const valid = new Set<TruckChassisId>(['classic', 'monster', 'cyber', 'retro', 'turbine']);
      return typeof raw.equippedChassis === 'string' && valid.has(raw.equippedChassis as TruckChassisId)
        ? (raw.equippedChassis as TruckChassisId)
        : DEFAULT_PROGRESS.equippedChassis;
    })(),
    bossesCleared:
      typeof raw.bossesCleared === 'number' && Number.isFinite(raw.bossesCleared)
        ? Math.max(0, Math.min(1_000_000, Math.floor(raw.bossesCleared)))
        : 0,
    coinsCollected:
      typeof raw.coinsCollected === 'number' && Number.isFinite(raw.coinsCollected)
        ? Math.max(0, Math.min(10_000_000, Math.floor(raw.coinsCollected)))
        : 0,
    autoSteerAssist:
      typeof raw.autoSteerAssist === 'boolean'
        ? raw.autoSteerAssist
        : DEFAULT_PROGRESS.autoSteerAssist,
  };
}
