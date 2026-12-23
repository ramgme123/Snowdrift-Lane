import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Sparkles, X } from 'lucide-react';
import { User } from 'firebase/auth';
import { cozyAudio } from './audio/cozyAudio';
import { AdMobInterstitialModal, AdMobRewardedModal } from './components/AdMobManager';
import { getUpgradeCost, UpgradeField } from './utils/upgrades';
import {
  AchievementToast,
  AchievementToastData,
  CelebrationParticles,
  HolidayFireworksOverlay,
} from './components/CelebrationEffects';
import { GameHUD } from './components/GameHUD';
import { TitleOverlay } from './components/TitleOverlay';

const LazyPauseVictoryModal = React.lazy(() =>
  import('./components/Modals').then((m) => ({ default: m.PauseVictoryModal }))
);
const LazyBottomDock = React.lazy(() =>
  import('./components/BottomDock').then((m) => ({ default: m.BottomDock }))
);
const LazySettingsModal = React.lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
import { WeatherAlertToast } from './components/WeatherAlertToast';
import {
  contributeGlobalEvent,
  DEFAULT_GLOBAL_EVENT,
  loadCloudProgress,
  loadCloudRuns,
  saveCloudProgress,
  saveCloudRun,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  subscribeDailyLeaderboard,
  subscribeGlobalEvent,
  subscribeLeaderboard,
  syncDailyLeaderboardEntry,
  syncLeaderboardEntry,
} from './firebase/firebaseClient';
import { generateRandomSeed } from './game/levelGenerator';
import { SnowplowEngine } from './game/SnowplowEngine';
import { TRANSLATIONS } from './i18n/translations';
import {
  computeStreakMultiplier,
  COZY_PET_CATALOG,
  DAILY_QUEST_MASTER_REWARD,
  DailyChallengeDef,
  DailyLeaderboardEntry,
  DailyMission,
  DailyPuzzleDef,
  DEFAULT_PROGRESS,
  DockTab,
  GameScreen,
  getDailyChallengeForDate,
  getDailyPuzzleForDate,
  getDailyQuestBoard,
  getDailySeedForecast,
  getDailyStreakReward,
  getLocalDateKey,
  getPlayerRank,
  getPreviousDateKey,
  GhostRecording,
  GlobalEventState,
  LeaderboardEntry,
  LiveHudState,
  LiveWeatherForecast,
  PetKind,
  PlayerProgress,
  resolveWeatherForHour,
  RunHistoryEntry,
  RunProgressSample,
  sanitizeProgress,
  SNOW_TRAIL_CATALOG,
  SNOWMAN_CATALOG,
  SnowmanStyle,
  TruckColor,
  TutorialProgress,
  WeatherMode,
  WheelPrize,
  WINTER_FESTIVAL_EVENTS,
  WorldTheme,
} from './types/game';
import { hapticManager } from './utils/haptics';

const STORAGE_PROGRESS_KEY = 'snowdrift_lane_progress_v1';
const STORAGE_RUNS_KEY = 'snowdrift_lane_runs_v1';
const STORAGE_MISSIONS_KEY = 'snowdrift_lane_missions_v1';
const STORAGE_PENDING_SYNC_KEY = 'snowdrift_lane_pending_sync_v1';
const STORAGE_GHOSTS_KEY = 'snowdrift_lane_ghosts_v1';
const STORAGE_EVENT_PENDING_KEY = 'snowdrift_lane_event_pending_v1';
const STORAGE_EVENT_CONTRIBUTED_KEY = 'snowdrift_lane_event_contributed_v1';

function readStoredProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    return sanitizeProgress(JSON.parse(raw) as Partial<PlayerProgress>);
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

function readStoredRuns(): RunHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_RUNS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 60) : [];
  } catch {
    return [];
  }
}

function readStoredMissions(): DailyMission[] {
  const freshBoard = getDailyQuestBoard(getLocalDateKey());
  try {
    const raw = localStorage.getItem(STORAGE_MISSIONS_KEY);
    if (!raw) return freshBoard;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.day === new Date().toDateString() && Array.isArray(parsed.list)) {
      const byId = new Map<string, DailyMission>();
      for (const item of parsed.list as DailyMission[]) {
        if (item && typeof item.id === 'string') byId.set(item.id, item);
      }
      return freshBoard.map((q) => {
        const old = byId.get(q.id);
        if (!old) return q;
        return {
          ...q,
          progress: Math.min(q.target, Math.max(0, Number(old.progress) || 0)),
          claimed: Boolean(old.claimed),
        };
      });
    }
    return freshBoard;
  } catch {
    return freshBoard;
  }
}

function readStoredGhosts(): Record<string, GhostRecording> {
  try {
    const raw = localStorage.getItem(STORAGE_GHOSTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, GhostRecording>) : {};
  } catch {
    return {};
  }
}

function writeStoredGhosts(map: Record<string, GhostRecording>) {
  try {
    const keys = Object.keys(map);
    const trimmed: Record<string, GhostRecording> = {};
    keys.slice(-20).forEach((k) => {
      trimmed[k] = map[k];
    });
    localStorage.setItem(STORAGE_GHOSTS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

function readPendingEventSnow(): number {
  try {
    const raw = Number(localStorage.getItem(STORAGE_EVENT_PENDING_KEY) || '0');
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  } catch {
    return 0;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SnowplowEngine | null>(null);

  const [progress, setProgress] = useState<PlayerProgress>(() => readStoredProgress());
  const progressRef = useRef<PlayerProgress>(progress);
  progressRef.current = progress;

  const [runHistory, setRunHistory] = useState<RunHistoryEntry[]>(() => readStoredRuns());
  const [missions, setMissions] = useState<DailyMission[]>(() => readStoredMissions());
  const [screen, setScreen] = useState<GameScreen>('title');
  const screenRef = useRef<GameScreen>('title');
  screenRef.current = screen;

  const [activeTab, setActiveTab] = useState<DockTab>('none');
  const [hudHidden, setHudHidden] = useState(true);
  const [dockHidden, setDockHidden] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [hud, setHud] = useState<LiveHudState>({
    neighborhoodName: 'Frosted Hollow',
    seed: 'FROST-101',
    biome: 'dawn',
    clearedPct: 0,
    clearedCells: 0,
    totalCells: 1,
    runScore: 0,
    runSnowflakes: 0,
    combo: 1,
    comboTimerPct: 0,
    boostCharge: 1,
    isBoosting: false,
    feverMeter: 0,
    feverActive: false,
    feverTimeLeft: 0,
    cottagesLit: 0,
    totalCottages: 5,
    snowmenGreeted: 0,
    giftsOpenedInRun: 0,
    elapsedSec: 0,
    hasGhost: false,
    ghostBestSec: null,
    bestSeedDurationSec: null,
    streakMultiplier: progress.streakMultiplier,
    weather: {
      phase: 'morning',
      snowfallIntensity: 0.75,
      windX: 0.65,
      windZ: 0.35,
      gustStrength: 0.25,
    },
    climateEvent: 'none',
    climateTimeLeft: 0,
    weatherWarning: null,
    wildlifeBonusClaimed: 0,
    wildlifeTotal: 4,
    liveWeatherLabel: null,
    toastMessage: null,
    worldTheme: progress.worldTheme,
    heavyBlizzardMode: progress.heavyBlizzardMode,
    windAngleDeg: 28,
    windSpeedKmh: 12,
    comboDecayRatePerSec: 0.43,
    comboTrailMarkers: [],
    timeOfDay: 0.28,
    timeOfDayPct: 0,
    deepDriftSlowing: false,
    activeChallengeId: null,
    challengeFailed: false,
    challengeCompleted: false,
    spatial8dEnabled: progress.spatial8dEnabled,
    localSnowDepthCm: 24,
    localSnowCellsNearby: 18,
  });

  const [tutorial, setTutorial] = useState<TutorialProgress>({
    moved: false,
    clearedTen: false,
    reachedCombo3: false,
    litCottageOrBoosted: false,
  });

  const [user, setUser] = useState<User | null>(null);
  const userRef = useRef<User | null>(null);
  userRef.current = user;

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncing, setSyncing] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [dailyLeaderboard, setDailyLeaderboard] = useState<DailyLeaderboardEntry[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const resumeAfterSettingsRef = useRef(false);
  const [remoteGlobalEvent, setRemoteGlobalEvent] =
    useState<GlobalEventState>(DEFAULT_GLOBAL_EVENT);
  const [pendingEventSnow, setPendingEventSnow] = useState<number>(() =>
    readPendingEventSnow()
  );
  const pendingEventSnowRef = useRef<number>(pendingEventSnow);
  pendingEventSnowRef.current = pendingEventSnow;
  const ghostsRef = useRef<Record<string, GhostRecording>>(readStoredGhosts());
  const [streakJustClaimed, setStreakJustClaimed] = useState<number | null>(null);
  const streakAnimTimerRef = useRef<number | null>(null);
  const [dailyToast, setDailyToast] = useState<{ days: number; mult: number } | null>(null);
  const dailyToastTimerRef = useRef<number | null>(null);
  const [rewardedAdOpen, setRewardedAdOpen] = useState<'flakes' | 'surge' | null>(null);
  const [interstitialOpen, setInterstitialOpen] = useState(false);

  const [offlineReward, setOfflineReward] = useState<{
    minutes: number;
    flakes: number;
  } | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);
  const [liveWeather, setLiveWeather] = useState<LiveWeatherForecast | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [lastRunTimeline, setLastRunTimeline] = useState<RunProgressSample[]>([]);
  const lastDynamicClimateTriggerRef = useRef<{ ms: number; tier: number }>({ ms: 0, tier: 0 });
  const [achievementToast, setAchievementToast] = useState<AchievementToastData | null>(null);
  const achievementTimerRef = useRef<number | null>(null);
  const [celebrationBurst, setCelebrationBurst] = useState<{ key: number; label: string }>({
    key: 0,
    label: '',
  });
  const [fireworksEvent, setFireworksEvent] = useState<{ key: number; festivalName: string | null }>({
    key: 0,
    festivalName: null,
  });
  const lastFlakeMilestoneRef = useRef<number>(progress.snowflakes);
  const lastFireworkComboRef = useRef<number>(1);
  const prevComboForResetRef = useRef<number>(1);
  const comboResetTimerRef = useRef<number | null>(null);
  const [comboResetOops, setComboResetOops] = useState<number | null>(null);
  const liveWeatherRef = useRef<LiveWeatherForecast | null>(liveWeather);
  liveWeatherRef.current = liveWeather;

  const globalEvent: GlobalEventState = {
    ...remoteGlobalEvent,
    totalSnowCleared: remoteGlobalEvent.totalSnowCleared + pendingEventSnow,
  };

  const t = TRANSLATIONS[progress.language] || TRANSLATIONS.en;

  const showAchievementToast = useCallback((toast: AchievementToastData) => {
    setAchievementToast(toast);
    if (achievementTimerRef.current !== null) {
      clearTimeout(achievementTimerRef.current);
    }
    achievementTimerRef.current = window.setTimeout(() => {
      setAchievementToast(null);
    }, 4800);
  }, []);

  const triggerCelebrationBurst = useCallback((label: string) => {
    setCelebrationBurst((prev) => ({ key: prev.key + 1, label }));
  }, []);

  const triggerHolidayFireworks = useCallback((festivalName: string | null) => {
    setFireworksEvent((prev) => ({ key: prev.key + 1, festivalName }));
  }, []);

  const showDailyLoginToast = useCallback((days: number, mult: number) => {
    setDailyToast({ days, mult });
    if (dailyToastTimerRef.current !== null) {
      clearTimeout(dailyToastTimerRef.current);
    }
    dailyToastTimerRef.current = window.setTimeout(() => {
      setDailyToast(null);
    }, 4500);
  }, []);

  const syncAudioFromProgress = useCallback((next: PlayerProgress) => {
    cozyAudio.setMusicEnabled(next.musicEnabled);
    cozyAudio.setSfxEnabled(next.sfxEnabled);
    cozyAudio.setAmbientEnabled(next.ambientEnabled);
    cozyAudio.setWeatherAudioEnabled(next.weatherAudioEnabled);
    cozyAudio.setVolumeMixer(next.soundVolumes);
    cozyAudio.setWildlifeEnabled(next.wildlifeAudioEnabled);
    cozyAudio.setAmbientProfile(next.ambientProfile || 'balanced');
    cozyAudio.setRadioStation(next.radioStation);
    cozyAudio.setRadioPlaying(next.radioPlaying);
    cozyAudio.setSpatial8dEnabled(next.spatial8dEnabled);
    const phase = resolveWeatherForHour(next.weatherMode, new Date().getHours());
    cozyAudio.setWeatherMood(phase, next.heavyBlizzardMode, next.worldTheme);
  }, []);

  const commitProgress = useCallback(
    (updater: (prev: PlayerProgress) => PlayerProgress) => {
      setProgress((prev) => {
        const next = sanitizeProgress({
          ...updater(prev),
          lastActiveMs: Date.now(),
        });
        try {
          localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(next));
          localStorage.setItem(STORAGE_PENDING_SYNC_KEY, '1');
        } catch {
          // Ignore storage quota errors
        }
        engineRef.current?.updateProgress(next);
        syncAudioFromProgress(next);
        hapticManager.setIntensity(next.hapticIntensity);
        return next;
      });
    },
    [syncAudioFromProgress]
  );

  const updateMissions = useCallback(
    (updater: (prev: DailyMission[]) => DailyMission[]) => {
      setMissions((prev) => {
        const next = updater(prev);
        try {
          localStorage.setItem(
            STORAGE_MISSIONS_KEY,
            JSON.stringify({ day: new Date().toDateString(), list: next })
          );
        } catch {
          // Ignore
        }
        return next;
      });
    },
    []
  );

  // Daily Login Streak reconciliation & Offline progression calculation on mount
  useEffect(() => {
    const p = progressRef.current;
    hapticManager.setIntensity(p.hapticIntensity);
    const todayKey = getLocalDateKey();
    const yesterdayKey = getPreviousDateKey(todayKey);

    if (p.lastStreakDate !== todayKey) {
      const nextDays =
        p.lastStreakDate === yesterdayKey ? Math.min(3650, p.streakDays + 1) : 1;
      const nextMult = computeStreakMultiplier(nextDays);
      commitProgress((prev) => ({
        ...prev,
        streakDays: nextDays,
        lastStreakDate: todayKey,
        streakMultiplier: nextMult,
      }));
    }

    const elapsedMs = Date.now() - p.lastActiveMs;
    const elapsedMin = Math.floor(elapsedMs / 60000);
    if (elapsedMin >= 1 && p.crewLevel > 0) {
      const cappedMin = Math.min(480, elapsedMin);
      const earned = cappedMin * (2 + p.crewLevel * 3);
      setOfflineReward({ minutes: cappedMin, flakes: earned });
    }
    const interval = window.setInterval(() => {
      try {
        const latest = { ...progressRef.current, lastActiveMs: Date.now() };
        localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(latest));
      } catch {
        // Ignore
      }
    }, 15000);
    return () => {
      clearInterval(interval);
      if (streakAnimTimerRef.current !== null) {
        clearTimeout(streakAnimTimerRef.current);
      }
      if (dailyToastTimerRef.current !== null) {
        clearTimeout(dailyToastTimerRef.current);
      }
      if (achievementTimerRef.current !== null) {
        clearTimeout(achievementTimerRef.current);
      }
      if (comboResetTimerRef.current !== null) {
        clearTimeout(comboResetTimerRef.current);
      }
    };
  }, [commitProgress, showDailyLoginToast]);

  // Monitor Snowflake & High-Combo Fireworks Milestones
  useEffect(() => {
    const prevFlakes = lastFlakeMilestoneRef.current;
    const curFlakes = progress.snowflakes;
    const flakeMilestones = [1000, 5000, 10000, 25000, 50000];
    for (const ms of flakeMilestones) {
      if (prevFlakes < ms && curFlakes >= ms) {
        cozyAudio.playLevelMilestoneSound();
        showAchievementToast({
          id: `flakes_${ms}_${Date.now()}`,
          kind: 'flakes',
          title: `❄️ ${ms.toLocaleString()} Snowflakes Saved!`,
          subtitle: 'Cozy Workshop milestone unlocked',
        });
        break;
      }
    }
    lastFlakeMilestoneRef.current = curFlakes;
  }, [progress.snowflakes, showAchievementToast]);

  useEffect(() => {
    if (screen !== 'playing') {
      prevComboForResetRef.current = 1;
      return;
    }
    const prevCombo = prevComboForResetRef.current;
    if (prevCombo >= 4 && hud.combo === 1) {
      setComboResetOops(prevCombo);
      if (comboResetTimerRef.current !== null) {
        clearTimeout(comboResetTimerRef.current);
      }
      comboResetTimerRef.current = window.setTimeout(() => {
        setComboResetOops(null);
      }, 2200);
    }
    prevComboForResetRef.current = hud.combo;

    if (hud.combo < 5) {
      lastFireworkComboRef.current = 1;
      return;
    }
    if (
      (lastFireworkComboRef.current < 10 && hud.combo >= 10) ||
      (lastFireworkComboRef.current < 20 && hud.combo >= 20)
    ) {
      lastFireworkComboRef.current = hud.combo;
      triggerHolidayFireworks(`x${hud.combo} Combo Blaze!`);
    }
  }, [hud.combo, screen, triggerHolidayFireworks]);

  // Dynamic score/combo-driven sudden blizzard/wind shifts during active play
  useEffect(() => {
    if (screen !== 'playing') {
      lastDynamicClimateTriggerRef.current = { ms: 0, tier: 0 };
      return;
    }
    if (hud.runScore < 400) {
      lastDynamicClimateTriggerRef.current.tier = 0;
    }
    const now = Date.now();
    const state = lastDynamicClimateTriggerRef.current;
    if (now - state.ms < 28000 || hud.climateEvent !== 'none') return;

    const scoreThresholds = [3500, 9000, 18000];
    let hitTier = 0;
    for (let i = 0; i < scoreThresholds.length; i++) {
      if (hud.runScore >= scoreThresholds[i] && state.tier <= i) {
        hitTier = i + 1;
        break;
      }
    }
    if (hitTier > 0 || hud.combo >= 12) {
      state.ms = now;
      if (hitTier > 0) state.tier = hitTier;
      engineRef.current?.forceDynamicClimateEvent('blizzard', 12);
    }
  }, [hud.climateEvent, hud.combo, hud.runScore, screen]);

  const fetchLiveWeather = useCallback(async () => {
    const buildOfflineFallback = (): LiveWeatherForecast => {
      const month = new Date().getMonth();
      const winterPeak = month === 11 || month <= 2;
      return {
        region: 'Alpine Ridge',
        condition: winterPeak ? 'Crisp Morning Mist' : 'Tranquil Flurries',
        temperatureC: winterPeak ? -6 : -2,
        windKmh: 14,
        snowfallCmPerHr: winterPeak ? 2.1 : 1.2,
        intensityMult: winterPeak ? 1.1 : 0.9,
        windMult: 1.0,
        summary: 'Local seasonal alpine snowpack profile active.',
        sources: [],
        fetchedAtMs: Date.now(),
        isLive: false,
        weatherWarning: null,
      };
    };

    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const protocol = typeof window !== 'undefined' ? window.location.protocol : '';
    const isStaticHost =
      protocol === 'file:' ||
      host.endsWith('.github.io') ||
      host === 'appassets.androidplatform.net';

    if (isStaticHost || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      const fb = buildOfflineFallback();
      setLiveWeather(fb);
      engineRef.current?.setLiveWeatherForecast(fb);
      return;
    }
    setWeatherLoading(true);
    try {
      const res = await fetch('/api/weather-forecast');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as LiveWeatherForecast;
        setLiveWeather(data);
        engineRef.current?.setLiveWeatherForecast(data);
      } else {
        const fb = buildOfflineFallback();
        setLiveWeather(fb);
        engineRef.current?.setLiveWeatherForecast(fb);
      }
    } catch {
      const fb = buildOfflineFallback();
      setLiveWeather(fb);
      engineRef.current?.setLiveWeatherForecast(fb);
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLiveWeather();
    const id = window.setInterval(() => {
      void fetchLiveWeather();
    }, 10 * 60 * 1000);
    return () => clearInterval(id);
  }, [fetchLiveWeather]);

  const flushGlobalEventSnow = useCallback(async () => {
    const delta = pendingEventSnowRef.current;
    if (delta <= 0 || !userRef.current || !navigator.onLine) return;
    const batch = Math.min(25000, delta);
    const alreadyContributed =
      localStorage.getItem(STORAGE_EVENT_CONTRIBUTED_KEY) === '1';
    try {
      await contributeGlobalEvent(batch, !alreadyContributed);
      localStorage.setItem(STORAGE_EVENT_CONTRIBUTED_KEY, '1');
      setPendingEventSnow((prev) => {
        const rem = Math.max(0, prev - batch);
        try {
          localStorage.setItem(STORAGE_EVENT_PENDING_KEY, String(rem));
        } catch {
          // Ignore
        }
        return rem;
      });
    } catch {
      // Retain pending batch for retry
    }
  }, []);

  const performCloudSync = useCallback(async (uid: string, latestProgress: PlayerProgress) => {
    if (!navigator.onLine) return;
    setSyncing(true);
    try {
      await saveCloudProgress(uid, latestProgress);
      await syncLeaderboardEntry(uid, latestProgress);
      const todayKey = getLocalDateKey();
      if (latestProgress.dailyScoreDate === todayKey && latestProgress.dailyScoreTotal > 0) {
        await syncDailyLeaderboardEntry(uid, latestProgress, todayKey);
      }
      localStorage.removeItem(STORAGE_PENDING_SYNC_KEY);
    } catch {
      // Queued for retry when online
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (userRef.current) {
        void performCloudSync(userRef.current.uid, progressRef.current);
      }
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [performCloudSync]);

  // Firebase Auth & Real-Time Leaderboard subscriptions
  useEffect(() => {
    const unsubAuth = subscribeAuth(async (authUser) => {
      setUser(authUser);
      if (authUser && navigator.onLine) {
        try {
          const cloud = await loadCloudProgress(authUser.uid);
          const local = progressRef.current;
          if (cloud) {
            const mergedLastStreak =
              local.lastStreakDate >= (cloud.lastStreakDate || '')
                ? local.lastStreakDate
                : cloud.lastStreakDate || local.lastStreakDate;
            const mergedStreakDays = Math.max(local.streakDays, cloud.streakDays ?? 1);
            const merged = sanitizeProgress({
              ...local,
              ...cloud,
              snowflakes: Math.max(local.snowflakes, cloud.snowflakes ?? 0),
              totalSnowCleared: Math.max(local.totalSnowCleared, cloud.totalSnowCleared ?? 0),
              highScore: Math.max(local.highScore, cloud.highScore ?? 0),
              highestCombo: Math.max(local.highestCombo, cloud.highestCombo ?? 1),
              levelsCompleted: Math.max(local.levelsCompleted, cloud.levelsCompleted ?? 0),
              bladeLevel: Math.max(local.bladeLevel, cloud.bladeLevel ?? 1),
              speedLevel: Math.max(local.speedLevel, cloud.speedLevel ?? 1),
              comboLevel: Math.max(local.comboLevel, cloud.comboLevel ?? 1),
              magnetLevel: Math.max(local.magnetLevel, cloud.magnetLevel ?? 1),
              crewLevel: Math.max(local.crewLevel, cloud.crewLevel ?? 1),
              buddyLevel: Math.max(local.buddyLevel, cloud.buddyLevel ?? 1),
              giftsOpened: Math.max(local.giftsOpened, cloud.giftsOpened ?? 0),
              streakDays: mergedStreakDays,
              lastStreakDate: mergedLastStreak,
              streakClaimedDate:
                local.streakClaimedDate >= (cloud.streakClaimedDate || '')
                  ? local.streakClaimedDate
                  : cloud.streakClaimedDate || local.streakClaimedDate,
              streakMultiplier: computeStreakMultiplier(mergedStreakDays),
              unlockedSnowmen: Array.from(
                new Set([
                  ...local.unlockedSnowmen,
                  ...(Array.isArray(cloud.unlockedSnowmen) ? cloud.unlockedSnowmen : []),
                ])
              ),
              unlockedPets: Array.from(
                new Set([
                  ...local.unlockedPets,
                  ...(Array.isArray(cloud.unlockedPets) ? cloud.unlockedPets : []),
                ])
              ),
              claimedFestivalIds: Array.from(
                new Set([
                  ...local.claimedFestivalIds,
                  ...(Array.isArray(cloud.claimedFestivalIds) ? cloud.claimedFestivalIds : []),
                ])
              ),
              unlockedVariants: Array.from(
                new Set([
                  ...local.unlockedVariants,
                  ...(Array.isArray(cloud.unlockedVariants) ? cloud.unlockedVariants : []),
                ])
              ),
              unlockedSeeds: Array.from(
                new Set([
                  ...local.unlockedSeeds,
                  ...(Array.isArray(cloud.unlockedSeeds) ? cloud.unlockedSeeds : []),
                ])
              ),
              displayName:
                cloud.displayName || authUser.displayName?.slice(0, 40) || local.displayName,
            });
            commitProgress(() => merged);
            showDailyLoginToast(merged.streakDays, merged.streakMultiplier);
            await performCloudSync(authUser.uid, merged);
            void flushGlobalEventSnow();
          } else {
            const withName = sanitizeProgress({
              ...local,
              displayName:
                local.displayName === DEFAULT_PROGRESS.displayName && authUser.displayName
                  ? authUser.displayName.slice(0, 40)
                  : local.displayName,
            });
            commitProgress(() => withName);
            await performCloudSync(authUser.uid, withName);
          }
          const cloudRuns = await loadCloudRuns(authUser.uid);
          if (cloudRuns.length > 0) {
            setRunHistory((prev) => {
              const map = new Map<string, RunHistoryEntry>();
              [...prev, ...cloudRuns].forEach((r) => map.set(r.id, r));
              const combined = Array.from(map.values()).sort(
                (a, b) => b.createdAtMs - a.createdAtMs
              );
              try {
                localStorage.setItem(STORAGE_RUNS_KEY, JSON.stringify(combined.slice(0, 60)));
              } catch {
                // Ignore
              }
              return combined.slice(0, 60);
            });
          }
        } catch {
          // Offline or permission error handled safely
        }
      }
    });

    const unsubLb = subscribeLeaderboard(
      (entries) => setLeaderboard(entries),
      () => {}
    );

    const todayKey = getLocalDateKey();
    const unsubDailyLb = subscribeDailyLeaderboard(
      todayKey,
      (entries) => setDailyLeaderboard(entries),
      () => {}
    );

    const unsubGlobalEvent = subscribeGlobalEvent(
      (ev) => setRemoteGlobalEvent(ev),
      () => {}
    );

    return () => {
      unsubAuth();
      unsubLb();
      unsubDailyLb();
      unsubGlobalEvent();
    };
  }, [commitProgress, flushGlobalEventSnow, performCloudSync, showDailyLoginToast]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (
        userRef.current &&
        navigator.onLine &&
        localStorage.getItem(STORAGE_PENDING_SYNC_KEY) === '1'
      ) {
        void performCloudSync(userRef.current.uid, progressRef.current);
      }
      if (pendingEventSnowRef.current >= 15) {
        void flushGlobalEventSnow();
      }
    }, 15000);
    return () => clearInterval(id);
  }, [flushGlobalEventSnow, performCloudSync]);

  // Mount isolated Three.js Engine ONCE with WebGL resilience
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    let engine: SnowplowEngine;
    try {
      engine = new SnowplowEngine(mountEl, progressRef.current, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onSnowflakesEarned: (amount, clearedCount, isGoldFlake) => {
        if (isGoldFlake) {
          hapticManager.trigger('goldFlake', progressRef.current.hapticsEnabled);
        }
        commitProgress((prev) => ({
          ...prev,
          snowflakes: prev.snowflakes + amount,
          totalSnowCleared: prev.totalSnowCleared + clearedCount,
        }));
        if (clearedCount > 0) {
          setPendingEventSnow((prev) => {
            const next = prev + clearedCount;
            try {
              localStorage.setItem(STORAGE_EVENT_PENDING_KEY, String(next));
            } catch {
              // Ignore
            }
            return next;
          });
        }
      },
      onGiftOpened: () => {
        commitProgress((prev) => ({
          ...prev,
          giftsOpened: prev.giftsOpened + 1,
        }));
      },
      onPickupEvent: (kind) => {
        commitProgress((prev) => ({
          ...prev,
          cratesCollected: prev.cratesCollected + (kind === 'crate' ? 1 : 0),
          gatesPassed: prev.gatesPassed + (kind === 'gate' ? 1 : 0),
          rampsJumped: prev.rampsJumped + (kind === 'ramp' ? 1 : 0),
          bossesCleared: prev.bossesCleared + (kind === 'boss' ? 1 : 0),
          coinsCollected: prev.coinsCollected + (kind === 'coin' ? 1 : 0),
        }));
      },
      onMissionEvent: (evt) => {
        const volGain = evt.snowVolumeDelta ?? evt.snowDelta ?? 0;
        updateMissions((prev) =>
          prev.map((m) => {
            if (m.claimed) return m;
            let nextProgress = m.progress;
            if ((m.id === 'm_snow' || m.id === 'm_snow_deep') && volGain > 0) {
              nextProgress = Math.min(m.target, m.progress + volGain);
            } else if (m.id === 'm_combo' && evt.combo) {
              nextProgress = Math.min(m.target, Math.max(m.progress, evt.combo));
            } else if ((m.id === 'm_cottage' || m.id === 'm_cottage_warm') && evt.cottageLit) {
              nextProgress = Math.min(m.target, m.progress + 1);
            } else if (m.id === 'm_gift' && evt.giftOpened) {
              nextProgress = Math.min(m.target, m.progress + 1);
            }
            if (nextProgress >= m.target && m.progress < m.target) {
              hapticManager.trigger('missionClaim', progressRef.current.hapticsEnabled);
            }
            return nextProgress === m.progress ? m : { ...m, progress: nextProgress };
          })
        );
      },
      onTutorialUpdate: (patch) => {
        setTutorial((prev) => {
          const next = { ...prev, ...patch };
          if (
            next.moved &&
            next.clearedTen &&
            next.reachedCombo3 &&
            next.litCottageOrBoosted &&
            !progressRef.current.tutorialCompleted
          ) {
            commitProgress((p) => ({ ...p, tutorialCompleted: true }));
          }
          return next;
        });
      },
      onLevelComplete: (summary) => {
        const todayKey = getLocalDateKey();
        const estimatedFlakes = Math.max(50, Math.round(50 + summary.score / 25));
        const entry: RunHistoryEntry = {
          id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          neighborhoodName: summary.neighborhoodName,
          seed: summary.seed,
          biome: summary.biome,
          score: summary.score,
          snowClearedPct: summary.snowClearedPct,
          maxCombo: summary.maxCombo,
          durationSec: summary.durationSec,
          createdAtMs: Date.now(),
          avgSnowfallIntensity: Number(
            (
              progressRef.current.blizzardIntensity *
              (liveWeatherRef.current?.intensityMult || 1)
            ).toFixed(2)
          ),
          snowflakesEarned: estimatedFlakes,
        };
        setRunHistory((prev) => {
          const next = [entry, ...prev].slice(0, 60);
          try {
            localStorage.setItem(STORAGE_RUNS_KEY, JSON.stringify(next));
          } catch {
            // Ignore
          }
          return next;
        });

        const dailyForecast = getDailySeedForecast(todayKey);
        const qualifiesDailyBonus =
          summary.seed === dailyForecast.seed &&
          progressRef.current.dailyWeatherBonusDate !== todayKey;
        const dailyBonus = qualifiesDailyBonus ? dailyForecast.bonusFlakes : 0;

        const dailyChallenge = getDailyChallengeForDate(todayKey);
        const qualifiesChallenge =
          summary.challengeCompleted && summary.challengeId === dailyChallenge.id;
        const challengeBonus =
          qualifiesChallenge && progressRef.current.dailyChallengeDoneDate !== todayKey
            ? dailyChallenge.rewardFlakes
            : 0;
        const dailyPuzzle = getDailyPuzzleForDate(todayKey);
        const qualifiesPuzzle = summary.seed === dailyPuzzle.seed;
        const puzzleBonus =
          qualifiesPuzzle && progressRef.current.dailyPuzzleDoneDate !== todayKey
            ? dailyPuzzle.bonusFlakes
            : 0;
        const tomorrowKey = getLocalDateKey(new Date(Date.now() + 86400000));
        const nextCompletedCount = progressRef.current.levelsCompleted + 1;

        const LEVEL_MILESTONES = [1, 5, 10, 25, 50, 100];
        if (LEVEL_MILESTONES.includes(nextCompletedCount)) {
          cozyAudio.playLevelMilestoneSound();
          showAchievementToast({
            id: `lvl_${nextCompletedCount}_${Date.now()}`,
            kind: 'level',
            title: `🏆 ${nextCompletedCount} Neighborhood${nextCompletedCount > 1 ? 's' : ''} Cleared!`,
            subtitle: `${summary.neighborhoodName} sparkles clean`,
          });
        }

        const activeFestival = WINTER_FESTIVAL_EVENTS.find(
          (ev) => todayKey >= ev.startDate && todayKey <= ev.endDate
        );
        if (activeFestival) {
          const festLabel =
            (TRANSLATIONS[progressRef.current.language]?.[
              activeFestival.titleKey as keyof typeof TRANSLATIONS.en
            ] as string) || 'Winter Festival Clear!';
          triggerHolidayFireworks(festLabel);
        }

        commitProgress((prev) => {
          const isSameDay = prev.dailyScoreDate === todayKey;
          const nextDailyTotal = (isSameDay ? prev.dailyScoreTotal : 0) + Math.max(0, Math.floor(summary.score));
          const nextDailyBestRun = Math.max(
            isSameDay ? prev.dailyBestRunScore : 0,
            Math.max(0, Math.floor(summary.score))
          );
          const nextDailyRuns = (isSameDay ? prev.dailyRunsToday : 0) + 1;
          const nextDailyCombo = Math.max(
            isSameDay ? prev.dailyBestCombo : 1,
            Math.max(1, Math.floor(summary.maxCombo))
          );
          const earnedStars =
            summary.maxCombo >= 8 || summary.score >= 4000
              ? 3
              : summary.maxCombo >= 5
              ? 2
              : 1;
          const prevStars = prev.levelStars?.[summary.seed] ?? 0;
          const nextLevelStars =
            earnedStars > prevStars
              ? { ...prev.levelStars, [summary.seed]: earnedStars }
              : prev.levelStars;
          const updated: PlayerProgress = {
            ...prev,
            levelsCompleted: prev.levelsCompleted + 1,
            highScore: Math.max(prev.highScore, summary.score),
            highestCombo: Math.max(prev.highestCombo, summary.maxCombo),
            snowflakes: prev.snowflakes + 50 + dailyBonus + challengeBonus + puzzleBonus,
            dailyWeatherBonusDate: qualifiesDailyBonus ? todayKey : prev.dailyWeatherBonusDate,
            dailyChallengeDoneDate: qualifiesChallenge ? todayKey : prev.dailyChallengeDoneDate,
            dailyPuzzleDoneDate: qualifiesPuzzle ? todayKey : prev.dailyPuzzleDoneDate,
            tempCosmeticReward: qualifiesChallenge
              ? dailyChallenge.tempCosmetic
              : prev.tempCosmeticReward,
            tempCosmeticExpiresDate: qualifiesChallenge
              ? tomorrowKey
              : prev.tempCosmeticExpiresDate,
            unlockedSeeds: Array.from(new Set([...prev.unlockedSeeds, summary.seed])).slice(0, 24),
            levelStars: nextLevelStars,
            dailyScoreDate: todayKey,
            dailyScoreTotal: nextDailyTotal,
            dailyBestRunScore: nextDailyBestRun,
            dailyRunsToday: nextDailyRuns,
            dailyBestCombo: nextDailyCombo,
          };
          if (userRef.current && navigator.onLine) {
            void saveCloudProgress(userRef.current.uid, updated)
              .then(() => saveCloudRun(userRef.current!.uid, entry))
              .then(() => syncLeaderboardEntry(userRef.current!.uid, updated))
              .then(() => syncDailyLeaderboardEntry(userRef.current!.uid, updated, todayKey))
              .catch(() => {});
          }
          return updated;
        });

        // Asynchronous Racing Ghost: save personal best path for this seed
        const frames = engine.getRecordedFrames();
        if (frames.length >= 2) {
          const prevGhost = ghostsRef.current[summary.seed];
          const isBetter =
            !prevGhost ||
            summary.score > prevGhost.score ||
            (summary.score === prevGhost.score && summary.durationSec < prevGhost.durationSec);
          if (isBetter) {
            ghostsRef.current[summary.seed] = {
              seed: summary.seed,
              score: summary.score,
              durationSec: summary.durationSec,
              frames,
            };
            writeStoredGhosts(ghostsRef.current);
          }
        }

        void flushGlobalEventSnow();
        setLastRunTimeline(summary.clearedTimeline ?? []);
        setScreen('victory');
      },
      onTogglePause: () => {
        setScreen((prev) => {
          if (prev === 'playing') {
            engine.setMode('paused');
            return 'paused';
          }
          if (prev === 'paused') {
            engine.setMode('playing');
            return 'playing';
          }
          return prev;
        });
      },
    });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'Unable to start 3D graphics context.');
      return;
    }

    setWebglError(null);
    const initialGhost = ghostsRef.current['FROST-101'] ?? null;
    if (initialGhost) {
      engine.setGhostRecording(initialGhost);
    }

    engineRef.current = engine;
    syncAudioFromProgress(progressRef.current);
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [
    commitProgress,
    flushGlobalEventSnow,
    showAchievementToast,
    showDailyLoginToast,
    syncAudioFromProgress,
    triggerHolidayFireworks,
    updateMissions,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'KeyH') {
        setHudHidden((prev) => {
          const next = !prev;
          if (screenRef.current !== 'playing') {
            setDockHidden(next);
          } else {
            setDockHidden(true);
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const recordUnlockedSeed = useCallback(
    (seed: string) => {
      if (!progressRef.current.unlockedSeeds.includes(seed)) {
        commitProgress((p) => ({
          ...p,
          unlockedSeeds: Array.from(new Set([...p.unlockedSeeds, seed])).slice(0, 24),
        }));
      }
    },
    [commitProgress]
  );

  const handleStart = useCallback(() => {
    cozyAudio.unlock();
    cozyAudio.playUiClick();
    syncAudioFromProgress(progressRef.current);
    setActiveTab('none');
    setHudHidden(false);
    setDockHidden(true);
    setScreen('playing');
    engineRef.current?.setMode('playing');
  }, [syncAudioFromProgress]);

  const handleStartDailySeed = useCallback(
    (seed: string, weatherMode: WeatherMode) => {
      cozyAudio.unlock();
      cozyAudio.playUiClick();
      commitProgress((p) => ({
        ...p,
        weatherMode,
        unlockedSeeds: Array.from(new Set([...p.unlockedSeeds, seed])).slice(0, 24),
      }));
      const ghost = ghostsRef.current[seed] ?? null;
      setActiveTab('none');
      setHudHidden(false);
      setDockHidden(true);
      engineRef.current?.startChallenge(null);
      engineRef.current?.loadSeed(seed, ghost);
      engineRef.current?.setMode('playing');
      setScreen('playing');
    },
    [commitProgress]
  );

  const handleStartDailyChallenge = useCallback(
    (challenge: DailyChallengeDef) => {
      cozyAudio.unlock();
      cozyAudio.playUiClick();
      setActiveTab('none');
      setHudHidden(false);
      setDockHidden(true);
      commitProgress((p) => ({
        ...p,
        worldTheme: challenge.recommendedTheme,
        unlockedSeeds: Array.from(new Set([...p.unlockedSeeds, challenge.seed])).slice(0, 24),
      }));
      const ghost = ghostsRef.current[challenge.seed] ?? null;
      engineRef.current?.loadSeed(challenge.seed, ghost);
      engineRef.current?.startChallenge(challenge);
      engineRef.current?.setMode('playing');
      setScreen('playing');
    },
    [commitProgress]
  );

  const handleStartDailyPuzzle = useCallback(
    (puzzle: DailyPuzzleDef) => {
      cozyAudio.unlock();
      cozyAudio.playUiClick();
      setActiveTab('none');
      setHudHidden(false);
      setDockHidden(true);
      commitProgress((p) => ({
        ...p,
        worldTheme: puzzle.recommendedTheme,
        unlockedSeeds: Array.from(new Set([...p.unlockedSeeds, puzzle.seed])).slice(0, 24),
      }));
      const ghost = ghostsRef.current[puzzle.seed] ?? null;
      engineRef.current?.startChallenge(null);
      engineRef.current?.loadSeed(puzzle.seed, ghost);
      engineRef.current?.setMode('playing');
      setScreen('playing');
    },
    [commitProgress]
  );

  const handlePauseToggle = useCallback(() => {
    cozyAudio.unlock();
    cozyAudio.playUiClick();
    if (screenRef.current === 'playing') {
      engineRef.current?.setMode('paused');
      setScreen('paused');
    } else if (screenRef.current === 'paused') {
      engineRef.current?.setMode('playing');
      setScreen('playing');
    }
  }, []);

  const handleReturnToTitle = useCallback(() => {
    cozyAudio.unlock();
    cozyAudio.playUiClick();
    setActiveTab('none');
    setHudHidden(true);
    setDockHidden(true);
    engineRef.current?.setBoostHeld(false);
    engineRef.current?.setMode('title');
    setScreen('title');
  }, []);

  const handleNextNeighborhood = useCallback(() => {
    cozyAudio.playUiClick();
    const nextSeed = generateRandomSeed(progressRef.current.levelsCompleted + 1);
    recordUnlockedSeed(nextSeed);
    const ghost = ghostsRef.current[nextSeed] ?? null;
    setActiveTab('none');
    setHudHidden(false);
    setDockHidden(true);
    engineRef.current?.startChallenge(null);
    engineRef.current?.loadSeed(nextSeed, ghost);
    engineRef.current?.setMode('playing');
    setScreen('playing');
  }, [recordUnlockedSeed]);

  const handleReplaySeed = useCallback(
    (seedOverride?: string) => {
      cozyAudio.unlock();
      cozyAudio.playUiClick();
      const targetSeed = seedOverride || hud.seed;
      recordUnlockedSeed(targetSeed);
      const ghost = ghostsRef.current[targetSeed] ?? null;
      setActiveTab('none');
      setHudHidden(false);
      setDockHidden(true);
      engineRef.current?.startChallenge(null);
      engineRef.current?.loadSeed(targetSeed, ghost);
      engineRef.current?.setMode('playing');
      setScreen('playing');
    },
    [hud.seed, recordUnlockedSeed]
  );

  const handleClaimDailyStreak = useCallback(() => {
    cozyAudio.unlock();
    const todayKey = getLocalDateKey();
    if (progressRef.current.streakClaimedDate === todayKey) return;
    const reward = getDailyStreakReward(progressRef.current.streakDays);
    cozyAudio.playGiftOpen();
    commitProgress((prev) => ({
      ...prev,
      snowflakes: prev.snowflakes + reward,
      streakClaimedDate: todayKey,
    }));
    setStreakJustClaimed(reward);
    if (streakAnimTimerRef.current !== null) {
      clearTimeout(streakAnimTimerRef.current);
    }
    streakAnimTimerRef.current = window.setTimeout(() => {
      setStreakJustClaimed(null);
    }, 3200);
  }, [commitProgress]);

  const handleBuyOrEquipSnowman = useCallback(
    (style: SnowmanStyle) => {
      cozyAudio.unlock();
      const p = progressRef.current;
      if (p.unlockedSnowmen.includes(style)) {
        cozyAudio.playUiClick();
        commitProgress((prev) => ({ ...prev, equippedSnowman: style }));
        return;
      }
      const cat = SNOWMAN_CATALOG[style];
      if (!cat || p.snowflakes < cat.cost) return;
      cozyAudio.playUpgrade();
      commitProgress((prev) => ({
        ...prev,
        snowflakes: prev.snowflakes - cat.cost,
        unlockedSnowmen: Array.from(new Set([...prev.unlockedSnowmen, style])),
        equippedSnowman: style,
      }));
      triggerCelebrationBurst(`${cat.badge} Companion Unlocked!`);
    },
    [commitProgress, triggerCelebrationBurst]
  );

  const handleSelectOrBuyTrail = useCallback(
    (trailId: string) => {
      cozyAudio.unlock();
      const def = SNOW_TRAIL_CATALOG.find((item) => item.id === trailId);
      if (!def) {
        cozyAudio.playUiClick();
        commitProgress((prev) => ({ ...prev, snowTrail: trailId }));
        return;
      }
      const p = progressRef.current;
      const unlocked = def.cost === 0 || (p.unlockedTrails || []).includes(trailId);
      if (unlocked) {
        cozyAudio.playUiClick();
        commitProgress((prev) => ({ ...prev, snowTrail: trailId }));
        return;
      }
      if (p.snowflakes < def.cost) return;
      cozyAudio.playUpgrade();
      commitProgress((prev) => ({
        ...prev,
        snowflakes: prev.snowflakes - def.cost,
        unlockedTrails: Array.from(new Set([...(prev.unlockedTrails || ['classic_white']), trailId])),
        snowTrail: trailId,
      }));
      triggerCelebrationBurst(`${def.badge} ${def.label}`);
    },
    [commitProgress, triggerCelebrationBurst]
  );

  const handleBuyOrEquipPet = useCallback(
    (pet: PetKind) => {
      cozyAudio.unlock();
      if (pet === 'none') {
        cozyAudio.playUiClick();
        commitProgress((prev) => ({ ...prev, equippedPet: 'none' }));
        return;
      }
      const p = progressRef.current;
      if (p.unlockedPets.includes(pet)) {
        cozyAudio.playUiClick();
        commitProgress((prev) => ({ ...prev, equippedPet: pet }));
        return;
      }
      const cat = COZY_PET_CATALOG[pet];
      if (!cat || p.snowflakes < cat.cost) return;
      cozyAudio.playUpgrade();
      commitProgress((prev) => ({
        ...prev,
        snowflakes: prev.snowflakes - cat.cost,
        unlockedPets: Array.from(new Set([...prev.unlockedPets, pet])),
        equippedPet: pet,
      }));
    },
    [commitProgress]
  );

  const handleClaimFestivalReward = useCallback(
    (eventId: string) => {
      cozyAudio.unlock();
      const ev = WINTER_FESTIVAL_EVENTS.find((f) => f.id === eventId);
      if (!ev) return;
      const todayKey = getLocalDateKey();
      if (todayKey < ev.startDate) return;
      if (progressRef.current.claimedFestivalIds.includes(eventId)) return;
      cozyAudio.playGiftOpen();
      commitProgress((prev) => ({
        ...prev,
        snowflakes: prev.snowflakes + ev.rewardFlakes,
        claimedFestivalIds: Array.from(new Set([...prev.claimedFestivalIds, eventId])),
      }));
    },
    [commitProgress]
  );

  const handlePlayFestivalSeed = useCallback(
    (seed: string) => {
      cozyAudio.unlock();
      cozyAudio.playUiClick();
      setActiveTab('none');
      setHudHidden(false);
      setDockHidden(true);
      recordUnlockedSeed(seed);
      const ghost = ghostsRef.current[seed] ?? null;
      engineRef.current?.loadSeed(seed, ghost);
      engineRef.current?.setMode('playing');
      setScreen('playing');
    },
    [recordUnlockedSeed]
  );

  const handleBuyUpgrade = useCallback(
    (field: UpgradeField) => {
      cozyAudio.unlock();
      const currentLevel = progressRef.current[field];
      const cost = getUpgradeCost(field, currentLevel);
      if (currentLevel >= 10 || progressRef.current.snowflakes < cost) return;
      cozyAudio.playUpgrade();
      commitProgress((prev) => ({
        ...prev,
        snowflakes: prev.snowflakes - cost,
        [field]: prev[field] + 1,
      }));
    },
    [commitProgress]
  );

  const handleClaimMission = useCallback(
    (missionId: string) => {
      cozyAudio.unlock();
      const found = missions.find((m) => m.id === missionId);
      if (!found || found.claimed || found.progress < found.target) return;
      cozyAudio.playGiftOpen();
      hapticManager.trigger('missionClaim', progressRef.current.hapticsEnabled);
      updateMissions((prev) =>
        prev.map((m) => (m.id === missionId ? { ...m, claimed: true } : m))
      );
      commitProgress((prev) => ({
        ...prev,
        snowflakes: prev.snowflakes + found.reward,
      }));
      triggerCelebrationBurst(`+${found.reward} ❄️ Quest Cleared!`);
    },
    [commitProgress, missions, triggerCelebrationBurst, updateMissions]
  );

  const handleClaimQuestMasterBonus = useCallback(() => {
    const todayKey = getLocalDateKey();
    if (progressRef.current.dailyQuestBonusDate === todayKey) return;
    if (missions.length === 0 || !missions.every((m) => m.claimed)) return;
    cozyAudio.unlock();
    cozyAudio.playGiftOpen();
    hapticManager.trigger('missionClaim', progressRef.current.hapticsEnabled);
    commitProgress((prev) => ({
      ...prev,
      snowflakes: prev.snowflakes + DAILY_QUEST_MASTER_REWARD,
      dailyQuestBonusDate: todayKey,
    }));
    triggerCelebrationBurst(`+${DAILY_QUEST_MASTER_REWARD} ❄️ Master Chest!`);
  }, [commitProgress, missions, triggerCelebrationBurst]);

  const handleClaimAcademyBonus = useCallback(() => {
    if (progressRef.current.academyQuizDone) return;
    cozyAudio.unlock();
    cozyAudio.playGiftOpen();
    hapticManager.trigger('missionClaim', progressRef.current.hapticsEnabled);
    commitProgress((prev) => ({
      ...prev,
      snowflakes: prev.snowflakes + 100,
      academyQuizDone: true,
    }));
    triggerCelebrationBurst('+100 ❄️ Plow Academy Graduate!');
  }, [commitProgress, triggerCelebrationBurst]);

  const handleClaimAcademyMathBonus = useCallback(() => {
    const todayKey = getLocalDateKey();
    if (progressRef.current.academyMathSolvedDate === todayKey) return;
    cozyAudio.unlock();
    cozyAudio.playGiftOpen();
    hapticManager.trigger('missionClaim', progressRef.current.hapticsEnabled);
    commitProgress((prev) => ({
      ...prev,
      snowflakes: prev.snowflakes + 60,
      academyMathSolvedDate: todayKey,
    }));
    triggerCelebrationBurst('+60 ❄️ Snow-Lane Math Star!');
  }, [commitProgress, triggerCelebrationBurst]);

  const handleSpinWheel = useCallback(
    (prize: WheelPrize) => {
      const todayKey = getLocalDateKey();
      const yesterdayKey = getPreviousDateKey(todayKey);
      if (progressRef.current.lastWheelSpinDate === todayKey) return;
      cozyAudio.playGiftOpen();
      hapticManager.trigger('wheelSpin', progressRef.current.hapticsEnabled);
      commitProgress((prev) => {
        const nextSpinStreak =
          prev.lastSpinDate === todayKey
            ? prev.spinStreakDays
            : prev.lastSpinDate === yesterdayKey
            ? Math.min(3650, (prev.spinStreakDays || 0) + 1)
            : 1;
        const nextVariants =
          prize.type === 'variant' && prize.variant
            ? Array.from(new Set([...prev.unlockedVariants, prize.variant]))
            : prev.unlockedVariants;
        return {
          ...prev,
          snowflakes: prev.snowflakes + prize.flakes,
          lastWheelSpinDate: todayKey,
          lastSpinDate: todayKey,
          spinStreakDays: nextSpinStreak,
          unlockedVariants: nextVariants,
          activeVariant:
            prize.type === 'variant' && prize.variant ? prize.variant : prev.activeVariant,
        };
      });
    },
    [commitProgress]
  );

  const handleShare = useCallback(async () => {
    cozyAudio.playUiClick();
    const rank = getPlayerRank(progressRef.current.levelsCompleted, progressRef.current.highScore);
    const summaryText = `❄️ Snowdrift Lane (${rank.badge} ${rank.title})\n${hud.neighborhoodName} · ${hud.seed}\nScore: ${hud.runScore.toLocaleString()} | Cleared: ${Math.round(
      hud.clearedPct
    )}% | Max Combo: x${hud.combo}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Snowdrift Lane',
          text: summaryText,
        });
        return;
      } catch {
        // Fall back to clipboard copy
      }
    }

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedToast(true);
      window.setTimeout(() => setCopiedToast(false), 2400);
    } catch {
      // Ignore
    }
  }, [hud]);

  const handleExportJson = useCallback(() => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      progress: progressRef.current,
      runHistory,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `snowdrift-lane-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [runHistory]);

  const handleImportJson = useCallback(
    (raw: string) => {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.progress) {
          const clean = sanitizeProgress(parsed.progress);
          commitProgress(() => clean);
          if (Array.isArray(parsed.runHistory)) {
            setRunHistory(parsed.runHistory.slice(0, 60));
            localStorage.setItem(
              STORAGE_RUNS_KEY,
              JSON.stringify(parsed.runHistory.slice(0, 60))
            );
          }
          cozyAudio.playUpgrade();
        }
      } catch {
        // Ignore
      }
    },
    [commitProgress]
  );

  const handleRequestNotifications = useCallback(async () => {
    cozyAudio.unlock();
    cozyAudio.playUiClick();
    if (typeof Notification === 'undefined') {
      commitProgress((p) => ({ ...p, notificationsEnabled: !p.notificationsEnabled }));
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        commitProgress((p) => ({ ...p, notificationsEnabled: true }));
        new Notification('Snowdrift Lane', {
          body: t.weeklyChallengeDesc,
        });
      } else {
        commitProgress((p) => ({ ...p, notificationsEnabled: false }));
      }
    } catch {
      commitProgress((p) => ({ ...p, notificationsEnabled: !p.notificationsEnabled }));
    }
  }, [commitProgress, t.weeklyChallengeDesc]);

  const bestSeedDurationSec = useMemo(() => {
    let minSec: number | null = ghostsRef.current[hud.seed]?.durationSec
      ? Math.round(ghostsRef.current[hud.seed].durationSec)
      : null;
    for (const r of runHistory) {
      if (r.seed === hud.seed && r.durationSec > 0) {
        const d = Math.round(r.durationSec);
        minSec = minSec === null ? d : Math.min(minSec, d);
      }
    }
    return minSec ?? hud.bestSeedDurationSec;
  }, [hud.bestSeedDurationSec, hud.seed, runHistory]);

  const effectiveHud: LiveHudState = useMemo(
    () => ({ ...hud, bestSeedDurationSec }),
    [hud, bestSeedDurationSec]
  );

  const isHudVisible = screen === 'playing' || screen === 'paused' || screen === 'victory';

  // Perimeter heavy-blizzard frosted-glass vignette opacity (strictly edge-only, pointer-events-none, only during active play)
  const frostEdgeOpacity =
    screen !== 'playing'
      ? 0
      : effectiveHud.heavyBlizzardMode
      ? Math.min(
          0.26,
          0.1 +
            (effectiveHud.windSpeedKmh / 100) * 0.1 +
            (effectiveHud.weather.snowfallIntensity / 4) * 0.06
        )
      : effectiveHud.climateEvent === 'blizzard'
      ? 0.12
      : 0;

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Tier z-0: Isolated WebGL 3D Canvas Mount Container */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 w-full h-full pointer-events-auto"
      />

      {/* Tier z-[5]: Non-blocking Weather Edge Vignette (only during active play, never blocks clicks or center view) */}
      {frostEdgeOpacity > 0 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[5] pointer-events-none transition-opacity duration-500"
          style={{
            opacity: frostEdgeOpacity,
            background:
              'radial-gradient(circle at 50% 50%, rgba(224,242,254,0) 68%, rgba(186,230,253,0.28) 90%, rgba(224,242,254,0.48) 100%)',
          }}
        />
      )}

      {/* Fallback message only if WebGL initialization fails */}
      {webglError && (
        <div className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-slate-950/80 pointer-events-auto">
          <div className="max-w-md w-full rounded-2xl border-2 border-amber-400 bg-slate-900 text-slate-100 p-5 shadow-2xl space-y-2 text-center">
            <div className="font-display font-bold text-lg text-amber-300">
              3D Graphics Unavailable
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{webglError}</p>
          </div>
        </div>
      )}

      {/* Tier z-10: Active Screen UI (TitleOverlay on Home, GameHUD during Play) */}
      {screen === 'title' && (
        <TitleOverlay
          t={t}
          progress={progress}
          missions={missions}
          streakJustClaimed={streakJustClaimed}
          liveWeather={liveWeather}
          onClaimStreak={handleClaimDailyStreak}
          onStart={handleStart}
          onStartDailySeed={handleStartDailySeed}
          onChangeWorldTheme={(worldTheme: WorldTheme) => {
            cozyAudio.playUiClick();
            commitProgress((p) => ({ ...p, worldTheme }));
          }}
          onStartChallenge={handleStartDailyChallenge}
          onStartPuzzle={handleStartDailyPuzzle}
          onClaimAcademyBonus={handleClaimAcademyBonus}
          onClaimAcademyMathBonus={handleClaimAcademyMathBonus}
          onOpenSettings={() => {
            cozyAudio.unlock();
            cozyAudio.playUiClick();
            resumeAfterSettingsRef.current = false;
            setSettingsOpen(true);
          }}
          onToggleDark={() => commitProgress((p) => ({ ...p, darkMode: !p.darkMode }))}
          onToggleMusic={() => {
            cozyAudio.unlock();
            commitProgress((p) => ({ ...p, musicEnabled: !p.musicEnabled }));
          }}
          onChangeLang={(language) => commitProgress((p) => ({ ...p, language }))}
          onChangeWeather={(weatherMode: WeatherMode) =>
            commitProgress((p) => ({ ...p, weatherMode }))
          }
          onUpdateProgress={(patch) => commitProgress((p) => ({ ...p, ...patch }))}
        />
      )}

      {isHudVisible && (
        <GameHUD
          t={t}
          hud={effectiveHud}
          progress={progress}
          tutorial={tutorial}
          missions={missions}
          liveWeather={liveWeather}
          isPlaying={screen === 'playing'}
          hudHidden={hudHidden}
          onToggleHudHidden={() => {
            setHudHidden((prev) => {
              const next = !prev;
              if (screenRef.current !== 'playing') {
                setDockHidden(next);
              } else {
                setDockHidden(true);
              }
              return next;
            });
          }}
          onPause={handlePauseToggle}
          onOpenSettings={() => {
            cozyAudio.unlock();
            cozyAudio.playUiClick();
            if (screenRef.current === 'playing') {
              resumeAfterSettingsRef.current = true;
              engineRef.current?.setMode('paused');
            } else {
              resumeAfterSettingsRef.current = false;
            }
            setSettingsOpen(true);
          }}
          onBoost={() => {
            cozyAudio.unlock();
            engineRef.current?.triggerBoost();
          }}
          onBoostHoldChange={(held) => {
            if (held) cozyAudio.unlock();
            engineRef.current?.setBoostHeld(held);
          }}
          onJoystickMove={(nx, ny) => engineRef.current?.setTouchJoystick(nx, ny)}
          onZoom={(d) => engineRef.current?.adjustZoom(d)}
          onToggleDark={() => commitProgress((p) => ({ ...p, darkMode: !p.darkMode }))}
          onToggleMusic={() => {
            cozyAudio.unlock();
            commitProgress((p) => ({ ...p, musicEnabled: !p.musicEnabled }));
          }}
          onChangeLang={(language) => commitProgress((p) => ({ ...p, language }))}
          onChangeWeather={(weatherMode: WeatherMode) =>
            commitProgress((p) => ({ ...p, weatherMode }))
          }
          onChangeWorldTheme={(worldTheme: WorldTheme) => {
            cozyAudio.playUiClick();
            commitProgress((p) => ({ ...p, worldTheme }));
          }}
          onChangeIntensity={(blizzardIntensity: number) =>
            commitProgress((p) => ({ ...p, blizzardIntensity }))
          }
          onToggleHeavyBlizzard={() => {
            cozyAudio.unlock();
            cozyAudio.playUiClick();
            hapticManager.trigger('heavyToggle', progressRef.current.hapticsEnabled);
            commitProgress((p) => ({ ...p, heavyBlizzardMode: !p.heavyBlizzardMode }));
          }}
          onToggleAutoSteer={() => {
            cozyAudio.unlock();
            cozyAudio.playUiClick();
            commitProgress((p) => ({ ...p, autoSteerAssist: !p.autoSteerAssist }));
          }}
          onDismissTutorial={() =>
            commitProgress((p) => ({ ...p, tutorialCompleted: true }))
          }
        />
      )}

      {/* Tier z-20: Collapsible Bottom Dock & Modal Windows (only shown on Pause/Victory, never during active driving) */}
      {isHudVisible && screen !== 'playing' && (
        <Suspense fallback={null}>
          <LazyBottomDock
            t={t}
            progress={progress}
            currentSeed={effectiveHud.seed}
            weatherPhase={effectiveHud.weather.phase}
            missions={missions}
            globalEvent={globalEvent}
            activeTab={activeTab}
            dockHidden={dockHidden}
            user={user}
            isOnline={isOnline}
            syncing={syncing}
            leaderboard={leaderboard}
            dailyLeaderboard={dailyLeaderboard}
            runHistory={runHistory}
            liveWeather={liveWeather}
            weatherLoading={weatherLoading}
            windSpeedKmh={effectiveHud.windSpeedKmh}
            comboDecayRatePerSec={effectiveHud.comboDecayRatePerSec}
            onSetTab={(tab) => {
              cozyAudio.unlock();
              cozyAudio.playUiClick();
              if (tab === 'settings') {
                resumeAfterSettingsRef.current = screenRef.current === 'playing';
                if (screenRef.current === 'playing') {
                  engineRef.current?.setMode('paused');
                }
                setSettingsOpen(true);
                return;
              }
              setActiveTab(tab);
            }}
            onOpenSettings={() => {
              cozyAudio.unlock();
              cozyAudio.playUiClick();
              resumeAfterSettingsRef.current = screenRef.current === 'playing';
              if (screenRef.current === 'playing') {
                engineRef.current?.setMode('paused');
              }
              setSettingsOpen(true);
            }}
            onToggleDockHidden={() => setDockHidden((h) => !h)}
            onBuyUpgrade={handleBuyUpgrade}
            onBuyOrEquipSnowman={handleBuyOrEquipSnowman}
            onBuyOrEquipPet={handleBuyOrEquipPet}
            onClaimFestivalReward={handleClaimFestivalReward}
            onPlayFestivalSeed={handlePlayFestivalSeed}
            onStartDailyChallenge={handleStartDailyChallenge}
            onStartDailyPuzzle={handleStartDailyPuzzle}
            onOpenRewardedAd={(kind) => {
              cozyAudio.unlock();
              cozyAudio.playUiClick();
              setRewardedAdOpen(kind);
            }}
            onClaimMission={handleClaimMission}
            onClaimQuestMasterBonus={handleClaimQuestMasterBonus}
            onClaimAcademyBonus={handleClaimAcademyBonus}
            onClaimAcademyMathBonus={handleClaimAcademyMathBonus}
            onSelectColor={(truckColor: TruckColor) => {
              cozyAudio.playUiClick();
              commitProgress((p) => ({ ...p, truckColor }));
            }}
            onSpinWheel={handleSpinWheel}
            onRefreshLiveWeather={() => void fetchLiveWeather()}
            onUpdateProgress={(patch) => commitProgress((p) => ({ ...p, ...patch }))}
            onGoogleSignIn={() => {
              cozyAudio.unlock();
              void signInWithGoogle().catch(() => {});
            }}
            onGoogleSignOut={() => void signOutUser().catch(() => {})}
            onManualSync={() => {
              if (user) void performCloudSync(user.uid, progressRef.current);
            }}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onReplaySeed={(seed) => {
              setActiveTab('none');
              handleReplaySeed(seed);
            }}
            onSelectTrail={handleSelectOrBuyTrail}
            onUpdateSoundscape={(soundscape) => {
              commitProgress((p) => ({ ...p, soundscape }));
            }}
            onCaptureAvatar={(avatarDataUrl) => {
              cozyAudio.playUiClick();
              commitProgress((p) => ({ ...p, avatarDataUrl }));
            }}
            onRequestNotifications={handleRequestNotifications}
          />
        </Suspense>
      )}

      {(screen === 'paused' || screen === 'victory') && (
        <Suspense fallback={null}>
          <LazyPauseVictoryModal
            mode={screen}
            t={t}
            progress={progress}
            hud={effectiveHud}
            copiedToast={copiedToast}
            clearedTimeline={lastRunTimeline}
            onResume={handlePauseToggle}
            onMainMenu={handleReturnToTitle}
            onNextNeighborhood={handleNextNeighborhood}
            onReplaySeed={() => handleReplaySeed()}
            onFastTravelSeed={(seed) => {
              if (effectiveHud.runScore >= 500) {
                handleReplaySeed(seed);
              }
            }}
            onShare={handleShare}
            onOpenSettings={() => {
              cozyAudio.unlock();
              cozyAudio.playUiClick();
              resumeAfterSettingsRef.current = false;
              setSettingsOpen(true);
            }}
            onWatchRewardedAd={(kind) => setRewardedAdOpen(kind)}
          />
        </Suspense>
      )}

      {settingsOpen && (
        <Suspense fallback={null}>
          <LazySettingsModal
            t={t}
            progress={progress}
            user={user}
            onClose={() => {
              cozyAudio.playUiClick();
              setSettingsOpen(false);
              if (resumeAfterSettingsRef.current && screenRef.current === 'playing') {
                engineRef.current?.setMode('playing');
              }
              resumeAfterSettingsRef.current = false;
            }}
            onUpdateProgress={(patch) => commitProgress((p) => ({ ...p, ...patch }))}
            onUpdateSoundscape={(soundscape) =>
              commitProgress((p) => ({ ...p, soundscape }))
            }
            onRequestNotifications={handleRequestNotifications}
            onGoogleSignIn={() => {
              cozyAudio.unlock();
              void signInWithGoogle().catch(() => {});
            }}
            onGoogleSignOut={() => void signOutUser().catch(() => {})}
            onCaptureAvatar={(avatarDataUrl) => {
              cozyAudio.playUiClick();
              commitProgress((p) => ({ ...p, avatarDataUrl }));
            }}
          />
        </Suspense>
      )}

      {/* Non-blocking Corner Offline Crew Bonus Pill (hidden during active play) */}
      {offlineReward && screen !== 'playing' && (!hudHidden || screen === 'paused' || screen === 'victory') && (
        <div className="fixed top-14 right-3 z-30 pointer-events-auto max-w-[260px]">
          <div
            className={`px-3 py-2 rounded-2xl border-2 border-b-4 shadow-xl flex items-center gap-2 text-xs font-bold ${
              progress.darkMode
                ? 'bg-slate-950/95 border-sky-400 text-white'
                : 'bg-white/96 border-sky-500 text-slate-900'
            }`}
          >
            <span>❄️</span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-display">{t.welcomeBackTitle}</div>
              <div
                className={`text-[10px] font-mono-nums ${
                  progress.darkMode ? 'text-sky-300' : 'text-sky-800'
                }`}
              >
                +{offlineReward.flakes.toLocaleString()} ❄️ ({offlineReward.minutes}m)
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                cozyAudio.unlock();
                cozyAudio.playUpgrade();
                commitProgress((p) => ({
                  ...p,
                  snowflakes: p.snowflakes + offlineReward.flakes,
                }));
                setOfflineReward(null);
              }}
              className="shrink-0 px-2.5 py-1 rounded-xl bg-gradient-to-b from-[#ff8f85] to-[#e96a60] border border-[#b9453c] text-white text-[10px] font-bold cursor-pointer"
            >
              {t.claimReward}
            </button>
          </div>
        </div>
      )}

      {/* Tier z-30: Celebrations & Non-Blocking Toast Notifications (suppressed during active play for zero mid-screen text) */}
      {screen !== 'playing' && (
        <>
          <CelebrationParticles burstKey={celebrationBurst.key} label={celebrationBurst.label} />
          <HolidayFireworksOverlay
            triggerKey={fireworksEvent.key}
            festivalName={fireworksEvent.festivalName}
          />
        </>
      )}
      <AchievementToast
        toast={screen === 'playing' ? null : achievementToast}
        isDark={progress.darkMode}
        onDismiss={() => setAchievementToast(null)}
      />
      <WeatherAlertToast
        liveWeather={liveWeather}
        isDark={progress.darkMode}
        suppressed={screen === 'title' || screen === 'playing' || hudHidden}
      />

      {/* Subtle Combo Reset 'Oops!' Perimeter Notification (never shown during active play) */}
      {comboResetOops !== null && !hudHidden && screen !== 'playing' && (
        <div className="fixed top-14 left-2 sm:left-3 z-30 pointer-events-none">
          <div
            className={`px-3 py-1 rounded-xl border text-[11px] font-bold shadow-lg flex items-center gap-1.5 ${
              progress.darkMode
                ? 'bg-rose-950/95 border-rose-400 text-rose-100'
                : 'bg-rose-50/96 border-rose-500 text-rose-950'
            }`}
          >
            <span>😅</span>
            <span className="font-display">Oops!</span>
            <span className="font-mono-nums">x{comboResetOops} Combo Reset</span>
          </div>
        </div>
      )}

      {dailyToast && screen !== 'playing' && (
        <div className="fixed top-2 right-2 z-30 pointer-events-none max-w-[85vw]">
          <div
            className={`pointer-events-auto px-3.5 py-2 rounded-2xl border-2 border-b-4 flex items-center gap-2 text-xs font-bold shadow-xl ${
              progress.darkMode
                ? 'bg-slate-950/95 border-amber-400 text-amber-100'
                : 'bg-white/96 border-amber-500 text-slate-900'
            }`}
          >
            <Flame className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" />
            <span className="truncate">{t.dailyLoginToastTitle}</span>
            <span className="font-mono-nums px-2 py-0.5 rounded-lg bg-amber-400/25 text-amber-600 dark:text-amber-300 shrink-0">
              {dailyToast.days} {t.streakDaysUnit} · {dailyToast.mult}x ❄️
            </span>
            <Sparkles className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <button
              type="button"
              onClick={() => setDailyToast(null)}
              className="opacity-60 hover:opacity-100 cursor-pointer shrink-0"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Tier z-40: Priority Partner Ad Modals */}
      <AdMobRewardedModal
        open={rewardedAdOpen !== null}
        darkMode={progress.darkMode}
        rewardType={rewardedAdOpen || 'flakes'}
        onClose={() => setRewardedAdOpen(null)}
        onClaimReward={(kind) => {
          cozyAudio.unlock();
          cozyAudio.playGiftOpen();
          hapticManager.trigger('adReward', progressRef.current.hapticsEnabled);
          if (kind === 'flakes') {
            commitProgress((p) => ({
              ...p,
              snowflakes: p.snowflakes + 150,
              adsWatchedCount: p.adsWatchedCount + 1,
            }));
          } else {
            engineRef.current?.setAdBoostMultiplier(2, 60);
            commitProgress((p) => ({
              ...p,
              adsWatchedCount: p.adsWatchedCount + 1,
            }));
          }
          setRewardedAdOpen(null);
        }}
      />

      <AdMobInterstitialModal
        open={interstitialOpen && screen === 'victory'}
        darkMode={progress.darkMode}
        onClose={() => setInterstitialOpen(false)}
      />
    </div>
  );
}
