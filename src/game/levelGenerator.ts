import {
  BiomeType,
  getDailyPuzzleForDate,
  LayoutVariant,
  WINTER_FESTIVAL_EVENTS,
  WORLD_THEMES,
  WorldTheme,
} from '../types/game';

export interface SnowCell {
  id: number;
  gx: number;
  gz: number;
  x: number;
  z: number;
  depth: 1 | 2 | 3; // 1 = light powder, 2 = drift, 3 = deep drift
  cleared: boolean;
  cottageId: number | null;
  hasGoldenFlake: boolean;
  scaleY: number; // animated smoothly toward 0 when cleared
}

export interface CottageSpot {
  id: number;
  x: number;
  z: number;
  rotationY: number;
  roofColor: number;
  wallColor: number;
  lit: boolean;
  totalDrivewayCells: number;
  clearedDrivewayCells: number;
}

export interface SnowmanSpot {
  id: number;
  x: number;
  z: number;
  rotationY: number;
  scarfColor: number;
  greeted: boolean;
  waveAnim: number;
}

export interface CocoaSpot {
  id: number;
  x: number;
  z: number;
  rotationY: number;
  cooldownSec: number;
}

export interface LampSpot {
  x: number;
  z: number;
}

export interface TreeSpot {
  x: number;
  z: number;
  scale: number;
  tint: number;
  shakeTimer: number;
}

export interface GiftCrateSpot {
  id: number;
  x: number;
  z: number;
  opened: boolean;
  boxColor: number;
  ribbonColor: number;
}

export interface IcePatchSpot {
  id: number;
  x: number;
  z: number;
  radius: number;
  cooldownSec: number;
}

export interface HearthSpot {
  id: number;
  x: number;
  z: number;
  triggered: boolean;
}

export interface WildlifeSpot {
  id: number;
  kind: 'rabbit' | 'deer';
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  rotationY: number;
  phase: number;
  bonusClaimed: boolean;
  hopTimer: number;
}

export interface HeavyDriftSpot {
  id: number;
  x: number;
  z: number;
  radius: number;
  broken: boolean;
  maxStrength: number;
  strength: number;
  breakAnim: number;
}

export interface PowerCrateSpot {
  id: number;
  kind: 'turbo' | 'magnet' | 'wide' | 'frozen';
  x: number;
  z: number;
  collected: boolean;
  dropY?: number;
}

export interface SnowRampSpot {
  id: number;
  x: number;
  z: number;
  yaw: number;
  cooldownSec: number;
}

export interface BonusGateSpot {
  id: number;
  x: number;
  z: number;
  yaw: number;
  passed: boolean;
}

export interface BossDriftSpot {
  id: number;
  x: number;
  z: number;
  radius: number;
  maxHp: number;
  hp: number;
  defeated: boolean;
  hitCooldown: number;
}

export interface CoinSpot {
  id: number;
  x: number;
  z: number;
  collected: boolean;
  phase: number;
}

export interface GeneratedNeighborhood {
  seed: string;
  name: string;
  biome: BiomeType;
  layoutVariant: LayoutVariant;
  spawnX: number;
  spawnZ: number;
  spawnYaw: number;
  roadSet: Set<string>;
  cells: SnowCell[];
  cellMap: Map<string, SnowCell>;
  cottages: CottageSpot[];
  snowmen: SnowmanSpot[];
  cocoaStands: CocoaSpot[];
  lamps: LampSpot[];
  trees: TreeSpot[];
  gifts: GiftCrateSpot[];
  icePatches: IcePatchSpot[];
  hearths: HearthSpot[];
  wildlife: WildlifeSpot[];
  heavyDrifts: HeavyDriftSpot[];
  powerCrates: PowerCrateSpot[];
  snowRamps: SnowRampSpot[];
  bonusGates: BonusGateSpot[];
  bossDrifts: BossDriftSpot[];
  coins: CoinSpot[];
}

const ADJECTIVES = [
  'Frosted',
  'Peppermint',
  'Sugarplum',
  'Starlight',
  'Mistletoe',
  'Snowdrop',
  'Cinnamon',
  'Marshmallow',
  'Whispering',
  'Moonbeam',
];

const NOUNS = [
  'Hollow',
  'Lane',
  'Creek',
  'Meadow',
  'Crossing',
  'Commons',
  'Terrace',
  'Pines',
  'Harbor',
  'Ridge',
];

export function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seedStr: string): () => number {
  let a = hashSeed(seedStr) || 1337;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateRandomSeed(levelIndex: number): string {
  const words = ['SNOW', 'PINE', 'COCOA', 'FROST', 'DAWN', 'PLOW', 'STAR', 'MINT'];
  const w = words[levelIndex % words.length];
  const n = 100 + ((levelIndex * 73 + Math.floor(Math.random() * 899)) % 900);
  return `${w}-${n}`;
}

export function keyFor(gx: number, gz: number): string {
  return `${gx},${gz}`;
}

// Continuous smooth terrain height outside roads
export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist < 23) return 0;
  const edge = Math.min(1, (dist - 23) / 18);
  const hill =
    Math.sin(x * 0.085) * Math.cos(z * 0.085) * 1.4 +
    Math.sin((x + z) * 0.05) * 1.1 +
    1.1;
  return Math.max(0, edge * edge * hill);
}

function resolveLayoutVariant(seed: string): { variant: LayoutVariant; festivalName?: string } {
  const fest = WINTER_FESTIVAL_EVENTS.find((f) => f.seed === seed);
  if (fest) {
    return { variant: fest.layoutVariant };
  }
  if (seed.startsWith('FEST-')) {
    if (seed.includes('CANDY') || seed.includes('COCOA')) return { variant: 'spiral' };
    if (seed.includes('AURORA') || seed.includes('SOLSTICE')) return { variant: 'starlight' };
    return { variant: 'double_harbor' };
  }
  if (seed.startsWith('PUZZLE-')) {
    const rawDate = seed.slice(7);
    if (/^\d{8}$/.test(rawDate)) {
      const formatted = `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`;
      return { variant: getDailyPuzzleForDate(formatted).layoutVariant };
    }
    const h = hashSeed(seed) % 3;
    return {
      variant:
        h === 0 ? 'puzzle_labyrinth' : h === 1 ? 'puzzle_snowflake' : 'puzzle_switchback',
    };
  }
  return { variant: 'standard' };
}

export function generateNeighborhood(
  seed: string,
  preferredDarkMode: boolean,
  worldTheme: WorldTheme = 'winter'
): GeneratedNeighborhood {
  const rng = createRng(seed);
  const { variant: layoutVariant } = resolveLayoutVariant(seed);
  const themeDef = WORLD_THEMES[worldTheme] || WORLD_THEMES.winter;

  const adj = ADJECTIVES[Math.floor(rng() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(rng() * NOUNS.length)];
  const themePrefix =
    worldTheme === 'jungle'
      ? 'Emerald'
      : worldTheme === 'desert'
      ? 'Sunbeam'
      : worldTheme === 'ocean'
      ? 'Coral'
      : worldTheme === 'sakura'
      ? 'Sakura'
      : adj;
  const name =
    layoutVariant === 'spiral'
      ? `Peppermint ${noun}`
      : layoutVariant === 'starlight'
      ? `Starlight ${noun}`
      : layoutVariant === 'double_harbor'
      ? `Frost ${noun}`
      : layoutVariant === 'puzzle_labyrinth'
      ? `Frostgate Labyrinth`
      : layoutVariant === 'puzzle_snowflake'
      ? `Crystal Six-Spoke`
      : layoutVariant === 'puzzle_switchback'
      ? `Alpine Switchbacks`
      : `${themePrefix} ${noun}`;

  const biomes: BiomeType[] = preferredDarkMode ? ['twilight', 'frost'] : ['dawn', 'frost'];
  const biome = biomes[Math.floor(rng() * biomes.length)];

  const roadSet = new Set<string>();
  const cellMap = new Map<string, SnowCell>();
  const cells: SnowCell[] = [];

  const markRoad = (gx: number, gz: number, radius: number, cottageId: number | null = null) => {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        const cx = gx + dx;
        const cz = gz + dz;
        if (cx < -20 || cx > 20 || cz < -20 || cz > 20) continue;
        const k = keyFor(cx, cz);
        roadSet.add(k);
        if (!cellMap.has(k)) {
          const driftNoise = Math.sin(cx * 0.42 + rng() * 0.1) * Math.cos(cz * 0.37);
          const depth: 1 | 2 | 3 =
            driftNoise > 0.38 ? 3 : driftNoise > -0.15 ? 2 : 1;
          const cell: SnowCell = {
            id: cells.length,
            gx: cx,
            gz: cz,
            x: cx,
            z: cz,
            depth,
            cleared: false,
            cottageId,
            hasGoldenFlake: false,
            scaleY: 1,
          };
          cellMap.set(k, cell);
          cells.push(cell);
        } else if (cottageId !== null) {
          const existing = cellMap.get(k)!;
          if (existing.cottageId === null) {
            existing.cottageId = cottageId;
          }
        }
      }
    }
  };

  // Helper: carve a winding spline road between waypoints
  const carvePath = (pts: Array<[number, number]>, radius = 1) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 1.6));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = Math.round(x0 + (x1 - x0) * t);
        const pz = Math.round(z0 + (z1 - z0) * t);
        markRoad(px, pz, radius);
      }
    }
  };

  const offsetA = layoutVariant === 'standard' ? Math.round((rng() - 0.5) * 4) : 0;
  const offsetB = layoutVariant === 'standard' ? Math.round((rng() - 0.5) * 4) : 0;

  if (layoutVariant === 'spiral') {
    // Candy-Cane Spiral Winter Festival layout
    const spiralPts: Array<[number, number]> = [];
    const totalSteps = 34;
    for (let i = 0; i <= totalSteps; i++) {
      const t = i / totalSteps;
      const angle = t * Math.PI * 3.8;
      const rad = 2.5 + t * 11.8;
      spiralPts.push([Math.round(Math.cos(angle) * rad), Math.round(Math.sin(angle) * rad)]);
    }
    carvePath(spiralPts, 1);
    carvePath(
      [
        [-13, 0],
        [13, 0],
      ],
      1
    );
  } else if (layoutVariant === 'starlight') {
    // 5-Pointed Starlight Plaza Winter Festival layout
    const starPts: Array<[number, number]> = [];
    for (let i = 0; i <= 10; i++) {
      const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 14 : 6.2;
      starPts.push([Math.round(Math.cos(angle) * r), Math.round(Math.sin(angle) * r)]);
    }
    carvePath(starPts, 1);
    for (let k = 0; k < 5; k++) {
      const angle = (k / 5) * Math.PI * 2 - Math.PI / 2;
      carvePath(
        [
          [0, 0],
          [Math.round(Math.cos(angle) * 14), Math.round(Math.sin(angle) * 14)],
        ],
        1
      );
    }
  } else if (layoutVariant === 'double_harbor') {
    // Twin Figure-8 Harbor Rings Winter Festival layout
    const leftRing: Array<[number, number]> = [];
    const rightRing: Array<[number, number]> = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      leftRing.push([Math.round(-7 + Math.cos(a) * 6.5), Math.round(Math.sin(a) * 9.5)]);
      rightRing.push([Math.round(7 + Math.cos(a) * 6.5), Math.round(Math.sin(a) * 9.5)]);
    }
    carvePath(leftRing, 1);
    carvePath(rightRing, 1);
    carvePath(
      [
        [-7, -9],
        [7, -9],
      ],
      1
    );
    carvePath(
      [
        [-7, 9],
        [7, 9],
      ],
      1
    );
    carvePath(
      [
        [-13, 0],
        [13, 0],
      ],
      1
    );
  } else if (layoutVariant === 'puzzle_labyrinth') {
    // Daily Puzzle I: Concentric Frostgate Labyrinth with Alternating Cross-Gates
    const outerRing: Array<[number, number]> = [
      [-14, -14],
      [14, -14],
      [14, 14],
      [-14, 14],
      [-14, -14],
    ];
    const midRing: Array<[number, number]> = [
      [-8, -8],
      [8, -8],
      [8, 8],
      [-8, 8],
      [-8, -8],
    ];
    carvePath(outerRing, 1);
    carvePath(midRing, 1);
    carvePath([[-14, 0], [-8, 0]], 1);
    carvePath([[8, 0], [14, 0]], 1);
    carvePath([[0, -14], [0, -8]], 1);
    carvePath([[0, 8], [0, 14]], 1);
    carvePath([[-8, 0], [8, 0]], 1);
    carvePath([[0, -8], [0, 8]], 1);
    // Sculpt geometric drift height tiers (deep ridges on outer gates, light powder inside)
    for (const c of cells) {
      const cheb = Math.max(Math.abs(c.x), Math.abs(c.z));
      if (cheb >= 13) c.depth = 3;
      else if (cheb >= 7) c.depth = (Math.abs(c.x + c.z) % 2 === 0 ? 2 : 3) as 2 | 3;
      else c.depth = 1;
    }
  } else if (layoutVariant === 'puzzle_snowflake') {
    // Daily Puzzle II: Symmetric 6-Spoke Snowflake Lattice
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      carvePath(
        [
          [0, 0],
          [Math.round(Math.cos(ang) * 14), Math.round(Math.sin(ang) * 14)],
        ],
        1
      );
    }
    const innerHex: Array<[number, number]> = [];
    const outerHex: Array<[number, number]> = [];
    for (let k = 0; k <= 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      innerHex.push([Math.round(Math.cos(ang) * 6.5), Math.round(Math.sin(ang) * 6.5)]);
      outerHex.push([Math.round(Math.cos(ang) * 13), Math.round(Math.sin(ang) * 13)]);
    }
    carvePath(innerHex, 1);
    carvePath(outerHex, 1);
    for (const c of cells) {
      const d = Math.hypot(c.x, c.z);
      if (d > 11.5) c.depth = 3;
      else if (d > 5.2) c.depth = 2;
      else c.depth = 1;
    }
  } else if (layoutVariant === 'puzzle_switchback') {
    // Daily Puzzle III: Precision Serpentine Alpine Switchbacks
    const slalomPts: Array<[number, number]> = [
      [-13, -12],
      [13, -12],
      [13, -6],
      [-13, -6],
      [-13, 0],
      [13, 0],
      [13, 6],
      [-13, 6],
      [-13, 12],
      [13, 12],
    ];
    carvePath(slalomPts, 1);
    // Spine connector for smooth routing
    carvePath([[0, -12], [0, 12]], 1);
    for (const c of cells) {
      if (Math.abs(c.x) >= 11) c.depth = 3;
      else if (Math.abs(c.z) % 6 <= 1) c.depth = 2;
      else c.depth = 1;
    }
  } else {
    // Standard procedural loop + winding cross avenues
    const loopWaypoints: Array<[number, number]> = [
      [-12, -10 + offsetA],
      [0, -13 + offsetB],
      [12, -10],
      [13 + Math.round((rng() - 0.5) * 2), 1],
      [10, 12],
      [0, 13 + offsetA],
      [-11, 11],
      [-13, 0],
      [-12, -10 + offsetA],
    ];
    carvePath(loopWaypoints, 1);

    carvePath(
      [
        [-12, 0],
        [-2, offsetB],
        [13, 1],
      ],
      1
    );
    carvePath(
      [
        [0, -13],
        [offsetA, 0],
        [0, 13],
      ],
      1
    );
  }

  // Plaza circle
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      if (dx * dx + dz * dz <= 5) {
        markRoad(offsetA + dx, offsetB + dz, 0);
      }
    }
  }

  // 2. Place 5 cozy cottages with driveways connected to roads
  const roofPalette = themeDef.roofPalette;
  const wallPalette = themeDef.wallPalette;
  const candidateCottageSlots: Array<{ cx: number; cz: number; dx: number; dz: number; yaw: number }> = [
    { cx: -16, cz: -14, dx: -12, dz: -10, yaw: Math.PI * 0.25 },
    { cx: 16, cz: -14, dx: 12, dz: -10, yaw: -Math.PI * 0.25 },
    { cx: 17, cz: 14, dx: 11, dz: 10, yaw: -Math.PI * 0.75 },
    { cx: -16, cz: 14, dx: -11, dz: 10, yaw: Math.PI * 0.75 },
    { cx: 0, cz: -18, dx: 0, dz: -13, yaw: 0 },
    { cx: 0, cz: 18, dx: 0, dz: 13, yaw: Math.PI },
  ];

  const shuffled = [...candidateCottageSlots].sort(() => rng() - 0.5);
  const cottages: CottageSpot[] = [];

  for (let i = 0; i < 5 && i < shuffled.length; i++) {
    const slot = shuffled[i];
    const cottageId = i;
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const px = Math.round(slot.cx + (slot.dx - slot.cx) * t);
      const pz = Math.round(slot.cz + (slot.dz - slot.cz) * t);
      markRoad(px, pz, 1, cottageId);
    }
    const drivewayCount = cells.filter((c) => c.cottageId === cottageId).length;
    cottages.push({
      id: cottageId,
      x: slot.cx,
      z: slot.cz,
      rotationY: slot.yaw,
      roofColor: roofPalette[i % roofPalette.length],
      wallColor: wallPalette[i % wallPalette.length],
      lit: false,
      totalDrivewayCells: Math.max(1, drivewayCount),
      clearedDrivewayCells: 0,
    });
  }

  // 3. Place golden starlight snowflakes inside deep snowdrifts
  const deepCells = cells.filter((c) => c.depth >= 2);
  const isPuzzleLayout =
    layoutVariant === 'puzzle_labyrinth' ||
    layoutVariant === 'puzzle_snowflake' ||
    layoutVariant === 'puzzle_switchback';
  const targetGolden = isPuzzleLayout ? 10 : layoutVariant === 'standard' ? 5 : 7;
  let goldenPlaced = 0;
  for (let i = 0; i < deepCells.length * 2 && goldenPlaced < targetGolden; i++) {
    const pick = deepCells[Math.floor(rng() * deepCells.length)];
    if (pick && !pick.hasGoldenFlake && Math.hypot(pick.x - offsetA, pick.z - offsetB) > 5) {
      pick.hasGoldenFlake = true;
      goldenPlaced++;
    }
  }

  const isClearPropSpot = (x: number, z: number, minRoadDist = 2.1) => {
    const gx = Math.round(x);
    const gz = Math.round(z);
    for (let ox = -2; ox <= 2; ox++) {
      for (let oz = -2; oz <= 2; oz++) {
        if (Math.hypot(ox, oz) <= minRoadDist && roadSet.has(keyFor(gx + ox, gz + oz))) {
          return false;
        }
      }
    }
    for (const c of cottages) {
      if (Math.hypot(x - c.x, z - c.z) < 4.5) return false;
    }
    return true;
  };

  // 4. Place Waving Snowmen near yards & plaza edges
  const scarfColors = [0xf27d72, 0x6ec3b2, 0xb39ddb, 0xf5b963];
  const snowmen: SnowmanSpot[] = [];
  for (let attempt = 0; attempt < 90 && snowmen.length < 4; attempt++) {
    const x = (rng() - 0.5) * 30;
    const z = (rng() - 0.5) * 30;
    if (isClearPropSpot(x, z, 1.8) && snowmen.every((s) => Math.hypot(s.x - x, s.z - z) > 7)) {
      snowmen.push({
        id: snowmen.length,
        x,
        z,
        rotationY: rng() * Math.PI * 2,
        scarfColor: scarfColors[snowmen.length % scarfColors.length],
        greeted: false,
        waveAnim: 0,
      });
    }
  }

  // 5. Place Hot Cocoa Stand near town square
  const cocoaStands: CocoaSpot[] = [];
  for (let attempt = 0; attempt < 70 && cocoaStands.length < 2; attempt++) {
    const x = offsetA + (rng() - 0.5) * 16;
    const z = offsetB + (rng() - 0.5) * 16;
    if (
      isClearPropSpot(x, z, 1.9) &&
      snowmen.every((s) => Math.hypot(s.x - x, s.z - z) > 4) &&
      cocoaStands.every((c) => Math.hypot(c.x - x, c.z - z) > 10)
    ) {
      cocoaStands.push({
        id: cocoaStands.length,
        x,
        z,
        rotationY: rng() * Math.PI * 2,
        cooldownSec: 0,
      });
    }
  }

  // 6. Place Street Lamps around roads
  const lamps: LampSpot[] = [];
  for (let attempt = 0; attempt < 130 && lamps.length < 8; attempt++) {
    const x = Math.round((rng() - 0.5) * 30);
    const z = Math.round((rng() - 0.5) * 30);
    if (!roadSet.has(keyFor(x, z)) && isClearPropSpot(x, z, 0.9)) {
      const nearRoad =
        roadSet.has(keyFor(x + 2, z)) ||
        roadSet.has(keyFor(x - 2, z)) ||
        roadSet.has(keyFor(x, z + 2)) ||
        roadSet.has(keyFor(x, z - 2));
      if (nearRoad && lamps.every((l) => Math.hypot(l.x - x, l.z - z) > 7.5)) {
        lamps.push({ x, z });
      }
    }
  }

  // 7. Place Stylized Trees matching World Theme
  const treeTints = themeDef.foliageTints;
  const trees: TreeSpot[] = [];
  for (let i = 0; i < 240; i++) {
    const angle = rng() * Math.PI * 2;
    const isOuter = i >= 35;
    const radius = isOuter ? 23 + rng() * 34 : 5 + rng() * 17;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!isOuter && !isClearPropSpot(x, z, 2.5)) continue;
    if (!isOuter && snowmen.some((s) => Math.hypot(s.x - x, s.z - z) < 3)) continue;
    if (!isOuter && cocoaStands.some((c) => Math.hypot(c.x - x, c.z - z) < 3.5)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < (isOuter ? 2.6 : 3.2))) continue;
    trees.push({
      x,
      z,
      scale: 0.85 + rng() * 0.32,
      tint: treeTints[Math.floor(rng() * treeTints.length)],
      shakeTimer: 0,
    });
  }

  // 8. Place Mystery Gift Crates along roads (extra on festival layouts)
  const giftBoxes = [0xf48b82, 0x7fd1b9, 0xb5a6e8, 0xf5c97b];
  const giftRibbons = [0xfff5e4, 0xffe082, 0xf48b82, 0xffffff];
  const gifts: GiftCrateSpot[] = [];
  const targetGifts = layoutVariant === 'standard' ? 4 : 6;
  const roadOnlyCells = cells.filter(
    (c) => c.cottageId === null && Math.hypot(c.x - offsetA, c.z - offsetB) > 5
  );
  for (let i = 0; i < 60 && gifts.length < targetGifts && roadOnlyCells.length > 0; i++) {
    const pick = roadOnlyCells[Math.floor(rng() * roadOnlyCells.length)];
    if (gifts.every((g) => Math.hypot(g.x - pick.x, g.z - pick.z) > 6.5)) {
      gifts.push({
        id: gifts.length,
        x: pick.x,
        z: pick.z,
        opened: false,
        boxColor: giftBoxes[gifts.length % giftBoxes.length],
        ribbonColor: giftRibbons[gifts.length % giftRibbons.length],
      });
    }
  }

  // 9. Place Slippery Ice Patches
  const icePatches: IcePatchSpot[] = [];
  for (let i = 0; i < 45 && icePatches.length < 4 && roadOnlyCells.length > 0; i++) {
    const pick = roadOnlyCells[Math.floor(rng() * roadOnlyCells.length)];
    if (
      gifts.every((g) => Math.hypot(g.x - pick.x, g.z - pick.z) > 4) &&
      icePatches.every((ip) => Math.hypot(ip.x - pick.x, ip.z - pick.z) > 7.5)
    ) {
      icePatches.push({
        id: icePatches.length,
        x: pick.x,
        z: pick.z,
        radius: 1.55,
        cooldownSec: 0,
      });
    }
  }

  // 10. Place Cozy Hearth Braziers beside roads
  const hearths: HearthSpot[] = [];
  const targetHearths = layoutVariant === 'standard' ? 2 : 3;
  for (let attempt = 0; attempt < 110 && hearths.length < targetHearths; attempt++) {
    const x = (rng() - 0.5) * 26;
    const z = (rng() - 0.5) * 26;
    if (
      isClearPropSpot(x, z, 1.8) &&
      snowmen.every((s) => Math.hypot(s.x - x, s.z - z) > 4.5) &&
      cocoaStands.every((c) => Math.hypot(c.x - x, c.z - z) > 5) &&
      hearths.every((h) => Math.hypot(h.x - x, h.z - z) > 10)
    ) {
      hearths.push({
        id: hearths.length,
        x,
        z,
        triggered: false,
      });
    }
  }

  // 11. Place Perimeter Winter Wildlife (Rabbits & Deer)
  const wildlife: WildlifeSpot[] = [];
  for (let attempt = 0; attempt < 90 && wildlife.length < 4; attempt++) {
    const angle = rng() * Math.PI * 2;
    const rad = 16.5 + rng() * 6.5;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    if (
      isClearPropSpot(x, z, 2.6) &&
      wildlife.every((w) => Math.hypot(w.homeX - x, w.homeZ - z) > 10)
    ) {
      const kind: 'rabbit' | 'deer' = wildlife.length % 2 === 0 ? 'deer' : 'rabbit';
      wildlife.push({
        id: wildlife.length,
        kind,
        homeX: x,
        homeZ: z,
        x,
        z,
        rotationY: rng() * Math.PI * 2,
        phase: rng() * Math.PI * 2,
        bonusClaimed: false,
        hopTimer: 0,
      });
    }
  }

  // 12. Place Heavy Snowdrift Obstacle Mounds along roads (require holding Boost or Blade Lv.3+)
  const heavyDrifts: HeavyDriftSpot[] = [];
  const targetHeavyDrifts = layoutVariant === 'standard' ? 5 : 6;
  const deepRoadCells = roadOnlyCells.filter((c) => c.depth >= 2);
  const driftPool = deepRoadCells.length >= targetHeavyDrifts ? deepRoadCells : roadOnlyCells;
  for (let i = 0; i < 95 && heavyDrifts.length < targetHeavyDrifts && driftPool.length > 0; i++) {
    const pick = driftPool[Math.floor(rng() * driftPool.length)];
    if (
      Math.hypot(pick.x - offsetA, pick.z - offsetB) > 6.5 &&
      gifts.every((g) => Math.hypot(g.x - pick.x, g.z - pick.z) > 3.2) &&
      icePatches.every((ip) => Math.hypot(ip.x - pick.x, ip.z - pick.z) > 3.4) &&
      heavyDrifts.every((hd) => Math.hypot(hd.x - pick.x, hd.z - pick.z) > 5.6)
    ) {
      heavyDrifts.push({
        id: heavyDrifts.length,
        x: pick.x,
        z: pick.z,
        radius: 1.25,
        broken: false,
        maxStrength: 2,
        strength: 2,
        breakAnim: 0,
      });
    }
  }

  // 13. Place Power-Up Crates (Turbo, Magnet, Wide Blade, Frozen Speed)
  const powerCrates: PowerCrateSpot[] = [];
  const crateKinds: Array<'turbo' | 'magnet' | 'wide' | 'frozen'> = ['turbo', 'magnet', 'wide', 'frozen'];
  for (let i = 0; i < 95 && powerCrates.length < 4 && roadOnlyCells.length > 0; i++) {
    const pick = roadOnlyCells[Math.floor(rng() * roadOnlyCells.length)];
    if (
      Math.hypot(pick.x - offsetA, pick.z - offsetB) > 4.5 &&
      gifts.every((g) => Math.hypot(g.x - pick.x, g.z - pick.z) > 2.8) &&
      heavyDrifts.every((hd) => Math.hypot(hd.x - pick.x, hd.z - pick.z) > 3.0) &&
      powerCrates.every((pc) => Math.hypot(pc.x - pick.x, pc.z - pick.z) > 6.8)
    ) {
      powerCrates.push({
        id: powerCrates.length,
        kind: crateKinds[powerCrates.length % crateKinds.length],
        x: pick.x,
        z: pick.z,
        collected: false,
        dropY: 0,
      });
    }
  }

  // 14. Place Snow Ramps (airtime hop + sparks + bonus flakes)
  const snowRamps: SnowRampSpot[] = [];
  for (let i = 0; i < 95 && snowRamps.length < 2 && roadOnlyCells.length > 0; i++) {
    const pick = roadOnlyCells[Math.floor(rng() * roadOnlyCells.length)];
    const hasEW =
      roadSet.has(`${pick.gx + 1},${pick.gz}`) && roadSet.has(`${pick.gx - 1},${pick.gz}`);
    const hasNS =
      roadSet.has(`${pick.gx},${pick.gz + 1}`) && roadSet.has(`${pick.gx},${pick.gz - 1}`);
    if (!hasEW && !hasNS) continue;
    if (
      Math.hypot(pick.x - offsetA, pick.z - offsetB) > 5.5 &&
      gifts.every((g) => Math.hypot(g.x - pick.x, g.z - pick.z) > 2.8) &&
      heavyDrifts.every((hd) => Math.hypot(hd.x - pick.x, hd.z - pick.z) > 3.2) &&
      powerCrates.every((pc) => Math.hypot(pc.x - pick.x, pc.z - pick.z) > 3.2) &&
      snowRamps.every((sr) => Math.hypot(sr.x - pick.x, sr.z - pick.z) > 9.0)
    ) {
      snowRamps.push({
        id: snowRamps.length,
        x: pick.x,
        z: pick.z,
        yaw: hasEW ? Math.PI / 2 : 0,
        cooldownSec: 0,
      });
    }
  }

  // 15. Place Bonus Archway Gates (golden pillars granting score + combo bump)
  const bonusGates: BonusGateSpot[] = [];
  for (let i = 0; i < 95 && bonusGates.length < 2 && roadOnlyCells.length > 0; i++) {
    const pick = roadOnlyCells[Math.floor(rng() * roadOnlyCells.length)];
    const hasEW =
      roadSet.has(`${pick.gx + 1},${pick.gz}`) && roadSet.has(`${pick.gx - 1},${pick.gz}`);
    const hasNS =
      roadSet.has(`${pick.gx},${pick.gz + 1}`) && roadSet.has(`${pick.gx},${pick.gz - 1}`);
    if (!hasEW && !hasNS) continue;
    if (
      Math.hypot(pick.x - offsetA, pick.z - offsetB) > 5.5 &&
      heavyDrifts.every((hd) => Math.hypot(hd.x - pick.x, hd.z - pick.z) > 3.0) &&
      snowRamps.every((sr) => Math.hypot(sr.x - pick.x, sr.z - pick.z) > 4.5) &&
      bonusGates.every((bg) => Math.hypot(bg.x - pick.x, bg.z - pick.z) > 10.0)
    ) {
      bonusGates.push({
        id: bonusGates.length,
        x: pick.x,
        z: pick.z,
        yaw: hasEW ? Math.PI / 2 : 0,
        passed: false,
      });
    }
  }

  // 16. Place Giant Boss Snowdrifts (high-reward multi-hit snow crystal mounds)
  const bossDrifts: BossDriftSpot[] = [];
  for (let i = 0; i < 110 && bossDrifts.length < 2 && roadOnlyCells.length > 0; i++) {
    const pick = roadOnlyCells[Math.floor(rng() * roadOnlyCells.length)];
    if (
      Math.hypot(pick.x - offsetA, pick.z - offsetB) > 8.5 &&
      gifts.every((g) => Math.hypot(g.x - pick.x, g.z - pick.z) > 3.5) &&
      heavyDrifts.every((hd) => Math.hypot(hd.x - pick.x, hd.z - pick.z) > 4.2) &&
      powerCrates.every((pc) => Math.hypot(pc.x - pick.x, pc.z - pick.z) > 3.4) &&
      snowRamps.every((sr) => Math.hypot(sr.x - pick.x, sr.z - pick.z) > 3.8) &&
      bonusGates.every((bg) => Math.hypot(bg.x - pick.x, bg.z - pick.z) > 3.8) &&
      bossDrifts.every((bd) => Math.hypot(bd.x - pick.x, bd.z - pick.z) > 10.5)
    ) {
      bossDrifts.push({
        id: bossDrifts.length,
        x: pick.x,
        z: pick.z,
        radius: 1.75,
        maxHp: 3,
        hp: 3,
        defeated: false,
        hitCooldown: 0,
      });
    }
  }

  // 17. Place Coin Trails along scenic road cells & near objectives
  const coins: CoinSpot[] = [];
  const usedCoinKeys = new Set<string>();
  const addCoin = (x: number, z: number) => {
    const key = `${Math.round(x * 2)},${Math.round(z * 2)}`;
    if (usedCoinKeys.has(key)) return;
    if (Math.hypot(x - offsetA, z - offsetB) < 2.2) return;
    if (bossDrifts.some((bd) => Math.hypot(bd.x - x, bd.z - z) < 1.9)) return;
    usedCoinKeys.add(key);
    coins.push({
      id: coins.length,
      x,
      z,
      collected: false,
      phase: coins.length * 0.45,
    });
  };

  // Trail lines through bonus gates & snow ramps
  for (const bg of bonusGates) {
    const fx = Math.sin(bg.yaw);
    const fz = Math.cos(bg.yaw);
    for (let s = -2; s <= 2; s++) {
      addCoin(bg.x + fx * s * 1.35, bg.z + fz * s * 1.35);
    }
  }
  for (const sr of snowRamps) {
    const fx = Math.sin(sr.yaw);
    const fz = Math.cos(sr.yaw);
    for (let s = -1; s <= 2; s++) {
      if (s === 0) continue;
      addCoin(sr.x + fx * s * 1.45, sr.z + fz * s * 1.45);
    }
  }
  // Ring around remaining road spots for juicy combo chains
  const maxCoins = 26;
  for (let i = 0; i < roadOnlyCells.length && coins.length < maxCoins; i += Math.max(1, Math.floor(roadOnlyCells.length / 18))) {
    const cell = roadOnlyCells[i];
    if (coins.every((c) => Math.hypot(c.x - cell.x, c.z - cell.z) > 2.1)) {
      addCoin(cell.x, cell.z);
    }
  }

  return {
    seed,
    name,
    biome,
    layoutVariant,
    spawnX: offsetA,
    spawnZ: offsetB,
    spawnYaw: 0,
    roadSet,
    cells,
    cellMap,
    cottages,
    snowmen,
    cocoaStands,
    lamps,
    trees,
    gifts,
    icePatches,
    hearths,
    wildlife,
    heavyDrifts,
    powerCrates,
    snowRamps,
    bonusGates,
    bossDrifts,
    coins,
  };
}
