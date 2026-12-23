import { HapticIntensity } from '../types/game';

export type HapticEventName =
  | 'snowBankImpact'
  | 'collectFlake'
  | 'goldFlake'
  | 'boostActivate'
  | 'comboMilestone'
  | 'cottageLit'
  | 'treeBump'
  | 'wildlife'
  | 'dailyReward'
  | 'missionClaim'
  | 'wheelSpin'
  | 'adReward'
  | 'heavyToggle'
  | 'cratePickup'
  | 'frozenPickup'
  | 'gatePass'
  | 'rampJump'
  | 'trophyUnlock';

const HAPTIC_PATTERNS: Record<HapticEventName, number | number[]> = {
  snowBankImpact: 14,
  collectFlake: 10,
  goldFlake: [14, 24, 28],
  boostActivate: [24, 18, 36],
  comboMilestone: [18, 30, 18, 30, 32],
  cottageLit: [15, 25, 20, 25, 40],
  treeBump: [35, 25, 20],
  wildlife: [12, 20, 16, 20, 22],
  dailyReward: [20, 30, 25, 30, 50],
  missionClaim: [16, 25, 34],
  wheelSpin: [10, 45, 12, 40, 14, 35, 28],
  adReward: [18, 22, 32, 22, 48],
  heavyToggle: [26, 20, 26],
  cratePickup: [18, 18, 34],
  frozenPickup: [14, 16, 22, 16, 38],
  gatePass: [14, 20, 28],
  rampJump: [24, 14, 20],
  trophyUnlock: [20, 28, 24, 28, 46],
};

const INTENSITY_MULTIPLIERS: Record<HapticIntensity, number> = {
  light: 0.55,
  medium: 1.0,
  heavy: 1.65,
};

function scaleDuration(ms: number, mult: number): number {
  return Math.max(6, Math.min(400, Math.round(ms * mult)));
}

class HapticFeedbackManager {
  private lastEventMs: Partial<Record<HapticEventName, number>> = {};
  private intensity: HapticIntensity = 'medium';

  public setIntensity(intensity: HapticIntensity) {
    if (intensity === 'light' || intensity === 'medium' || intensity === 'heavy') {
      this.intensity = intensity;
    }
  }

  public getIntensity(): HapticIntensity {
    return this.intensity;
  }

  public trigger(
    event: HapticEventName,
    enabled: boolean,
    minCooldownMs = 55,
    overrideIntensity?: HapticIntensity
  ) {
    if (!enabled) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastEventMs[event] ?? 0;
    if (now - prev < minCooldownMs) return;
    this.lastEventMs[event] = now;

    const level = overrideIntensity ?? this.intensity;
    const mult = INTENSITY_MULTIPLIERS[level] ?? 1.0;
    const rawPattern = HAPTIC_PATTERNS[event];
    const scaledPattern = Array.isArray(rawPattern)
      ? rawPattern.map((ms, idx) => (idx % 2 === 0 ? scaleDuration(ms, mult) : ms))
      : scaleDuration(rawPattern, mult);

    const nativeBridge = (
      window as unknown as { AndroidBridge?: { vibrate?: (ms: number) => void } }
    )?.AndroidBridge;
    if (nativeBridge && typeof nativeBridge.vibrate === 'function') {
      try {
        const ms = Array.isArray(scaledPattern)
          ? scaledPattern[0] ?? scaleDuration(24, mult)
          : scaledPattern;
        nativeBridge.vibrate(ms);
        return;
      } catch {
        // Fallback to standard browser Vibration API
      }
    }

    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(scaledPattern);
    } catch {
      // Safely ignore browsers or iframes blocking Vibration API
    }
  }
}

export const hapticManager = new HapticFeedbackManager();
