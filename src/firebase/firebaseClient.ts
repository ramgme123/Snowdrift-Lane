import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DailyLeaderboardEntry,
  GLOBAL_EVENT_GOAL,
  GLOBAL_EVENT_ID,
  GlobalEventState,
  LeaderboardEntry,
  PlayerProgress,
  RunHistoryEntry,
  sanitizeProgress,
  TruckColor,
} from '../types/game';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate connection to Firestore on boot
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore client is currently offline — local cache active.');
    }
  }
}
void testConnection();

export function subscribeAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function toSafeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

export async function loadCloudProgress(uid: string): Promise<Partial<PlayerProgress> | null> {
  const safeUid = toSafeId(uid);
  const path = `users/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return sanitizeProgress(data as Partial<PlayerProgress>);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('unavailable')) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudProgress(uid: string, progress: PlayerProgress): Promise<void> {
  const safeUid = toSafeId(uid);
  const path = `users/${safeUid}`;
  const clean = sanitizeProgress(progress);

  const mutableFields = {
    displayName: clean.displayName.slice(0, 40),
    snowflakes: clean.snowflakes,
    totalSnowCleared: clean.totalSnowCleared,
    highScore: clean.highScore,
    highestCombo: clean.highestCombo,
    levelsCompleted: clean.levelsCompleted,
    bladeLevel: clean.bladeLevel,
    speedLevel: clean.speedLevel,
    comboLevel: clean.comboLevel,
    magnetLevel: clean.magnetLevel,
    crewLevel: clean.crewLevel,
    buddyLevel: clean.buddyLevel,
    giftsOpened: clean.giftsOpened,
    weatherMode: clean.weatherMode,
    truckColor: clean.truckColor,
    language: clean.language,
    darkMode: clean.darkMode,
    lastActiveMs: clean.lastActiveMs,
    streakDays: clean.streakDays,
    lastStreakDate: clean.lastStreakDate,
    streakClaimedDate: clean.streakClaimedDate,
    streakMultiplier: clean.streakMultiplier,
    equippedSnowman: clean.equippedSnowman,
    unlockedSnowmen: clean.unlockedSnowmen,
    snowmanScarfColor: clean.snowmanScarfColor,
    equippedPet: clean.equippedPet,
    unlockedPets: clean.unlockedPets,
    petAccessoryColor: clean.petAccessoryColor,
    claimedFestivalIds: clean.claimedFestivalIds,
    ambientEnabled: clean.ambientEnabled,
    blizzardIntensity: clean.blizzardIntensity,
    lastWheelSpinDate: clean.lastWheelSpinDate,
    dailyWeatherBonusDate: clean.dailyWeatherBonusDate,
    activeVariant: clean.activeVariant,
    unlockedVariants: clean.unlockedVariants,
    unlockedSeeds: clean.unlockedSeeds,
    worldTheme: clean.worldTheme,
    heavyBlizzardMode: clean.heavyBlizzardMode,
    radioStation: clean.radioStation,
    radioPlaying: clean.radioPlaying,
    spatial8dEnabled: clean.spatial8dEnabled,
    dailyChallengeDoneDate: clean.dailyChallengeDoneDate,
    tempCosmeticReward: clean.tempCosmeticReward,
    tempCosmeticExpiresDate: clean.tempCosmeticExpiresDate,
    adsWatchedCount: clean.adsWatchedCount,
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'users', safeUid);
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: safeUid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutableFields);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('unavailable')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncLeaderboardEntry(uid: string, progress: PlayerProgress): Promise<void> {
  const safeUid = toSafeId(uid);
  const path = `leaderboard/${safeUid}`;
  const clean = sanitizeProgress(progress);

  const mutableFields = {
    displayName: clean.displayName.slice(0, 40),
    highScore: clean.highScore,
    totalSnowCleared: clean.totalSnowCleared,
    highestCombo: clean.highestCombo,
    levelsCompleted: clean.levelsCompleted,
    truckColor: clean.truckColor,
    isPublic: clean.isPublicLeaderboard,
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'leaderboard', safeUid);
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: safeUid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutableFields);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('unavailable')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudRun(uid: string, run: RunHistoryEntry): Promise<void> {
  const safeUid = toSafeId(uid);
  const safeRunId = toSafeId(run.id);
  const path = `users/${safeUid}/runs/${safeRunId}`;
  try {
    const userRef = doc(db, 'users', safeUid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) return;

    await setDoc(doc(db, 'users', safeUid, 'runs', safeRunId), {
      ownerId: safeUid,
      neighborhoodName: run.neighborhoodName.slice(0, 60) || 'Winter Lane',
      seed: run.seed.slice(0, 32) || 'WINTER-1',
      biome: run.biome,
      score: Math.max(0, Math.min(1_000_000_000, Math.floor(run.score))),
      snowClearedPct: Math.max(0, Math.min(100, Math.round(run.snowClearedPct))),
      maxCombo: Math.max(1, Math.min(1000, Math.floor(run.maxCombo))),
      durationSec: Math.max(0, Math.min(86400, Math.round(run.durationSec))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('unavailable')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadCloudRuns(uid: string): Promise<RunHistoryEntry[]> {
  const safeUid = toSafeId(uid);
  const path = `users/${safeUid}/runs`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'runs'),
      where('ownerId', '==', safeUid),
      limit(50)
    );
    const snap = await getDocs(q);
    const rows: RunHistoryEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const createdAtMs =
        d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
      rows.push({
        id: docSnap.id,
        neighborhoodName: String(d.neighborhoodName || 'Winter Lane'),
        seed: String(d.seed || 'WINTER'),
        biome: (d.biome as RunHistoryEntry['biome']) || 'dawn',
        score: Number(d.score || 0),
        snowClearedPct: Number(d.snowClearedPct || 0),
        maxCombo: Number(d.maxCombo || 1),
        durationSec: Number(d.durationSec || 0),
        createdAtMs,
      });
    });
    return rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('unavailable')) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void,
  onError?: (err: unknown) => void
) {
  const path = 'leaderboard';
  const q = query(
    collection(db, 'leaderboard'),
    where('isPublic', '==', true),
    limit(50)
  );

  return onSnapshot(
    q,
    (snap) => {
      const entries: LeaderboardEntry[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const updatedAtMs =
          d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : Date.now();
        entries.push({
          ownerId: String(d.ownerId || docSnap.id),
          displayName: String(d.displayName || 'CozyPlower'),
          highScore: Number(d.highScore || 0),
          totalSnowCleared: Number(d.totalSnowCleared || 0),
          highestCombo: Number(d.highestCombo || 1),
          levelsCompleted: Number(d.levelsCompleted || 0),
          truckColor: (d.truckColor as TruckColor) || 'coral',
          isPublic: Boolean(d.isPublic),
          updatedAtMs,
        });
      });
      entries.sort((a, b) => b.highScore - a.highScore);
      onData(entries);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error logged via handleFirestoreError
      }
    }
  );
}

function isValidDateKey(dk: string): boolean {
  return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dk);
}

export async function syncDailyLeaderboardEntry(
  uid: string,
  progress: PlayerProgress,
  dateKey: string
): Promise<void> {
  if (!isValidDateKey(dateKey)) return;
  const safeUid = toSafeId(uid);
  const clean = sanitizeProgress(progress);
  if (clean.dailyScoreDate !== dateKey || clean.dailyScoreTotal <= 0) return;

  const entryId = `${dateKey}_${safeUid}`;
  const path = `daily_leaderboard/${entryId}`;
  const displayName = (clean.displayName || 'CozyPlower').trim().slice(0, 40) || 'CozyPlower';

  try {
    const ref = doc(db, 'daily_leaderboard', entryId);
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: safeUid,
        dateKey,
        displayName,
        dailyScore: Math.max(0, Math.min(1_000_000_000, Math.floor(clean.dailyScoreTotal))),
        bestRunScore: Math.max(0, Math.min(1_000_000_000, Math.floor(clean.dailyBestRunScore))),
        runsToday: Math.max(1, Math.min(100_000, Math.floor(clean.dailyRunsToday || 1))),
        bestCombo: Math.max(1, Math.min(1000, Math.floor(clean.dailyBestCombo || 1))),
        truckColor: clean.truckColor,
        isPublic: clean.isPublicLeaderboard,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const cur = existingSnap.data();
      const nextDailyScore = Math.max(
        Number(cur.dailyScore || 0),
        Math.floor(clean.dailyScoreTotal)
      );
      const nextBestRun = Math.max(
        Number(cur.bestRunScore || 0),
        Math.floor(clean.dailyBestRunScore)
      );
      const nextRuns = Math.max(
        Number(cur.runsToday || 0),
        Math.floor(clean.dailyRunsToday || 1)
      );
      const nextBestCombo = Math.max(
        Number(cur.bestCombo || 1),
        Math.floor(clean.dailyBestCombo || 1)
      );
      await updateDoc(ref, {
        displayName,
        dailyScore: Math.min(1_000_000_000, nextDailyScore),
        bestRunScore: Math.min(1_000_000_000, nextBestRun),
        runsToday: Math.min(100_000, nextRuns),
        bestCombo: Math.min(1000, nextBestCombo),
        truckColor: clean.truckColor,
        isPublic: clean.isPublicLeaderboard,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('unavailable')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeDailyLeaderboard(
  dateKey: string,
  onData: (entries: DailyLeaderboardEntry[]) => void,
  onError?: (err: unknown) => void
) {
  if (!isValidDateKey(dateKey)) {
    onData([]);
    return () => {};
  }
  const path = 'daily_leaderboard';
  const q = query(
    collection(db, 'daily_leaderboard'),
    where('isPublic', '==', true),
    where('dateKey', '==', dateKey),
    limit(50)
  );

  return onSnapshot(
    q,
    (snap) => {
      const entries: DailyLeaderboardEntry[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const updatedAtMs =
          d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : Date.now();
        entries.push({
          ownerId: String(d.ownerId || docSnap.id),
          dateKey: String(d.dateKey || dateKey),
          displayName: String(d.displayName || 'CozyPlower'),
          dailyScore: Number(d.dailyScore || 0),
          bestRunScore: Number(d.bestRunScore || 0),
          runsToday: Number(d.runsToday || 0),
          bestCombo: Number(d.bestCombo || 1),
          truckColor: (d.truckColor as TruckColor) || 'coral',
          isPublic: Boolean(d.isPublic),
          updatedAtMs,
        });
      });
      entries.sort((a, b) => b.dailyScore - a.dailyScore || b.bestRunScore - a.bestRunScore);
      onData(entries);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error logged via handleFirestoreError
      }
    }
  );
}

export const DEFAULT_GLOBAL_EVENT: GlobalEventState = {
  eventId: GLOBAL_EVENT_ID,
  title: 'Global Winter Harvest',
  goalSnow: GLOBAL_EVENT_GOAL,
  totalSnowCleared: 1350,
  contributorsCount: 1,
  updatedAtMs: Date.now(),
};

export function subscribeGlobalEvent(
  onData: (ev: GlobalEventState) => void,
  onError?: (err: unknown) => void
) {
  const path = `events/${GLOBAL_EVENT_ID}`;
  const ref = doc(db, 'events', GLOBAL_EVENT_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData({ ...DEFAULT_GLOBAL_EVENT });
        return;
      }
      const d = snap.data();
      const updatedAtMs =
        d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : Date.now();
      onData({
        eventId: String(d.eventId || GLOBAL_EVENT_ID),
        title: String(d.title || 'Global Winter Harvest'),
        goalSnow: Number(d.goalSnow || GLOBAL_EVENT_GOAL),
        totalSnowCleared: Number(d.totalSnowCleared || 0),
        contributorsCount: Number(d.contributorsCount || 1),
        updatedAtMs,
      });
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function contributeGlobalEvent(
  snowDelta: number,
  isFirstContribution: boolean
): Promise<void> {
  const safeDelta = Math.max(1, Math.min(25000, Math.floor(snowDelta)));
  const path = `events/${GLOBAL_EVENT_ID}`;
  const ref = doc(db, 'events', GLOBAL_EVENT_ID);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        const seedTotal = Math.min(5000, 1350 + safeDelta);
        tx.set(ref, {
          eventId: GLOBAL_EVENT_ID,
          title: 'Global Winter Harvest',
          goalSnow: GLOBAL_EVENT_GOAL,
          totalSnowCleared: seedTotal,
          contributorsCount: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        const cur = snap.data();
        const nextTotal = Math.min(
          1_000_000_000,
          Number(cur.totalSnowCleared || 0) + safeDelta
        );
        const nextContributors = Math.min(
          100_000_000,
          Number(cur.contributorsCount || 0) + (isFirstContribution ? 1 : 0)
        );
        tx.update(ref, {
          totalSnowCleared: nextTotal,
          contributorsCount: nextContributors,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('unavailable')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
