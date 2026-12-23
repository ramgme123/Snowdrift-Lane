import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { cozyAudio } from '../audio/cozyAudio';
import {
  ActiveWeatherState,
  ComboTrailMarker,
  COZY_PET_CATALOG,
  DailyChallengeDef,
  DynamicClimateEvent,
  getLocalDateKey,
  GhostFrame,
  GhostRecording,
  LiveHudState,
  LiveWeatherForecast,
  PlayerProgress,
  RadarData,
  resolveWeatherForHour,
  RunProgressSample,
  SNOW_TRAIL_CATALOG,
  SNOWMAN_CATALOG,
  TempCosmeticId,
  TRUCK_CHASSIS_CATALOG,
  TutorialProgress,
  WeatherPhase,
  WORLD_THEMES,
  WorldTheme,
} from '../types/game';
import { hapticManager } from '../utils/haptics';
import {
  GeneratedNeighborhood,
  generateNeighborhood,
  groundHeightAt,
  SnowCell,
} from './levelGenerator';
import {
  applyTempCosmeticOnTruck,
  applyTruckAppearance,
  applyTruckChassis,
  BuddyRefs,
  CompanionRefs,
  CottageRefs,
  CozyPetRefs,
  createBossSnowdriftModel,
  createCocoaStandModel,
  createCoinTokenModel,
  createCottageModel,
  createCozyPetModel,
  createGiftCrateModel,
  createGhostTruckModel,
  createHeavyDriftModel,
  createHearthModel,
  createIcePatchModel,
  createMiniBuddyModel,
  createObjectiveArrowModel,
  createRoadNormalTexture,
  createRoadTexture,
  createSnowBlockNormalTexture,
  createSnowBlockTexture,
  createSnowflakeSpriteTexture,
  createSnowGroundTexture,
  createSnowNormalTexture,
  createSnowRoughnessTexture,
  createSnowmanCompanionModel,
  createSnowmanModel,
  createSnowplowTruck,
  createSoftShadowTexture,
  createStreetLampModel,
  createWinterWildlifeModel,
  createPowerCrateModel,
  createSnowRampModel,
  createBonusGateModel,
  SnowmanRefs,
  TruckRefs,
  WildlifeRefs,
} from './models';

// Pre-allocated scratch math objects (zero GC in render loop)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();
const _colorB = new THREE.Color();
const _colorC = new THREE.Color();
const _targetBg = new THREE.Color();
const _targetFog = new THREE.Color();
const _upAxis = new THREE.Vector3(0, 1, 0);

function createSwirlFrostTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.35, 'rgba(214,242,255,0.48)');
    grad.addColorStop(0.72, 'rgba(147,213,255,0.18)');
    grad.addColorStop(1, 'rgba(147,213,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.52)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      const baseAngle = (arm / 3) * Math.PI * 2;
      for (let s = 0; s <= 18; s++) {
        const t = s / 18;
        const r = 8 + t * 44;
        const a = baseAngle + t * 2.15;
        const px = 64 + Math.cos(a) * r;
        const py = 64 + Math.sin(a) * r;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'snow' | 'gold' | 'smoke';
}

interface TrailSpark {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  colorHex: number;
}

interface SnowIndentation {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
  life: number;
  maxLife: number;
  depthScale: number;
}

interface DenseSnowPatch {
  active: boolean;
  wasZeroed?: boolean;
  x: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  deformAmount: number;
  clearedProgress: number;
  seedOffset: number;
}

interface PlowedGlowTile {
  active: boolean;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

interface SwirlFrostItem {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  spin: number;
  spinSpeed: number;
  life: number;
  maxLife: number;
  size: number;
  colorHex: number;
}

interface DiamondDustParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
  colorHex: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: LiveHudState) => void;
  onSnowflakesEarned: (amount: number, clearedCount: number, isGoldFlake?: boolean) => void;
  onGiftOpened: () => void;
  onMissionEvent: (evt: {
    snowDelta?: number;
    snowVolumeDelta?: number;
    combo?: number;
    cottageLit?: boolean;
    giftOpened?: boolean;
  }) => void;
  onTutorialUpdate: (tut: Partial<TutorialProgress>) => void;
  onLevelComplete: (summary: {
    neighborhoodName: string;
    seed: string;
    biome: GeneratedNeighborhood['biome'];
    score: number;
    snowClearedPct: number;
    maxCombo: number;
    durationSec: number;
    challengeCompleted: boolean;
    challengeId: DailyChallengeDef['id'] | null;
    clearedTimeline: RunProgressSample[];
  }) => void;
  onTogglePause: () => void;
  onPickupEvent?: (kind: 'crate' | 'gate' | 'ramp' | 'boss' | 'coin') => void;
}

const WEATHER_PROFILES: Record<
  WeatherPhase,
  {
    bg: number;
    keyColor: number;
    keyInt: number;
    hemiSky: number;
    hemiGround: number;
    hemiInt: number;
    rimColor: number;
    fogDensity: number;
    snowfallIntensity: number;
    windX: number;
    windZ: number;
    gustStrength: number;
    nightLights: boolean;
  }
> = {
  morning: {
    bg: 0xdcebf7,
    keyColor: 0xffe8c8,
    keyInt: 1.24,
    hemiSky: 0xdcf0ff,
    hemiGround: 0xd8cce6,
    hemiInt: 0.68,
    rimColor: 0xb8d4ff,
    fogDensity: 0.00032,
    snowfallIntensity: 0.75,
    windX: 0.65,
    windZ: 0.35,
    gustStrength: 0.25,
    nightLights: false,
  },
  flurry: {
    bg: 0xcfe4f5,
    keyColor: 0xf4f8ff,
    keyInt: 1.18,
    hemiSky: 0xc5e1fa,
    hemiGround: 0xcbd8eb,
    hemiInt: 0.7,
    rimColor: 0x9bd2ff,
    fogDensity: 0.00044,
    snowfallIntensity: 1.45,
    windX: 2.1,
    windZ: 1.15,
    gustStrength: 0.65,
    nightLights: false,
  },
  sunset: {
    bg: 0xf0d6e0,
    keyColor: 0xffc18f,
    keyInt: 1.22,
    hemiSky: 0xf7c5cb,
    hemiGround: 0xcbc0dc,
    hemiInt: 0.68,
    rimColor: 0xffd29d,
    fogDensity: 0.00038,
    snowfallIntensity: 0.95,
    windX: -1.1,
    windZ: 0.75,
    gustStrength: 0.4,
    nightLights: true,
  },
  aurora: {
    bg: 0x263861,
    keyColor: 0xd4e8ff,
    keyInt: 1.32,
    hemiSky: 0x8db6e8,
    hemiGround: 0x5c6e96,
    hemiInt: 0.88,
    rimColor: 0x6ee7b7,
    fogDensity: 0.00032,
    snowfallIntensity: 1.5,
    windX: 1.85,
    windZ: -1.25,
    gustStrength: 0.8,
    nightLights: true,
  },
  morning_fog: {
    bg: 0xdbe6ef,
    keyColor: 0xffe9c7,
    keyInt: 1.14,
    hemiSky: 0xdbe7f0,
    hemiGround: 0xc2d0db,
    hemiInt: 0.78,
    rimColor: 0xffe4b8,
    fogDensity: 0.0024,
    snowfallIntensity: 0.44,
    windX: 0.32,
    windZ: 0.2,
    gustStrength: 0.14,
    nightLights: false,
  },
};

export class SnowplowEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private outlineAlpha = 0;
  private bladeEngageTimer = 0;
  private bladePitch = 0;
  private bladeRoll = 0;
  private bladeVib = 0;
  private clearedTimeline: RunProgressSample[] = [];
  private timelineSampleAccum = 0;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private isSoftwareGl: boolean;
  private isMobileGpu =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  private lastResizeW = 0;
  private lastResizeH = 0;
  private lastResizePr = 0;
  private readonly crystalUniforms = {
    uCrystalTime: { value: 0 },
    uCrystalStrength: { value: 0.55 },
    uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
  };
  private clock = new THREE.Clock();
  private frameId = 0;
  private fencePollId = 0;
  private disposed = false;
  private contextLost = false;
  private resizeObserver: ResizeObserver | null = null;

  // Lighting
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  // Shared Textures
  private shadowTex: THREE.CanvasTexture;
  private snowTex: THREE.CanvasTexture;
  private snowNormalTex: THREE.DataTexture;
  private snowRoughnessTex: THREE.DataTexture;
  private snowBlockTex: THREE.CanvasTexture;
  private snowBlockNormalTex: THREE.DataTexture;
  private snowSpriteTex: THREE.CanvasTexture;
  private roadTex: THREE.CanvasTexture;
  private roadNormalTex: THREE.DataTexture;
  private swirlFrostTex: THREE.CanvasTexture;

  // Level container & objects
  private worldGroup = new THREE.Group();
  private terrainMat: THREE.MeshStandardMaterial;
  private terrainMesh: THREE.Mesh;
  private roadTileMat: THREE.MeshStandardMaterial | null = null;
  private neighborhood!: GeneratedNeighborhood;
  private snowInstanced: THREE.InstancedMesh | null = null;
  private goldenInstanced: THREE.InstancedMesh | null = null;
  private goldenCellIds: number[] = [];
  private treeTrunkInstanced: THREE.InstancedMesh | null = null;
  private treeTopAInstanced: THREE.InstancedMesh | null = null;
  private treeTopBInstanced: THREE.InstancedMesh | null = null;
  private cottageRefs: CottageRefs[] = [];
  private cottageNearbyCleared: number[] = [];
  private cottageNearbyTotals: number[] = [];
  private snowmanRefs: SnowmanRefs[] = [];
  private lampBulbMats: THREE.MeshStandardMaterial[] = [];
  private giftMeshes: THREE.Group[] = [];
  private hearthRefs: Array<{
    group: THREE.Group;
    flameMesh: THREE.Mesh;
    light: THREE.PointLight | null;
  }> = [];
  private wildlifeRefs: WildlifeRefs[] = [];
  private heavyDriftMeshes: Array<{ group: THREE.Group; ringMat: THREE.MeshBasicMaterial }> = [];
  private heavyDriftToastCooldown = 0;
  private powerCrateMeshes: Array<{
    group: THREE.Group;
    core: THREE.Group;
    ringMat: THREE.MeshBasicMaterial;
  }> = [];
  private snowRampMeshes: Array<{
    group: THREE.Group;
    chevronMat: THREE.MeshBasicMaterial;
  }> = [];
  private bonusGateMeshes: Array<{
    group: THREE.Group;
    barMat: THREE.MeshStandardMaterial;
    stripMat: THREE.MeshBasicMaterial;
  }> = [];
  private bossDriftMeshes: Array<{
    group: THREE.Group;
    mound: THREE.Group;
    ringMat: THREE.MeshBasicMaterial;
    crystalMat: THREE.MeshStandardMaterial;
  }> = [];
  private coinMeshes: THREE.Mesh[] = [];
  private coinChain = 0;
  private coinChainTimer = 0;
  private objectiveArrow: { group: THREE.Group; mat: THREE.MeshBasicMaterial };
  private turboBuffTimer = 0;
  private magnetBuffTimer = 0;
  private wideBladeBuffTimer = 0;
  private frozenBuffTimer = 0;
  private truckHopY = 0;
  private truckHopVy = 0;
  private sharpTurnDustAccum = 0;
  private sharpTurnCrystalAccum = 0;

  // Truck & physics state
  private truck: TruckRefs;
  private truckX = 0;
  private truckZ = 0;
  private truckYaw = 0;
  private truckSpeed = 0;
  private steerAngle = 0;
  private wheelSpin = 0;
  private iceSlideTimer = 0;

  // Autonomous SnowPup Mini-Plow Buddy
  private buddy: BuddyRefs;
  private buddyX = 2;
  private buddyZ = 2;
  private buddyYaw = 0;
  private buddyTargetCellId: number | null = null;

  // Snowman Companion & Cozy Pet
  private snowmanCompanion!: CompanionRefs;
  private snowmanX = -1.8;
  private snowmanZ = -1.2;
  private snowmanYaw = 0;
  private snowmanGenAccum = 0;
  private currentSnowmanKey = '';

  private cozyPet: CozyPetRefs | null = null;
  private petX = 1.8;
  private petZ = -1.2;
  private petYaw = 0;
  private currentPetKey = '';

  // Asynchronous Racing Ghost
  private ghostTruck: THREE.Group;
  private activeGhost: GhostRecording | null = null;
  private ghostCursor = 0;
  private recordedFrames: GhostFrame[] = [];
  private recordAccum = 0;

  // Camera tracking & shake
  private camTargetX = 0;
  private camTargetZ = 0;
  private camZoom = 1.0;
  private frustumSize = 18.5;
  private shakeIntensity = 0;
  private titleOrbitAngle = 0.65;

  // Dynamic Weather & Ambient Falling Snow
  private ambientSnowPoints: THREE.Points;
  private ambientSnowPositions: Float32Array;
  private readonly maxAmbientSnow = 720;
  private weatherState: ActiveWeatherState = {
    phase: 'morning',
    snowfallIntensity: 0.75,
    windX: 0.65,
    windZ: 0.35,
    gustStrength: 0.25,
  };
  private weatherCheckAccum = 0;

  // Pooled burst particles
  private burstInstanced: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private readonly maxParticles = 240;

  // Pooled Combo-Reactive Visual Trail Sparkles
  private trailInstanced: THREE.InstancedMesh;
  private trailSparks: TrailSpark[] = [];
  private readonly maxTrailSparks = 140;
  private trailEmitAccum = 0;

  // Transient packed snow indentation particles behind snowplow (lasting 3 seconds)
  private indentInstanced: THREE.InstancedMesh;
  private snowIndentations: SnowIndentation[] = [];
  private readonly maxIndentations = 100;
  private lastIndentPos = new THREE.Vector3(9999, 0, 9999);

  // Procedurally spawned temporary dense snow patches with subtle particle deformations
  private densePatchInstanced: THREE.InstancedMesh;
  private denseDeformParticlesInstanced: THREE.InstancedMesh;
  private densePatches: DenseSnowPatch[] = [];
  private readonly maxDensePatches = 10;
  private readonly lumpsPerPatch = 5;
  private readonly deformParticlesPerPatch = 10;
  private densePatchSpawnAccum = 2.5;
  private inDensePatch = false;

  // Luminous plowed-path wake glow tiles (enhanced by UnrealBloomPass)
  private plowedGlowInstanced: THREE.InstancedMesh;
  private plowedGlows: PlowedGlowTile[] = [];
  private readonly maxPlowedGlows = 160;
  private plowedGlowCursor = 0;

  // Dynamic swirling ground frost & sparkling diamond-dust snow crystals at boost/high-combo
  private swirlFrostInstanced: THREE.InstancedMesh;
  private swirlFrostItems: SwirlFrostItem[] = [];
  private readonly maxSwirlFrost = 64;
  private swirlFrostCursor = 0;
  private swirlFrostAccum = 0;

  private diamondDustInstanced: THREE.InstancedMesh;
  private diamondDustItems: DiamondDustParticle[] = [];
  private readonly maxDiamondDust = 180;
  private diamondDustCursor = 0;
  private diamondDustAccum = 0;

  // Persistent 3D combo-heat ground markers + 30s HUD trail telemetry
  private comboHeatInstanced: THREE.InstancedMesh;
  private readonly maxComboHeatMarkers = 180;
  private comboHeatCount = 0;
  private lastComboHeatPos = new THREE.Vector3(9999, 0, 9999);
  private comboTrailHistory: Array<{ x: number; z: number; combo: number; t: number }> = [];
  private proWindAccum = 0;

  // Input state
  private heldKeys = new Set<string>();
  private touchMoveVec = { x: 0, y: 0 };
  private boostQueued = false;
  private boostHeld = false;
  private holdBoostActive = false;

  // Simulation state
  private mode: 'title' | 'playing' | 'paused' | 'victory' = 'title';
  private progress: PlayerProgress;
  private callbacks: EngineCallbacks;

  // Dynamic Climate & Live Weather Modifiers
  private liveWeatherMod: { intensityMult: number; windMult: number; label: string | null } = {
    intensityMult: 1,
    windMult: 1,
    label: null,
  };
  private climateEvent: DynamicClimateEvent = 'none';
  private pendingClimateEvent: 'blizzard' | 'sunshine' | 'ice_storm' = 'blizzard';
  private climateTimer = 0;
  private climateCooldown = 18;
  private blizzardWarningBeeped = false;
  private rescuedCabinsInRun = 0;
  private sledRunTimer = 0;
  private sledRunTriggeredInRun = false;

  // Run telemetry & Daily Challenge / Ad Boost state
  private clearedCellsCount = 0;
  private runScore = 0;
  private runSnowflakes = 0;
  private combo = 1;
  private maxRunCombo = 1;
  private comboTimer = 0;
  private boostCharge = 1;
  private boostActiveTimer = 0;
  private feverMeter = 0;
  private feverActive = false;
  private feverTimer = 0;
  private giftsOpenedInRun = 0;
  private elapsedSec = 0;
  private hudSyncAccum = 0;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private smokeAccum = 0;
  private victoryTriggered = false;
  private pendingFlakeBank = 0;
  private pendingClearedBank = 0;
  private hasGoldPickupBank = false;
  private activeChallenge: DailyChallengeDef | null = null;
  private challengeFailed = false;
  private challengeCompleted = false;
  private adBoostMult = 1;
  private adBoostTimer = 0;
  private deepDriftSlowing = false;

  constructor(
    container: HTMLElement,
    initialProgress: PlayerProgress,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.progress = initialProgress;
    this.callbacks = callbacks;

    // 1. Renderer setup (create primary WebGL context first, inspect GPU renderer safely without throwaway contexts)
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
    } catch {
      this.renderer = new THREE.WebGLRenderer({
        antialias: false,
        preserveDrawingBuffer: false,
      });
    }

    this.isSoftwareGl = (() => {
      try {
        const gl = this.renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const initSharpness = this.progress.hdSharpness ?? 0.62;
    this.renderer.toneMappingExposure = 1.04 + (initSharpness - 0.5) * 0.14;
    this.crystalUniforms.uCrystalStrength.value = 0.24 + initSharpness * 0.54;
    const maxDpr = this.isMobileGpu ? 1.5 : 2.0;
    const initPr = this.isSoftwareGl
      ? 1
      : Number(Math.min(window.devicePixelRatio || 1, maxDpr).toFixed(2));
    this.renderer.setPixelRatio(initPr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const initW = Math.max(1, container.clientWidth || window.innerWidth);
    const initH = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(initW, initH, false);
    this.lastResizeW = initW;
    this.lastResizeH = initH;
    this.lastResizePr = initPr;
    const domEl = this.renderer.domElement;
    domEl.style.display = 'block';
    domEl.style.width = '100%';
    domEl.style.height = '100%';
    domEl.style.touchAction = 'none';
    domEl.style.userSelect = 'none';
    container.appendChild(domEl);

    // 3. Scene & Balanced Studio Environment (subtle IBL so all 6 themes & snow crystals sparkle vividly)
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    this.scene.background = new THREE.Color(0xbce0fb);
    this.scene.fog = new THREE.FogExp2(0xbce0fb, 0.00024);

    // 4. Isometric Orthographic Camera (tight near/far planes preserve 16/24-bit depth buffer crispness)
    const aspect = Math.max(0.45, initW / initH);
    const baseTitleFrustum = 19.5;
    const effFrustum = aspect < 1 ? baseTitleFrustum / Math.max(0.66, aspect * 1.04) : baseTitleFrustum;
    this.camera = new THREE.OrthographicCamera(
      (-effFrustum * aspect) / 2,
      (effFrustum * aspect) / 2,
      effFrustum / 2,
      -effFrustum / 2,
      2.0,
      140
    );
    this.camera.position.set(19, 16.5, 19);
    this.camera.lookAt(0, 0.4, 0);

    // 5. Three-Point Ultra-HD Lighting Rig (tight shadow frustum for crisp architectural & truck shadows)
    this.hemiLight = new THREE.HemisphereLight(0xd9ecff, 0xd8cce6, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe6c4, 1.32);
    this.keyLight.position.set(18, 28, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    const shadowRes = this.isMobileGpu ? 1024 : 2048;
    this.keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 68;
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.00028;
    this.keyLight.shadow.normalBias = 0.018;
    this.keyLight.shadow.radius = this.isMobileGpu ? 1.5 : 2.2;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0xb8d4ff, 0.48);
    this.rimLight.position.set(-18, 12, -16);
    this.scene.add(this.rimLight);

    // 6. Shared Procedural Textures (Sobel normals + trilinear mipmapped anisotropic filtering)
    const hwAniso = this.renderer.capabilities.getMaxAnisotropy();
    const maxAniso = this.isSoftwareGl
      ? 1
      : Math.max(1, Math.min(hwAniso || 4, this.isMobileGpu ? 8 : 16));
    this.shadowTex = createSoftShadowTexture();
    this.snowTex = this.configureAnisotropicTexture(createSnowGroundTexture(maxAniso), maxAniso);
    this.snowNormalTex = this.configureAnisotropicTexture(createSnowNormalTexture(maxAniso), maxAniso);
    this.snowRoughnessTex = this.configureAnisotropicTexture(createSnowRoughnessTexture(maxAniso), maxAniso);
    this.snowBlockTex = this.configureAnisotropicTexture(createSnowBlockTexture(maxAniso), maxAniso);
    this.snowBlockNormalTex = this.configureAnisotropicTexture(createSnowBlockNormalTexture(maxAniso), maxAniso);
    this.snowSpriteTex = createSnowflakeSpriteTexture();
    this.roadTex = this.configureAnisotropicTexture(createRoadTexture(maxAniso), maxAniso);
    this.roadNormalTex = this.configureAnisotropicTexture(createRoadNormalTexture(maxAniso), maxAniso);
    this.swirlFrostTex = createSwirlFrostTexture();

    // 7. Continuous Rolling Winter Terrain (polygonOffset keeps terrain cleanly beneath road tiles)
    const terrainGeo = new THREE.PlaneGeometry(140, 140, 56, 56);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      posAttr.setY(i, groundHeightAt(vx, vz));
    }
    terrainGeo.computeVertexNormals();
    const initialTheme = WORLD_THEMES[this.progress.worldTheme] || WORLD_THEMES.winter;
    const terrainNormalScale = 0.5 + initSharpness * 0.3;
    this.terrainMat = new THREE.MeshStandardMaterial({
      color: initialTheme.terrainHex,
      map: this.snowTex,
      normalMap: this.snowNormalTex,
      normalScale: new THREE.Vector2(terrainNormalScale, terrainNormalScale),
      roughnessMap: this.snowRoughnessTex,
      roughness: 0.86,
      metalness: 0.04,
      envMapIntensity: 0.32,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    this.applySnowCrystalSparkleShader(this.terrainMat);
    this.terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);

    // 8. World Group, Player Truck & Mini Buddy
    this.scene.add(this.worldGroup);
    this.truck = createSnowplowTruck(
      this.progress.truckColor,
      this.shadowTex,
      this.isSoftwareGl
    );
    applyTruckAppearance(this.truck, this.progress.truckColor, this.progress.activeVariant);
    applyTruckChassis(this.truck, this.progress.equippedChassis);
    applyTempCosmeticOnTruck(this.truck, this.getActiveTempCosmetic());
    this.scene.add(this.truck.group);

    this.objectiveArrow = createObjectiveArrowModel();
    this.scene.add(this.objectiveArrow.group);

    this.buddy = createMiniBuddyModel(this.shadowTex);
    this.buddy.group.visible = this.progress.buddyLevel > 0;
    this.scene.add(this.buddy.group);

    this.ghostTruck = createGhostTruckModel(this.shadowTex);
    this.ghostTruck.visible = false;
    this.scene.add(this.ghostTruck);

    this.rebuildCompanionsIfNeeded();
    this.syncTruckUpgrades();

    // 9. Ambient Falling Snowflakes (dynamic count via drawRange)
    this.ambientSnowPositions = new Float32Array(this.maxAmbientSnow * 3);
    for (let i = 0; i < this.maxAmbientSnow; i++) {
      this.ambientSnowPositions[i * 3] = (Math.random() - 0.5) * 58;
      this.ambientSnowPositions[i * 3 + 1] = Math.random() * 19;
      this.ambientSnowPositions[i * 3 + 2] = (Math.random() - 0.5) * 58;
    }
    const snowPtGeo = new THREE.BufferGeometry();
    snowPtGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.ambientSnowPositions, 3)
    );
    const snowPtMat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: this.snowSpriteTex,
      size: 3.0,
      transparent: true,
      opacity: 0.55,
      alphaTest: 0.05,
      sizeAttenuation: false,
      depthWrite: false,
    });
    this.ambientSnowPoints = new THREE.Points(snowPtGeo, snowPtMat);
    this.scene.add(this.ambientSnowPoints);

    // 10. Pooled Burst Particles
    const puffGeo = new THREE.IcosahedronGeometry(0.18, 1);
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.6,
      metalness: 0.05,
    });
    this.burstInstanced = new THREE.InstancedMesh(
      puffGeo,
      puffMat,
      this.maxParticles
    );
    this.burstInstanced.frustumCulled = false;
    this.burstInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        kind: 'snow',
      });
      _pos.set(0, -30, 0);
      _scale.set(0, 0, 0);
      _quat.identity();
      _mat4.compose(_pos, _quat, _scale);
      this.burstInstanced.setMatrixAt(i, _mat4);
      this.burstInstanced.setColorAt(i, _color.setHex(0xffffff));
    }
    this.burstInstanced.instanceMatrix.needsUpdate = true;
    if (this.burstInstanced.instanceColor) {
      this.burstInstanced.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.burstInstanced);

    // 10b. Pooled Combo-Reactive Visual Trail Sparkles
    const trailGeo = new THREE.OctahedronGeometry(0.16, 0);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    this.trailInstanced = new THREE.InstancedMesh(
      trailGeo,
      trailMat,
      this.maxTrailSparks
    );
    this.trailInstanced.frustumCulled = false;
    this.trailInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.maxTrailSparks; i++) {
      this.trailSparks.push({
        active: false,
        x: 0,
        y: -30,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        size: 1,
        colorHex: 0xffffff,
      });
      _pos.set(0, -30, 0);
      _scale.set(0, 0, 0);
      _quat.identity();
      _mat4.compose(_pos, _quat, _scale);
      this.trailInstanced.setMatrixAt(i, _mat4);
      this.trailInstanced.setColorAt(i, _color.setHex(0xffffff));
    }
    this.trailInstanced.instanceMatrix.needsUpdate = true;
    if (this.trailInstanced.instanceColor) {
      this.trailInstanced.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.trailInstanced);

    // 10c. Transient Snow Indentation particles (tread / packed snow impressions)
    const indentGeo = new THREE.BoxGeometry(0.38, 0.022, 0.46);
    const indentMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.indentInstanced = new THREE.InstancedMesh(
      indentGeo,
      indentMat,
      this.maxIndentations
    );
    this.indentInstanced.receiveShadow = true;
    this.indentInstanced.frustumCulled = false;
    this.indentInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.maxIndentations; i++) {
      this.snowIndentations.push({
        active: false,
        x: 0,
        y: -30,
        z: 0,
        yaw: 0,
        width: 1,
        length: 1,
        life: 0,
        maxLife: 3.0,
        depthScale: 1,
      });
      _pos.set(0, -30, 0);
      _scale.set(0, 0, 0);
      _quat.identity();
      _mat4.compose(_pos, _quat, _scale);
      this.indentInstanced.setMatrixAt(i, _mat4);
    }
    this.indentInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.indentInstanced);

    // 10d. Persistent 3D Combo-Heat Ground Markers for high-streak mastery pathing
    const heatGeo = new THREE.RingGeometry(0.3, 0.68, 16);
    heatGeo.rotateX(-Math.PI / 2);
    const heatMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.comboHeatInstanced = new THREE.InstancedMesh(
      heatGeo,
      heatMat,
      this.maxComboHeatMarkers
    );
    this.comboHeatInstanced.frustumCulled = false;
    for (let i = 0; i < this.maxComboHeatMarkers; i++) {
      _pos.set(0, -30, 0);
      _scale.set(0, 0, 0);
      _quat.identity();
      _mat4.compose(_pos, _quat, _scale);
      this.comboHeatInstanced.setMatrixAt(i, _mat4);
      this.comboHeatInstanced.setColorAt(i, _color.setHex(0xfde047));
    }
    this.comboHeatInstanced.instanceMatrix.needsUpdate = true;
    if (this.comboHeatInstanced.instanceColor) {
      this.comboHeatInstanced.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.comboHeatInstanced);

    // 10e. Procedurally Spawned Temporary Dense Snow Patches & Deformation Micro-Particles
    const denseMoundGeo = new THREE.IcosahedronGeometry(0.44, 1);
    denseMoundGeo.translate(0, 0.2, 0);
    const denseMoundMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      map: this.snowBlockTex,
      normalMap: this.snowBlockNormalTex,
      normalScale: new THREE.Vector2(0.56, 0.56),
      roughness: 0.68,
      metalness: 0.04,
      envMapIntensity: 0.4,
    });
    this.applySnowCrystalSparkleShader(denseMoundMat);
    this.densePatchInstanced = new THREE.InstancedMesh(
      denseMoundGeo,
      denseMoundMat,
      this.maxDensePatches * this.lumpsPerPatch
    );
    this.densePatchInstanced.castShadow = !this.isMobileGpu && !this.isSoftwareGl;
    this.densePatchInstanced.receiveShadow = true;
    this.densePatchInstanced.frustumCulled = false;
    this.densePatchInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const deformGeo = new THREE.DodecahedronGeometry(0.11, 0);
    const deformMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.55,
      metalness: 0.05,
    });
    this.denseDeformParticlesInstanced = new THREE.InstancedMesh(
      deformGeo,
      deformMat,
      this.maxDensePatches * this.deformParticlesPerPatch
    );
    this.denseDeformParticlesInstanced.frustumCulled = false;
    this.denseDeformParticlesInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < this.maxDensePatches; i++) {
      this.densePatches.push({
        active: false,
        x: 0,
        z: 0,
        radius: 1.5,
        life: 0,
        maxLife: 16,
        deformAmount: 0,
        clearedProgress: 0,
        seedOffset: i * 1.37,
      });
    }
    _pos.set(0, -30, 0);
    _scale.set(0, 0, 0);
    _quat.identity();
    _mat4.compose(_pos, _quat, _scale);
    for (let i = 0; i < this.maxDensePatches * this.lumpsPerPatch; i++) {
      this.densePatchInstanced.setMatrixAt(i, _mat4);
      this.densePatchInstanced.setColorAt(i, _color.setHex(initialTheme.driftColors[2]));
    }
    for (let i = 0; i < this.maxDensePatches * this.deformParticlesPerPatch; i++) {
      this.denseDeformParticlesInstanced.setMatrixAt(i, _mat4);
      this.denseDeformParticlesInstanced.setColorAt(i, _color.setHex(initialTheme.driftColors[0]));
    }
    this.densePatchInstanced.instanceMatrix.needsUpdate = true;
    if (this.densePatchInstanced.instanceColor) this.densePatchInstanced.instanceColor.needsUpdate = true;
    this.denseDeformParticlesInstanced.instanceMatrix.needsUpdate = true;
    if (this.denseDeformParticlesInstanced.instanceColor) {
      this.denseDeformParticlesInstanced.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.densePatchInstanced, this.denseDeformParticlesInstanced);

    // 10f. Luminous Plowed-Path Glow Tiles (balanced opacity to preserve road clarity)
    const wakeGeo = new THREE.PlaneGeometry(0.94, 0.94);
    wakeGeo.rotateX(-Math.PI / 2);
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.plowedGlowInstanced = new THREE.InstancedMesh(
      wakeGeo,
      wakeMat,
      this.maxPlowedGlows
    );
    this.plowedGlowInstanced.frustumCulled = false;
    this.plowedGlowInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.maxPlowedGlows; i++) {
      this.plowedGlows.push({
        active: false,
        x: 0,
        y: -30,
        z: 0,
        life: 0,
        maxLife: 3.2,
        colorHex: 0xbae6fd,
      });
      this.plowedGlowInstanced.setMatrixAt(i, _mat4);
      this.plowedGlowInstanced.setColorAt(i, _color.setHex(0xbae6fd));
    }
    this.plowedGlowInstanced.instanceMatrix.needsUpdate = true;
    if (this.plowedGlowInstanced.instanceColor) {
      this.plowedGlowInstanced.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.plowedGlowInstanced);

    // 10g. Dynamic Swirling Ground Frost Vortices (crisp restrained discs)
    const swirlGeo = new THREE.PlaneGeometry(1.18, 1.18);
    swirlGeo.rotateX(-Math.PI / 2);
    const swirlMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.swirlFrostTex,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.swirlFrostInstanced = new THREE.InstancedMesh(
      swirlGeo,
      swirlMat,
      this.maxSwirlFrost
    );
    this.swirlFrostInstanced.frustumCulled = false;
    this.swirlFrostInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    _pos.set(0, -30, 0);
    _scale.set(0, 0, 0);
    _quat.identity();
    _mat4.compose(_pos, _quat, _scale);
    for (let i = 0; i < this.maxSwirlFrost; i++) {
      this.swirlFrostItems.push({
        active: false,
        x: 0,
        y: -30,
        z: 0,
        vx: 0,
        vz: 0,
        spin: 0,
        spinSpeed: 3.5,
        life: 0,
        maxLife: 1.1,
        size: 1,
        colorHex: 0xbae6fd,
      });
      this.swirlFrostInstanced.setMatrixAt(i, _mat4);
      this.swirlFrostInstanced.setColorAt(i, _color.setHex(0xbae6fd));
    }
    this.swirlFrostInstanced.instanceMatrix.needsUpdate = true;
    if (this.swirlFrostInstanced.instanceColor) {
      this.swirlFrostInstanced.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.swirlFrostInstanced);

    // 10h. Sparkling Diamond-Dust Snow Crystals (additive glitter during boost & high combo)
    const diamondGeo = new THREE.OctahedronGeometry(0.11, 0);
    const diamondMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.diamondDustInstanced = new THREE.InstancedMesh(
      diamondGeo,
      diamondMat,
      this.maxDiamondDust
    );
    this.diamondDustInstanced.frustumCulled = false;
    this.diamondDustInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.maxDiamondDust; i++) {
      this.diamondDustItems.push({
        active: false,
        x: 0,
        y: -30,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.85,
        size: 1,
        phase: i * 0.67,
        colorHex: 0xe0f2fe,
      });
      this.diamondDustInstanced.setMatrixAt(i, _mat4);
      this.diamondDustInstanced.setColorAt(i, _color.setHex(0xe0f2fe));
    }
    this.diamondDustInstanced.instanceMatrix.needsUpdate = true;
    if (this.diamondDustInstanced.instanceColor) {
      this.diamondDustInstanced.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.diamondDustInstanced);

    // 11. Single-pass hardware MSAA rendering on all GPUs for zero FBO tearing, zero halos, and locked 60fps
    // 12. Load initial neighborhood & evaluate real-time weather
    this.loadSeed('FROST-101', null);
    this.refreshWeatherState(true);
    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Fallback silently; shaders will compile on demand
      }
    }

    this.bindEvents();
    this.onResize();
    this.renderScene();
    this.clock.start();
    this.scheduleNextFrame();
  }

  private configureAnisotropicTexture<T extends THREE.Texture>(tex: T, maxAniso: number): T {
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  private applySnowCrystalSparkleShader(mat: THREE.MeshStandardMaterial) {
    mat.customProgramCacheKey = () => 'snow-crystal-sparkle-v2';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCrystalTime = this.crystalUniforms.uCrystalTime;
      shader.uniforms.uCrystalStrength = this.crystalUniforms.uCrystalStrength;
      shader.uniforms.uSunDir = this.crystalUniforms.uSunDir;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vCrystalWorldPos;
varying vec3 vCrystalWorldNormal;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
vec4 crystalWp = vec4( transformed, 1.0 );
vec3 crystalWn = objectNormal;
#ifdef USE_INSTANCING
  crystalWp = instanceMatrix * crystalWp;
  crystalWn = mat3(instanceMatrix) * crystalWn;
#endif
crystalWp = modelMatrix * crystalWp;
vCrystalWorldPos = crystalWp.xyz;
vCrystalWorldNormal = normalize(mat3(modelMatrix) * crystalWn);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uCrystalTime;
uniform float uCrystalStrength;
uniform vec3 uSunDir;
varying vec3 vCrystalWorldPos;
varying vec3 vCrystalWorldNormal;`
        )
        .replace(
          '#include <dithering_fragment>',
          `vec3 cViewDir = normalize(vViewPosition);
vec3 cSunDir = normalize(uSunDir);
vec3 cellCoordA = vCrystalWorldPos * 7.5;
vec3 cellIdA = floor(cellCoordA);
vec3 cellFracA = fract(cellCoordA) - 0.5;
float h1 = fract(sin(dot(cellIdA, vec3(127.1, 311.7, 74.7))) * 43758.5453);
float h2 = fract(sin(dot(cellIdA, vec3(269.5, 183.3, 246.1))) * 43758.5453);
vec3 facetNA = normalize(vec3(h1 - 0.5, 0.72 + h2 * 0.42, fract(h1 * 17.3) - 0.5));
float specA = pow(max(dot(reflect(-cSunDir, facetNA), cViewDir), 0.0), 34.0);
float twinkleA = 0.55 + 0.45 * sin(uCrystalTime * 3.8 + h2 * 31.4159);
float centerMaskA = smoothstep(0.42, 0.05, length(cellFracA));
float crystalMaskA = step(0.66, h1) * centerMaskA * specA * twinkleA;

vec3 cellCoordB = vCrystalWorldPos * 16.0 + vec3(1.7, 0.3, 2.9);
vec3 cellIdB = floor(cellCoordB);
vec3 cellFracB = fract(cellCoordB) - 0.5;
float h3 = fract(sin(dot(cellIdB, vec3(419.2, 371.9, 128.5))) * 43758.5453);
float h4 = fract(sin(dot(cellIdB, vec3(113.5, 271.9, 194.3))) * 43758.5453);
vec3 facetNB = normalize(vec3(h3 - 0.5, 0.78 + h4 * 0.35, fract(h3 * 23.7) - 0.5));
float specB = pow(max(dot(reflect(-cSunDir, facetNB), cViewDir), 0.0), 46.0);
float twinkleB = 0.5 + 0.5 * sin(uCrystalTime * 5.2 + h4 * 43.9822);
float centerMaskB = smoothstep(0.4, 0.04, length(cellFracB));
float crystalMaskB = step(0.76, h3) * centerMaskB * specB * twinkleB * 0.75;

float grazingIce = pow(1.0 - max(dot(normalize(vCrystalWorldNormal), cViewDir), 0.0), 3.0) * max(cSunDir.y, 0.0) * 0.08;
gl_FragColor.rgb += (vec3(0.88, 0.96, 1.0) * (crystalMaskA + crystalMaskB) + vec3(0.82, 0.94, 1.0) * grazingIce) * uCrystalStrength;
#include <dithering_fragment>`
        );
    };
  }

  private getActiveTempCosmetic(): TempCosmeticId | '' {
    if (
      this.progress.tempCosmeticReward &&
      this.progress.tempCosmeticExpiresDate >= getLocalDateKey()
    ) {
      return this.progress.tempCosmeticReward;
    }
    return '';
  }

  public startChallenge(challenge: DailyChallengeDef | null) {
    this.activeChallenge = challenge;
    this.challengeFailed = false;
    this.challengeCompleted = false;
    const targetSeed = challenge ? challenge.seed : this.neighborhood?.seed || 'FROST-101';
    this.loadSeed(targetSeed, null, true);
    if (challenge) {
      this.showToast(`${challenge.badge} ${challenge.title}`);
    }
  }

  public setAdBoostMultiplier(mult: number, durationSec: number) {
    this.adBoostMult = Math.max(1, mult);
    this.adBoostTimer = Math.max(0, durationSec);
    this.showToast('⚡ 2x Flake Surge Active (60s)!');
  }

  public loadSeed(
    seed: string,
    ghostRecording: GhostRecording | null = null,
    keepChallenge = false
  ) {
    const sharedTextures = new Set<THREE.Texture>([
      this.shadowTex,
      this.snowTex,
      this.snowNormalTex,
      this.snowRoughnessTex,
      this.snowBlockTex,
      this.snowBlockNormalTex,
      this.snowSpriteTex,
      this.roadTex,
      this.roadNormalTex,
    ]);
    const disposedMaterials = new Set<THREE.Material>();
    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children[0];
      this.worldGroup.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            if (mat && !disposedMaterials.has(mat)) {
              disposedMaterials.add(mat);
              const std = mat as THREE.MeshStandardMaterial;
              if (std.map && !sharedTextures.has(std.map)) {
                std.map.dispose();
              }
              mat.dispose();
            }
          });
        }
      });
    }
    this.roadTileMat = null;
    this.snowInstanced = null;
    this.goldenInstanced = null;
    this.treeTrunkInstanced = null;
    this.treeTopAInstanced = null;
    this.treeTopBInstanced = null;
    this.cottageRefs = [];
    this.cottageNearbyCleared = [];
    this.cottageNearbyTotals = [];
    this.snowmanRefs = [];
    this.lampBulbMats = [];
    this.giftMeshes = [];
    this.hearthRefs = [];
    this.wildlifeRefs = [];
    this.heavyDriftMeshes = [];
    this.heavyDriftToastCooldown = 0;
    this.powerCrateMeshes = [];
    this.snowRampMeshes = [];
    this.bonusGateMeshes = [];
    this.bossDriftMeshes = [];
    this.coinMeshes = [];
    this.coinChain = 0;
    this.coinChainTimer = 0;
    this.turboBuffTimer = 0;
    this.magnetBuffTimer = 0;
    this.wideBladeBuffTimer = 0;
    this.frozenBuffTimer = 0;
    this.truckHopY = 0;
    this.truckHopVy = 0;
    this.sharpTurnDustAccum = 0;
    this.sharpTurnCrystalAccum = 0;

    if (!keepChallenge && this.activeChallenge && seed !== this.activeChallenge.seed) {
      this.activeChallenge = null;
    }
    this.challengeFailed = false;
    this.challengeCompleted = false;

    const themeDef = WORLD_THEMES[this.progress.worldTheme] || WORLD_THEMES.winter;
    this.terrainMat.color.setHex(themeDef.terrainHex);
    (this.ambientSnowPoints.material as THREE.PointsMaterial).color.setHex(themeDef.particleHex);

    this.neighborhood = generateNeighborhood(
      seed,
      this.progress.darkMode,
      this.progress.worldTheme
    );

    this.clearedCellsCount = 0;
    this.runScore = 0;
    this.runSnowflakes = 0;
    this.combo = 1;
    this.maxRunCombo = 1;
    this.comboTimer = 0;
    this.boostCharge = 1;
    this.boostActiveTimer = 0;
    this.feverMeter = 0;
    this.feverActive = false;
    this.feverTimer = 0;
    this.giftsOpenedInRun = 0;
    this.iceSlideTimer = 0;
    this.elapsedSec = 0;
    this.climateEvent = 'none';
    const rEvt = Math.random();
    this.pendingClimateEvent = rEvt < 0.4 ? 'blizzard' : rEvt < 0.72 ? 'ice_storm' : 'sunshine';
    this.climateTimer = 0;
    this.climateCooldown = 16;
    this.blizzardWarningBeeped = false;
    this.rescuedCabinsInRun = 0;
    this.sledRunTimer = 0;
    this.sledRunTriggeredInRun = false;
    this.deepDriftSlowing = false;
    this.victoryTriggered = false;
    this.toastMessage = null;
    this.activeGhost = ghostRecording;
    this.ghostCursor = 0;
    this.recordedFrames = [];
    this.recordAccum = 0;
    this.snowmanGenAccum = 0;
    this.clearedTimeline = [{ t: 0, pct: 0, flakes: 0 }];
    this.timelineSampleAccum = 0;
    this.comboHeatCount = 0;
    this.lastComboHeatPos.set(9999, 0, 9999);
    this.comboTrailHistory = [];
    if (this.comboHeatInstanced) {
      for (let i = 0; i < this.maxComboHeatMarkers; i++) {
        _pos.set(0, -30, 0);
        _scale.set(0, 0, 0);
        _quat.identity();
        _mat4.compose(_pos, _quat, _scale);
        this.comboHeatInstanced.setMatrixAt(i, _mat4);
      }
      this.comboHeatInstanced.instanceMatrix.needsUpdate = true;
    }
    if (this.indentInstanced) {
      for (let i = 0; i < this.maxIndentations; i++) {
        this.snowIndentations[i].active = false;
        _pos.set(0, -30, 0);
        _scale.set(0, 0, 0);
        _quat.identity();
        _mat4.compose(_pos, _quat, _scale);
        this.indentInstanced.setMatrixAt(i, _mat4);
      }
      this.indentInstanced.instanceMatrix.needsUpdate = true;
    }
    this.resetDensePatchesAndPlowedGlows();
    this.ghostTruck.visible = Boolean(
      this.progress.ghostEnabled && ghostRecording && ghostRecording.frames.length >= 2
    );
    cozyAudio.setFeverMode(false);

    // 1. Road paving: exact 1.0x1.0 non-overlapping grid tiles so adjacent seams never Z-fight
    const roadCells = this.neighborhood.cells;
    const roadTileGeo = new THREE.BoxGeometry(1.0, 0.05, 1.0);
    const roadTileMat = new THREE.MeshStandardMaterial({
      color: themeDef.roadHex,
      map: this.roadTex,
      normalMap: this.roadNormalTex,
      normalScale: new THREE.Vector2(0.46, 0.46),
      roughness: 0.84,
      metalness: 0.05,
      envMapIntensity: 0.25,
    });
    this.roadTileMat = roadTileMat;
    const roadInst = new THREE.InstancedMesh(roadTileGeo, roadTileMat, roadCells.length);
    roadInst.receiveShadow = true;
    for (let i = 0; i < roadCells.length; i++) {
      const c = roadCells[i];
      _pos.set(c.x, 0.025, c.z);
      _quat.identity();
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      roadInst.setMatrixAt(i, _mat4);
    }
    roadInst.instanceMatrix.needsUpdate = true;
    roadInst.computeBoundingSphere();
    this.worldGroup.add(roadInst);

    // 2. Plowable Snow / World Drift Carpet (dedicated 1x1 smooth beveled block textures + shimmering crystal shader)
    const snowGeo = new THREE.BoxGeometry(0.95, 1, 0.95);
    snowGeo.translate(0, 0.5, 0);
    const snowNormalAmp = 0.54 + (this.progress.hdSharpness ?? 0.62) * 0.3;
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.snowBlockTex,
      normalMap: this.snowBlockNormalTex,
      normalScale: new THREE.Vector2(snowNormalAmp, snowNormalAmp),
      roughness: 0.66,
      metalness: 0.04,
      envMapIntensity: 0.42,
    });
    this.applySnowCrystalSparkleShader(snowMat);
    this.snowInstanced = new THREE.InstancedMesh(snowGeo, snowMat, roadCells.length);
    this.snowInstanced.castShadow = !this.isMobileGpu && !this.isSoftwareGl;
    this.snowInstanced.receiveShadow = true;
    this.snowInstanced.frustumCulled = false;

    const depthHeights = { 1: 0.25, 2: 0.48, 3: 0.78 };
    const depthColors: Record<1 | 2 | 3, number> = {
      1: themeDef.driftColors[0],
      2: themeDef.driftColors[1],
      3: themeDef.driftColors[2],
    };
    for (let i = 0; i < roadCells.length; i++) {
      const c = roadCells[i];
      _pos.set(c.x, 0.052, c.z);
      _quat.identity();
      _scale.set(1, depthHeights[c.depth], 1);
      _mat4.compose(_pos, _quat, _scale);
      this.snowInstanced.setMatrixAt(i, _mat4);
      this.snowInstanced.setColorAt(i, _color.setHex(depthColors[c.depth]));
    }
    this.snowInstanced.instanceMatrix.needsUpdate = true;
    if (this.snowInstanced.instanceColor) {
      this.snowInstanced.instanceColor.needsUpdate = true;
    }
    this.worldGroup.add(this.snowInstanced);

    // 3. Golden Starlight Snowflakes
    this.goldenCellIds = roadCells.filter((c) => c.hasGoldenFlake).map((c) => c.id);
    if (this.goldenCellIds.length > 0) {
      const starGeo = new THREE.OctahedronGeometry(0.32, 0);
      const starMat = new THREE.MeshStandardMaterial({
        color: 0xffe082,
        emissive: 0xffb74d,
        emissiveIntensity: 0.85,
        roughness: 0.22,
        metalness: 0.65,
      });
      this.goldenInstanced = new THREE.InstancedMesh(
        starGeo,
        starMat,
        this.goldenCellIds.length
      );
      this.goldenInstanced.frustumCulled = false;
      this.worldGroup.add(this.goldenInstanced);
    } else {
      this.goldenInstanced = null;
    }

    // 4. Cottages
    const isWinterTheme = this.progress.worldTheme === 'winter';
    this.neighborhood.cottages.forEach((spot) => {
      const ref = createCottageModel(
        spot.roofColor,
        spot.wallColor,
        this.shadowTex,
        this.isSoftwareGl
      );
      ref.snowCap.visible = isWinterTheme;
      ref.group.position.set(spot.x, 0, spot.z);
      ref.group.rotation.y = spot.rotationY;
      this.worldGroup.add(ref.group);
      this.cottageRefs.push(ref);

      let nearCount = 0;
      for (let i = 0; i < roadCells.length; i++) {
        const rc = roadCells[i];
        if (Math.hypot(rc.x - spot.x, rc.z - spot.z) <= 8.5) {
          nearCount++;
        }
      }
      this.cottageNearbyTotals.push(Math.max(1, nearCount));
      this.cottageNearbyCleared.push(0);
    });

    // 5. Waving Snowmen
    this.neighborhood.snowmen.forEach((spot) => {
      const ref = createSnowmanModel(spot.scarfColor, this.shadowTex);
      ref.group.position.set(spot.x, groundHeightAt(spot.x, spot.z), spot.z);
      ref.group.rotation.y = spot.rotationY;
      this.worldGroup.add(ref.group);
      this.snowmanRefs.push(ref);
    });

    // 6. Cocoa Stands
    this.neighborhood.cocoaStands.forEach((spot) => {
      const mesh = createCocoaStandModel(this.shadowTex);
      mesh.position.set(spot.x, groundHeightAt(spot.x, spot.z), spot.z);
      mesh.rotation.y = spot.rotationY;
      this.worldGroup.add(mesh);
    });

    // 7. Street Lamps
    this.neighborhood.lamps.forEach((spot) => {
      const lamp = createStreetLampModel(this.shadowTex);
      lamp.group.position.set(spot.x, groundHeightAt(spot.x, spot.z), spot.z);
      this.worldGroup.add(lamp.group);
      this.lampBulbMats.push(lamp.bulbMat);
    });

    // 8. Mystery Gift Crates
    this.neighborhood.gifts.forEach((g) => {
      const mesh = createGiftCrateModel(g.boxColor, g.ribbonColor, this.shadowTex);
      mesh.position.set(g.x, 0.054, g.z);
      this.worldGroup.add(mesh);
      this.giftMeshes.push(mesh);
    });

    // 9. Slippery Ice Patches
    this.neighborhood.icePatches.forEach((ip) => {
      const ice = createIcePatchModel(ip.radius);
      ice.position.set(ip.x, 0.068, ip.z);
      this.worldGroup.add(ice);
    });

    // 9b. Heavy Snowdrift Obstacle Mounds (require Boost or Blade Lv.3+)
    this.neighborhood.heavyDrifts.forEach((hd) => {
      const mesh = createHeavyDriftModel(themeDef.driftColors, this.shadowTex);
      mesh.group.position.set(hd.x, groundHeightAt(hd.x, hd.z), hd.z);
      this.worldGroup.add(mesh.group);
      this.heavyDriftMeshes.push(mesh);
    });

    // 10. Cozy Hearth Braziers
    this.neighborhood.hearths.forEach((h) => {
      const hearth = createHearthModel(this.shadowTex, this.isSoftwareGl);
      hearth.group.position.set(h.x, groundHeightAt(h.x, h.z), h.z);
      this.worldGroup.add(hearth.group);
      this.hearthRefs.push(hearth);
    });

    // 10b. Perimeter Winter Wildlife
    this.neighborhood.wildlife.forEach((w) => {
      const ref = createWinterWildlifeModel(w.kind, this.shadowTex);
      ref.group.position.set(w.x, groundHeightAt(w.x, w.z), w.z);
      ref.group.rotation.y = w.rotationY;
      this.worldGroup.add(ref.group);
      this.wildlifeRefs.push(ref);
    });

    // 10c. Power-Up Crates (Turbo, Magnet, Wide Blade, Frozen Speed)
    this.neighborhood.powerCrates.forEach((pc) => {
      const ref = createPowerCrateModel(pc.kind, this.shadowTex);
      ref.group.position.set(pc.x, 0.054 + (pc.dropY ?? 0), pc.z);
      this.worldGroup.add(ref.group);
      this.powerCrateMeshes.push(ref);
    });

    // 10d. Snow Ramps
    this.neighborhood.snowRamps.forEach((sr) => {
      const ref = createSnowRampModel(this.shadowTex);
      ref.group.position.set(sr.x, 0.052, sr.z);
      ref.group.rotation.y = sr.yaw;
      this.worldGroup.add(ref.group);
      this.snowRampMeshes.push(ref);
    });

    // 10e. Bonus Archway Gates
    this.neighborhood.bonusGates.forEach((bg) => {
      const ref = createBonusGateModel(this.shadowTex);
      ref.group.position.set(bg.x, 0.052, bg.z);
      ref.group.rotation.y = bg.yaw;
      this.worldGroup.add(ref.group);
      this.bonusGateMeshes.push(ref);
    });

    // 10f. Giant Boss Snowdrifts
    this.neighborhood.bossDrifts.forEach((bd) => {
      const ref = createBossSnowdriftModel(this.shadowTex);
      ref.group.position.set(bd.x, 0.052, bd.z);
      this.worldGroup.add(ref.group);
      this.bossDriftMeshes.push(ref);
    });

    // 10g. Sparkling Coin Trails
    this.neighborhood.coins.forEach((coin) => {
      const mesh = createCoinTokenModel();
      mesh.position.set(coin.x, 0.65, coin.z);
      this.worldGroup.add(mesh);
      this.coinMeshes.push(mesh);
    });

    // 11. Instanced World-Themed Trees
    const trees = this.neighborhood.trees;
    if (trees.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.9, 7);
      trunkGeo.translate(0, 0.45, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: themeDef.trunkHex, roughness: 0.9 });
      const coneAGeo = new THREE.ConeGeometry(0.95, 1.8, 7);
      coneAGeo.translate(0, 1.5, 0);
      const coneBGeo = new THREE.ConeGeometry(0.7, 1.4, 7);
      coneBGeo.translate(0, 2.35, 0);
      const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });

      this.treeTrunkInstanced = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
      this.treeTopAInstanced = new THREE.InstancedMesh(coneAGeo, foliageMat, trees.length);
      this.treeTopBInstanced = new THREE.InstancedMesh(coneBGeo, foliageMat, trees.length);
      this.treeTopAInstanced.castShadow = true;
      this.treeTopBInstanced.castShadow = true;

      for (let i = 0; i < trees.length; i++) {
        const t = trees[i];
        const gy = groundHeightAt(t.x, t.z);
        _pos.set(t.x, gy, t.z);
        _euler.set(0, (i * 1.17) % (Math.PI * 2), 0);
        _quat.setFromEuler(_euler);
        _scale.set(t.scale, t.scale, t.scale);
        _mat4.compose(_pos, _quat, _scale);
        this.treeTrunkInstanced.setMatrixAt(i, _mat4);
        this.treeTopAInstanced.setMatrixAt(i, _mat4);
        this.treeTopBInstanced.setMatrixAt(i, _mat4);
        this.treeTopAInstanced.setColorAt(i, _color.setHex(t.tint));
        _colorB.setHex(0xf4f9ff);
        _color.setHex(t.tint).lerp(_colorB, 0.35);
        this.treeTopBInstanced.setColorAt(i, _color);
      }
      this.treeTrunkInstanced.instanceMatrix.needsUpdate = true;
      this.treeTopAInstanced.instanceMatrix.needsUpdate = true;
      this.treeTopBInstanced.instanceMatrix.needsUpdate = true;
      if (this.treeTopAInstanced.instanceColor) {
        this.treeTopAInstanced.instanceColor.needsUpdate = true;
      }
      if (this.treeTopBInstanced.instanceColor) {
        this.treeTopBInstanced.instanceColor.needsUpdate = true;
      }
      this.treeTrunkInstanced.computeBoundingSphere();
      this.treeTopAInstanced.computeBoundingSphere();
      this.treeTopBInstanced.computeBoundingSphere();
      this.worldGroup.add(
        this.treeTrunkInstanced,
        this.treeTopAInstanced,
        this.treeTopBInstanced
      );
    }

    // Place Truck, Mini-Buddy & Companions
    this.truckX = this.neighborhood.spawnX;
    this.truckZ = this.neighborhood.spawnZ;
    this.truckYaw = this.neighborhood.spawnYaw;
    this.truckSpeed = 0;
    this.buddyX = this.truckX + 1.8;
    this.buddyZ = this.truckZ + 1.8;
    this.buddyTargetCellId = null;
    this.snowmanX = this.truckX - 1.9;
    this.snowmanZ = this.truckZ - 1.2;
    this.petX = this.truckX + 1.9;
    this.petZ = this.truckZ - 1.2;
    this.camTargetX = this.truckX;
    this.camTargetZ = this.truckZ;
    this.truck.group.position.set(this.truckX, 0.055, this.truckZ);
    this.truck.group.rotation.y = this.truckYaw;
    this.buddy.group.position.set(this.buddyX, 0.055, this.buddyZ);
    this.snowmanCompanion.group.position.set(this.snowmanX, 0.055, this.snowmanZ);
    if (this.cozyPet) {
      this.cozyPet.group.position.set(this.petX, 0.055, this.petZ);
    }
    if (this.activeGhost && this.activeGhost.frames.length >= 2) {
      const f0 = this.activeGhost.frames[0];
      this.ghostTruck.position.set(f0.x, 0.058, f0.z);
      this.ghostTruck.rotation.y = f0.yaw;
    }

    this.refreshWeatherState(true);
    this.emitHud();
  }

  public setGhostRecording(ghost: GhostRecording | null) {
    this.activeGhost = ghost;
    this.ghostCursor = 0;
    this.ghostTruck.visible = Boolean(
      this.progress.ghostEnabled && ghost && ghost.frames.length >= 2
    );
    if (this.ghostTruck.visible && ghost && ghost.frames[0]) {
      this.ghostTruck.position.set(ghost.frames[0].x, 0.058, ghost.frames[0].z);
      this.ghostTruck.rotation.y = ghost.frames[0].yaw;
    }
  }

  public getRecordedFrames(): GhostFrame[] {
    return this.recordedFrames;
  }

  public setMode(mode: 'title' | 'playing' | 'paused' | 'victory') {
    this.mode = mode;
    if (mode === 'playing') {
      this.worldGroup.visible = true;
      this.terrainMesh.visible = true;
      this.truck.group.visible = true;
      this.proWindAccum = 0;
      this.camTargetX = this.truckX;
      this.camTargetZ = this.truckZ;
      this.camera.position.set(this.truckX + 20, 19, this.truckZ + 20);
      this.camera.lookAt(this.truckX, 0.5, this.truckZ);
      this.onResize();
      this.refreshWeatherState(true);
    } else if (mode === 'title') {
      this.refreshWeatherState(true);
    }
    if (mode !== 'playing') {
      this.boostHeld = false;
      this.holdBoostActive = false;
      this.bladeEngageTimer = 0;
      this.truck.bladeGroup.position.set(0, 0.36, 1.24);
      this.truck.bladeGroup.rotation.set(0, 0, 0);
      cozyAudio.updateDynamicAmbience(
        0,
        false,
        this.weatherState.gustStrength,
        this.combo,
        0,
        this.clock.elapsedTime,
        0
      );
    }
    this.ghostTruck.visible = Boolean(
      this.progress.ghostEnabled && this.activeGhost && this.activeGhost.frames.length >= 2
    );
    if (!this.contextLost) {
      this.renderScene();
    }
    if (this.neighborhood) this.emitHud();
  }

  public setLiveWeatherForecast(forecast: LiveWeatherForecast | null) {
    if (!forecast) {
      this.liveWeatherMod = { intensityMult: 1, windMult: 1, label: null };
    } else {
      this.liveWeatherMod = {
        intensityMult: THREE.MathUtils.clamp(forecast.intensityMult || 1, 0.5, 2.0),
        windMult: THREE.MathUtils.clamp(forecast.windMult || 1, 0.5, 2.0),
        label: `${forecast.region}: ${forecast.condition}`,
      };
    }
    this.refreshWeatherState(false);
    if (this.neighborhood) this.emitHud();
  }

  public forceDynamicClimateEvent(kind: 'blizzard' | 'sunshine' | 'ice_storm', durationSec = 12) {
    this.climateEvent = kind;
    this.climateTimer = Math.max(4, durationSec);
    this.climateCooldown = 26;
    this.blizzardWarningBeeped = false;
    this.refreshWeatherState(false);
    if (kind === 'ice_storm') {
      this.spawnIceStormFrozenDrops(this.isMobileGpu ? 2 : 3);
    }
    this.showToast(
      kind === 'blizzard'
        ? 'climateBlizzard'
        : kind === 'ice_storm'
        ? '🧊 Ice Storm! 2× Flakes & Slick Gliding!'
        : 'climateSunshine'
    );
    cozyAudio.playSnowmanWave();
  }

  public triggerBonusSledRun(durationSec = 12) {
    this.sledRunTimer = Math.max(this.sledRunTimer, durationSec);
    this.sledRunTriggeredInRun = true;
    this.shakeIntensity = 0.28;
    cozyAudio.playGoldChime();
    hapticManager.trigger('boostActivate', this.progress.hapticsEnabled);
    this.showToast('🛷 BONUS SLED RUN! 2.5× Snowflakes!');
    this.spawnBurst(this.truckX, 0.9, this.truckZ, 26, 'gold', 5.0);
  }

  public updateProgress(progress: PlayerProgress) {
    const appearanceChanged =
      progress.truckColor !== this.progress.truckColor ||
      progress.activeVariant !== this.progress.activeVariant ||
      progress.equippedChassis !== this.progress.equippedChassis;
    const tempCosmeticChanged =
      progress.tempCosmeticReward !== this.progress.tempCosmeticReward ||
      progress.tempCosmeticExpiresDate !== this.progress.tempCosmeticExpiresDate;
    const worldThemeChanged = progress.worldTheme !== this.progress.worldTheme;
    const darkOrWeatherChanged =
      progress.darkMode !== this.progress.darkMode ||
      progress.weatherMode !== this.progress.weatherMode ||
      progress.blizzardIntensity !== this.progress.blizzardIntensity ||
      progress.heavyBlizzardMode !== this.progress.heavyBlizzardMode;
    const prevDark = this.progress.darkMode;
    this.progress = progress;
    if (appearanceChanged) {
      applyTruckAppearance(this.truck, progress.truckColor, progress.activeVariant);
      applyTruckChassis(this.truck, progress.equippedChassis);
    }
    if (tempCosmeticChanged) {
      applyTempCosmeticOnTruck(this.truck, this.getActiveTempCosmetic());
    }
    if (worldThemeChanged) {
      this.applyWorldThemeToScene(progress.worldTheme);
    }
    if (darkOrWeatherChanged || worldThemeChanged) {
      this.refreshWeatherState(true);
      this.renderScene();
    }
    cozyAudio.setWeatherMood(
      this.weatherState.phase,
      this.progress.heavyBlizzardMode,
      this.progress.worldTheme
    );
    this.buddy.group.visible = progress.buddyLevel > 0;
    const sharpness = progress.hdSharpness ?? 0.62;
    this.renderer.toneMappingExposure = 1.04 + (sharpness - 0.5) * 0.14;
    this.crystalUniforms.uCrystalStrength.value = 0.26 + sharpness * 0.58;
    const terrainN = 0.5 + sharpness * 0.3;
    this.terrainMat.normalScale.set(terrainN, terrainN);
    if (this.snowInstanced) {
      const snowN = 0.54 + sharpness * 0.3;
      (this.snowInstanced.material as THREE.MeshStandardMaterial).normalScale.set(snowN, snowN);
    }
    this.ghostTruck.visible = Boolean(
      progress.ghostEnabled && this.activeGhost && this.activeGhost.frames.length >= 2
    );
    this.rebuildCompanionsIfNeeded();
    this.syncTruckUpgrades();
    if (this.neighborhood) this.emitHud();
  }

  private applyWorldThemeToScene(theme: WorldTheme) {
    const def = WORLD_THEMES[theme] || WORLD_THEMES.winter;
    this.terrainMat.color.setHex(def.terrainHex);
    if (this.roadTileMat) {
      this.roadTileMat.color.setHex(def.roadHex);
    }
    (this.ambientSnowPoints.material as THREE.PointsMaterial).color.setHex(def.particleHex);

    if (this.snowInstanced && this.neighborhood) {
      const cells = this.neighborhood.cells;
      for (let i = 0; i < cells.length; i++) {
        this.snowInstanced.setColorAt(i, _color.setHex(def.driftColors[cells[i].depth - 1]));
      }
      if (this.snowInstanced.instanceColor) {
        this.snowInstanced.instanceColor.needsUpdate = true;
      }
    }

    if (this.treeTrunkInstanced) {
      (this.treeTrunkInstanced.material as THREE.MeshStandardMaterial).color.setHex(def.trunkHex);
    }
    if (this.treeTopAInstanced && this.treeTopBInstanced && this.neighborhood) {
      const trees = this.neighborhood.trees;
      for (let i = 0; i < trees.length; i++) {
        const tint = def.foliageTints[i % def.foliageTints.length];
        trees[i].tint = tint;
        this.treeTopAInstanced.setColorAt(i, _color.setHex(tint));
        _colorB.setHex(def.driftColors[0]);
        _color.setHex(tint).lerp(_colorB, 0.3);
        this.treeTopBInstanced.setColorAt(i, _color);
      }
      if (this.treeTopAInstanced.instanceColor) this.treeTopAInstanced.instanceColor.needsUpdate = true;
      if (this.treeTopBInstanced.instanceColor) this.treeTopBInstanced.instanceColor.needsUpdate = true;
    }

    const isWinterTheme = theme === 'winter' || theme === 'morning_fog';
    this.cottageRefs.forEach((c, idx) => {
      if (c.roofMat) c.roofMat.color.setHex(def.roofPalette[idx % def.roofPalette.length]);
      if (c.wallMat) c.wallMat.color.setHex(def.wallPalette[idx % def.wallPalette.length]);
      if (c.snowCap) c.snowCap.visible = isWinterTheme;
    });

    if (this.indentInstanced) {
      _colorB.setHex(def.roadHex).multiplyScalar(0.75);
      (this.indentInstanced.material as THREE.MeshStandardMaterial).color.copy(_colorB);
    }
  }

  private disposeGroupResources(grp: THREE.Object3D) {
    grp.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
  }

  private rebuildCompanionsIfNeeded() {
    const snowKey = `${this.progress.equippedSnowman}_${this.progress.snowmanScarfColor}`;
    if (snowKey !== this.currentSnowmanKey) {
      this.currentSnowmanKey = snowKey;
      if (this.snowmanCompanion) {
        this.scene.remove(this.snowmanCompanion.group);
        this.disposeGroupResources(this.snowmanCompanion.group);
      }
      this.snowmanCompanion = createSnowmanCompanionModel(
        this.progress.equippedSnowman,
        this.progress.snowmanScarfColor,
        this.shadowTex
      );
      this.snowmanCompanion.group.position.set(this.snowmanX, 0.055, this.snowmanZ);
      this.scene.add(this.snowmanCompanion.group);
    }

    const petKey = `${this.progress.equippedPet}_${this.progress.petAccessoryColor}`;
    if (petKey !== this.currentPetKey) {
      this.currentPetKey = petKey;
      if (this.cozyPet) {
        this.scene.remove(this.cozyPet.group);
        this.disposeGroupResources(this.cozyPet.group);
        this.cozyPet = null;
      }
      if (this.progress.equippedPet !== 'none') {
        this.cozyPet = createCozyPetModel(
          this.progress.equippedPet,
          this.progress.petAccessoryColor,
          this.shadowTex
        );
        this.cozyPet.group.position.set(this.petX, 0.055, this.petZ);
        this.scene.add(this.cozyPet.group);
      }
    }
  }

  private syncTruckUpgrades() {
    const bladeScale = 1 + (this.progress.bladeLevel - 1) * 0.13;
    this.truck.bladeGroup.scale.set(bladeScale, 1, 1);
  }

  private refreshWeatherState(immediate = false) {
    const hour = new Date().getHours();
    let phase = resolveWeatherForHour(this.progress.weatherMode, hour);
    if (this.progress.darkMode && this.progress.weatherMode === 'auto') {
      phase = 'aurora';
    }
    const prof = WEATHER_PROFILES[phase];
    const themeDef = WORLD_THEMES[this.progress.worldTheme] || WORLD_THEMES.winter;
    const sliderMult = THREE.MathUtils.clamp(this.progress.blizzardIntensity || 1, 0.2, 2.0);
    const heavyMult = this.progress.heavyBlizzardMode ? 1.45 : 1.0;
    const climateIntensityMult =
      this.climateEvent === 'blizzard'
        ? 1.65
        : this.climateEvent === 'ice_storm'
        ? 1.8
        : this.climateEvent === 'sunshine'
        ? 0.35
        : 1.0;
    const climateWindMult =
      this.climateEvent === 'blizzard'
        ? 1.55
        : this.climateEvent === 'ice_storm'
        ? 1.65
        : this.climateEvent === 'sunshine'
        ? 0.5
        : 1.0;

    const totalIntensity = THREE.MathUtils.clamp(
      prof.snowfallIntensity * sliderMult * heavyMult * this.liveWeatherMod.intensityMult * climateIntensityMult,
      0.25,
      3.5
    );

    this.weatherState = {
      phase,
      snowfallIntensity: totalIntensity,
      windX: prof.windX * this.liveWeatherMod.windMult * climateWindMult * heavyMult * Math.sqrt(sliderMult),
      windZ: prof.windZ * this.liveWeatherMod.windMult * climateWindMult * heavyMult * Math.sqrt(sliderMult),
      gustStrength: THREE.MathUtils.clamp(prof.gustStrength * sliderMult * climateWindMult * heavyMult, 0.08, 1),
    };

    // Scale active falling snow draw range conditionally by mode & device tier
    const isTitleMode = this.mode === 'title';
    const playSnowCap = this.isMobileGpu ? 96 : 220;
    const activeSnow = isTitleMode
      ? Math.min(this.isMobileGpu ? 40 : 68, Math.round(44 * Math.min(1.5, totalIntensity)))
      : Math.min(playSnowCap, Math.round((this.isMobileGpu ? 78 : 130) * Math.min(1.8, totalIntensity)));
    this.ambientSnowPoints.geometry.setDrawRange(0, activeSnow);
    const snowMat = this.ambientSnowPoints.material as THREE.PointsMaterial;
    snowMat.size = isTitleMode ? 2.4 : THREE.MathUtils.clamp(2.4 + totalIntensity * 0.55, 2.4, 3.8);
    snowMat.opacity = isTitleMode ? 0.42 : THREE.MathUtils.clamp(0.45 + totalIntensity * 0.12, 0.45, 0.72);

    const lightsOn = this.progress.darkMode || prof.nightLights;
    this.truck.headlightMat.emissiveIntensity = lightsOn ? 2.4 : 0.8;
    this.truck.headlightSpots.forEach((s) => (s.intensity = lightsOn ? 3.6 : 0));
    this.lampBulbMats.forEach((m) => (m.emissiveIntensity = lightsOn ? 2.2 : 0.35));
    const snowAccumFactor = Math.min(0.12, Math.max(0, (totalIntensity - 0.8) * 0.045));
    this.cottageRefs.forEach((c, idx) => {
      const lit = this.neighborhood?.cottages[idx]?.lit;
      const baseIntensity = lit ? (lightsOn ? 2.0 : 1.45) : lightsOn ? 0.95 : 0.35;
      c.windowPaneMats.forEach((pm) => {
        pm.emissiveIntensity = baseIntensity;
      });
      c.windowFrameMat.emissiveIntensity = lit ? (lightsOn ? 0.55 : 0.35) : 0.08;
      c.lanternMat.emissiveIntensity = lit ? (lightsOn ? 2.2 : 1.7) : lightsOn ? 0.75 : 0.25;
      if (c.porchLight) c.porchLight.intensity = lit ? (lightsOn ? 2.4 : 1.4) : lightsOn ? 0.6 : 0;
      if (c.snowCap) {
        c.snowCap.visible =
          this.progress.worldTheme === 'winter' || this.progress.worldTheme === 'morning_fog';
        c.snowCap.scale.set(1.03 + snowAccumFactor * 0.35, 1.03 + snowAccumFactor * 1.4, 1.01 + snowAccumFactor * 0.2);
      }
    });

    cozyAudio.setWeatherMood(phase, this.progress.heavyBlizzardMode, this.progress.worldTheme);

    const themeNightSky =
      themeDef.skyBgOverride !== undefined
        ? new THREE.Color(prof.bg).lerp(new THREE.Color(themeDef.skyBgOverride), 0.56).getHex()
        : prof.bg;
    const daySky =
      !lightsOn && themeDef.skyBgOverride !== undefined ? themeDef.skyBgOverride : themeNightSky;

    const isFogPreset =
      phase === 'morning_fog' || this.progress.worldTheme === 'morning_fog';

    if (immediate) {
      const bg = new THREE.Color(daySky);
      this.scene.background = bg.clone();
      const maxFog = isFogPreset
        ? isTitleMode
          ? 0.0016
          : 0.0022
        : isTitleMode
        ? 0.00018
        : 0.00024;
      const targetFogDensity = Math.min(
        maxFog,
        (isFogPreset ? Math.max(0.0016, prof.fogDensity) : prof.fogDensity) *
          themeDef.fogScale *
          (0.65 + 0.35 * sliderMult) *
          (this.progress.heavyBlizzardMode ? 1.15 : 1.0) *
          (this.climateEvent === 'blizzard' ? 1.15 : this.climateEvent === 'sunshine' ? 0.7 : 1.0)
      );
      this.scene.fog = new THREE.FogExp2(daySky, targetFogDensity);
      this.keyLight.color.setHex(this.climateEvent === 'sunshine' ? 0xffe4b5 : prof.keyColor);
      this.keyLight.intensity = this.climateEvent === 'sunshine' ? prof.keyInt * 1.16 : prof.keyInt;
      const themeHemiGround = new THREE.Color(prof.hemiGround).lerp(
        new THREE.Color(themeDef.terrainHex),
        0.35
      );
      this.hemiLight.color.setHex(prof.hemiSky);
      this.hemiLight.groundColor.copy(themeHemiGround);
      this.hemiLight.intensity = prof.hemiInt;
      this.rimLight.color.setHex(prof.rimColor);
    }
    if (this.neighborhood && !immediate) {
      this.emitHud();
    }
  }

  private blendWeatherAtmosphere(dt: number, elapsed: number) {
    const prof = WEATHER_PROFILES[this.weatherState.phase];
    const themeDef = WORLD_THEMES[this.progress.worldTheme] || WORLD_THEMES.winter;
    const lightsOn = this.progress.darkMode || prof.nightLights;
    const themeNightSky =
      themeDef.skyBgOverride !== undefined
        ? _colorB.setHex(prof.bg).lerp(_colorC.setHex(themeDef.skyBgOverride), 0.56).getHex()
        : prof.bg;
    const targetSkyHex =
      !lightsOn && themeDef.skyBgOverride !== undefined ? themeDef.skyBgOverride : themeNightSky;

    // Subtle time-of-day warmth progression over long runs (0..1 cycle every 180s)
    const timeCycle = this.progress.weatherMode === 'auto' ? (this.elapsedSec % 180) / 180 : 0;
    const sunsetWarmth = Math.max(0, Math.sin(timeCycle * Math.PI)) * 0.16;

    const sliderMult = THREE.MathUtils.clamp(this.progress.blizzardIntensity || 1, 0.2, 2.0);
    const heavyMult = this.progress.heavyBlizzardMode ? 1.15 : 1.0;
    const climateFogMult =
      this.climateEvent === 'blizzard' ? 1.15 : this.climateEvent === 'sunshine' ? 0.68 : 1.0;
    const climateWindMult =
      this.climateEvent === 'blizzard' ? 1.55 : this.climateEvent === 'sunshine' ? 0.5 : 1.0;

    _targetBg.setHex(targetSkyHex);
    _targetFog.setHex(targetSkyHex);
    if (sunsetWarmth > 0.01) {
      _color.setHex(0xffc9a8);
      _targetBg.lerp(_color, sunsetWarmth);
      _targetFog.lerp(_color, sunsetWarmth);
    }

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(_targetBg, 1 - Math.exp(-2.2 * dt));
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(_targetFog, 1 - Math.exp(-2.2 * dt));
      const isFogPreset =
        this.weatherState.phase === 'morning_fog' || this.progress.worldTheme === 'morning_fog';
      const maxFog = isFogPreset
        ? this.mode === 'title'
          ? 0.0016
          : 0.0022
        : this.mode === 'title'
        ? 0.00018
        : 0.00024;
      const targetDensity = Math.min(
        maxFog,
        (isFogPreset ? Math.max(0.0016, prof.fogDensity) : prof.fogDensity) *
          themeDef.fogScale *
          (0.65 + 0.35 * sliderMult) *
          heavyMult *
          climateFogMult
      );
      this.scene.fog.density = THREE.MathUtils.damp(
        this.scene.fog.density,
        targetDensity,
        2,
        dt
      );
    }

    const targetKeyHex = this.climateEvent === 'sunshine' ? 0xffe0a8 : prof.keyColor;
    _color.setHex(targetKeyHex);
    if (sunsetWarmth > 0.01) {
      _colorB.setHex(0xffb884);
      _color.lerp(_colorB, sunsetWarmth * 1.4);
    }
    this.keyLight.color.lerp(_color, 1 - Math.exp(-2 * dt));
    this.keyLight.intensity = THREE.MathUtils.damp(
      this.keyLight.intensity,
      this.climateEvent === 'sunshine' ? prof.keyInt * 1.25 : prof.keyInt,
      2,
      dt
    );
    _colorB.setHex(themeDef.terrainHex);
    _color.setHex(prof.hemiGround).lerp(_colorB, 0.35);
    this.hemiLight.groundColor.lerp(_color, 1 - Math.exp(-2 * dt));

    // Dynamic Day/Night Shadow Caster Arc across biomes and weather phases
    const biomeAzimuth =
      this.neighborhood?.biome === 'dawn'
        ? 0.65
        : this.neighborhood?.biome === 'frost'
        ? 1.25
        : 2.35;
    const phaseElevation =
      this.weatherState.phase === 'morning'
        ? 25
        : this.weatherState.phase === 'flurry'
        ? 29
        : this.weatherState.phase === 'sunset'
        ? 16
        : 21;
    const az = biomeAzimuth + Math.sin(elapsed * 0.035) * 0.35;
    this.keyLight.position.set(
      this.camTargetX + Math.cos(az) * 26,
      phaseElevation,
      this.camTargetZ + Math.sin(az) * 26
    );
    this.keyLight.target.position.set(this.camTargetX, 0, this.camTargetZ);

    // Subtle real-time wind gust wave
    const gustWave = 0.65 + 0.45 * Math.sin(elapsed * 0.42) + 0.2 * Math.cos(elapsed * 1.1);
    const windScale =
      gustWave *
      this.liveWeatherMod.windMult *
      climateWindMult *
      (this.progress.heavyBlizzardMode ? 1.45 : 1.0) *
      Math.sqrt(sliderMult);
    this.weatherState.windX = prof.windX * windScale;
    this.weatherState.windZ = prof.windZ * windScale;
  }

  public setTouchJoystick(nx: number, ny: number) {
    this.touchMoveVec.x = nx;
    this.touchMoveVec.y = ny;
  }

  public triggerBoost() {
    this.boostQueued = true;
  }

  public setBoostHeld(held: boolean) {
    this.boostHeld = held;
    if (held && this.mode === 'playing') {
      this.boostQueued = true;
    }
  }

  public adjustZoom(delta: number) {
    this.camZoom = THREE.MathUtils.clamp(this.camZoom + delta, 0.72, 1.55);
    this.camera.zoom = this.camZoom;
    this.camera.updateProjectionMatrix();
  }

  public addComboParticles(x: number, y: number, z: number, comboLevel: number) {
    const count = Math.min(18, 4 + comboLevel);
    const palette =
      comboLevel >= 8
        ? [0xfbbf24, 0xfb7185, 0x38bdf8]
        : comboLevel >= 5
        ? [0xfde047, 0xc4b5fd, 0x6ee7b7]
        : [0x7dd3fc, 0xa7f3d0, 0xfef08a];
    for (let i = 0; i < count; i++) {
      const col = palette[i % palette.length];
      this.spawnTrailSpark(x, y + 0.25, z, col, 0.78 + Math.min(0.65, comboLevel * 0.06));
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    kind: Particle['kind'],
    spread = 2.6
  ) {
    let spawned = 0;
    for (let i = 0; i < this.maxParticles && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.kind = kind;
        p.x = x + (Math.random() - 0.5) * 0.5;
        p.y = y + Math.random() * 0.25;
        p.z = z + (Math.random() - 0.5) * 0.5;
        if (kind === 'smoke') {
          p.vx = this.weatherState.windX * 0.25 + (Math.random() - 0.5) * 0.3;
          p.vy = 1.15 + Math.random() * 0.65;
          p.vz = this.weatherState.windZ * 0.25 + (Math.random() - 0.5) * 0.3;
          p.maxLife = 1.2 + Math.random() * 0.5;
          p.size = 0.65 + Math.random() * 0.45;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const spd = 1.2 + Math.random() * spread;
          p.vx = Math.cos(ang) * spd;
          p.vy = 2.2 + Math.random() * 2.6;
          p.vz = Math.sin(ang) * spd;
          p.maxLife = 0.55 + Math.random() * 0.35;
          p.size = kind === 'gold' ? 0.95 : 0.7 + Math.random() * 0.65;
        }
        p.life = p.maxLife;
        spawned++;
      }
    }
  }

  private showToast(_msg: string) {
    // Zero distracting center-screen text overlays during active gameplay
    this.toastMessage = null;
    this.toastTimer = 0;
  }

  private spawnIceStormFrozenDrops(count = 2) {
    if (!this.neighborhood) return;
    const candidates = this.neighborhood.cells.filter((c) => {
      if (c.cottageId !== null) return false;
      const distTruck = Math.hypot(c.x - this.truckX, c.z - this.truckZ);
      return distTruck > 3.2 && distTruck < 13.5;
    });
    if (candidates.length === 0) return;
    for (let i = 0; i < count; i++) {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      if (!pick) continue;
      const spot = {
        id: this.neighborhood.powerCrates.length,
        kind: 'frozen' as const,
        x: pick.x,
        z: pick.z,
        collected: false,
        dropY: 5.5 + i * 1.4,
      };
      this.neighborhood.powerCrates.push(spot);
      const ref = createPowerCrateModel('frozen', this.shadowTex);
      ref.group.position.set(spot.x, 0.054 + spot.dropY, spot.z);
      this.worldGroup.add(ref.group);
      this.powerCrateMeshes.push(ref);
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = () => {
    this.contextLost = false;
    this.onResize();
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = Math.max(0.45, w / h);
    const baseFrustum = this.mode === 'title' ? 19.5 : this.frustumSize;
    const effFrustum = aspect < 1 ? baseFrustum / Math.max(0.66, aspect * 1.04) : baseFrustum;
    this.camera.left = (-effFrustum * aspect) / 2;
    this.camera.right = (effFrustum * aspect) / 2;
    this.camera.top = effFrustum / 2;
    this.camera.bottom = -effFrustum / 2;
    this.camera.updateProjectionMatrix();
    const maxDpr = this.isMobileGpu ? 1.5 : 2.0;
    const targetPr = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, maxDpr);
    const pr = Number(targetPr.toFixed(2));
    if (w !== this.lastResizeW || h !== this.lastResizeH || pr !== this.lastResizePr) {
      this.lastResizeW = w;
      this.lastResizeH = h;
      this.lastResizePr = pr;
      this.renderer.setPixelRatio(pr);
      this.renderer.setSize(w, h, false);
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    this.heldKeys.add(e.code);
    if (e.code === 'Space' && this.mode === 'playing') {
      e.preventDefault();
      this.boostQueued = true;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.mode === 'playing' || this.mode === 'paused') {
        this.callbacks.onTogglePause();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onWindowBlur = () => {
    this.heldKeys.clear();
    this.touchMoveVec.x = 0;
    this.touchMoveVec.y = 0;
    this.boostHeld = false;
    this.holdBoostActive = false;
  };

  private onWheel = (e: WheelEvent) => {
    const dir = e.deltaY > 0 ? -0.08 : 0.08;
    this.adjustZoom(dir);
  };

  private renderScene() {
    if (this.contextLost || this.disposed) return;
    try {
      this.renderer.render(this.scene, this.camera);
    } catch {
      // Prevent uncaught WebGL error from breaking animation loop scheduling
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext();
    if (
      this.isSoftwareGl &&
      typeof WebGL2RenderingContext !== 'undefined' &&
      gl instanceof WebGL2RenderingContext &&
      typeof gl.fenceSync === 'function'
    ) {
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (fence) {
        gl.flush();
        const poll = () => {
          if (this.disposed || this.contextLost) {
            try {
              gl.deleteSync(fence);
            } catch {
              // ignore
            }
            return;
          }
          const status = gl.clientWaitSync(fence, 0, 0);
          if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
            gl.deleteSync(fence);
            this.frameId = window.setTimeout(cb, 16);
          } else if (status === gl.WAIT_FAILED) {
            gl.deleteSync(fence);
            this.frameId = window.setTimeout(cb, 16);
          } else {
            this.fencePollId = window.setTimeout(poll, 4);
          }
        };
        this.fencePollId = window.setTimeout(poll, 4);
        return;
      }
    }
    this.frameId = requestAnimationFrame(cb);
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    this.crystalUniforms.uCrystalTime.value = elapsed;
    this.crystalUniforms.uSunDir.value
      .copy(this.keyLight.position)
      .sub(this.keyLight.target.position)
      .normalize();

    this.weatherCheckAccum += dt;
    if (this.weatherCheckAccum >= 10) {
      this.weatherCheckAccum = 0;
      this.refreshWeatherState(false);
    }
    this.blendWeatherAtmosphere(dt, elapsed);

    this.updateAmbientSnow(dt, elapsed);
    this.updateParticles(dt);
    this.updateTrailSparks(dt, elapsed);
    this.updateSwirlFrostAndDiamondDust(dt, elapsed);
    this.updateSnowIndentations(dt);
    this.updatePlowedGlows(dt, elapsed);
    this.updateBloomState(dt, elapsed);
    this.updateProps(dt, elapsed);

    if (this.mode === 'playing') {
      this.updateGameplay(dt, elapsed);
    } else if (this.mode === 'title') {
      this.titleOrbitAngle += dt * 0.14;
      const r = 22.5;
      this.camera.position.set(
        Math.cos(this.titleOrbitAngle) * r,
        16.5,
        Math.sin(this.titleOrbitAngle) * r
      );
      this.camera.lookAt(0, 0.4, 0);
    }

    this.renderScene();
    this.scheduleNextFrame();
  };

  private updateAmbientSnow(dt: number, elapsed: number) {
    const pos = this.ambientSnowPositions;
    const isTitleMode = this.mode === 'title';
    const playSnowCap = this.isMobileGpu ? 110 : 240;
    const activeCount = isTitleMode
      ? Math.min(this.isMobileGpu ? 44 : 72, Math.round(48 * Math.min(1.5, this.weatherState.snowfallIntensity)))
      : Math.min(playSnowCap, Math.round((this.isMobileGpu ? 88 : 135) * Math.min(1.8, this.weatherState.snowfallIntensity)));
    const wx = isTitleMode ? this.weatherState.windX * 0.35 : this.weatherState.windX;
    const wz = isTitleMode ? this.weatherState.windZ * 0.35 : this.weatherState.windZ;
    const turb = isTitleMode ? 0.35 : this.progress.heavyBlizzardMode ? 1.45 : 0.9;
    for (let i = 0; i < activeCount; i++) {
      const ix = i * 3;
      pos[ix + 1] -=
        dt * (1.2 + (i % 5) * 0.22) * (0.85 + Math.min(1.6, this.weatherState.snowfallIntensity) * 0.2);
      pos[ix] += (wx + Math.sin(elapsed * 1.15 + i * 0.7) * 0.45 * turb) * dt;
      pos[ix + 2] += (wz + Math.cos(elapsed * 0.95 + i * 0.6) * 0.38 * turb) * dt;
      if (pos[ix + 1] < 0) {
        pos[ix + 1] = 17 + Math.random() * 2;
        pos[ix] = this.camTargetX + (Math.random() - 0.5) * 56;
        pos[ix + 2] = this.camTargetZ + (Math.random() - 0.5) * 56;
      }
    }
    this.ambientSnowPoints.geometry.setDrawRange(0, activeCount);
    this.ambientSnowPoints.geometry.attributes.position.needsUpdate = true;
  }

  private updateParticles(dt: number) {
    let anyChanged = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _pos.set(0, -30, 0);
        _scale.set(0, 0, 0);
        _quat.identity();
        _mat4.compose(_pos, _quat, _scale);
        this.burstInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      if (p.kind !== 'smoke') {
        p.vy -= 9.2 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08 && p.kind !== 'smoke') {
        p.y = 0.08;
        p.vy *= -0.25;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      const ratio = p.life / p.maxLife;
      const s = p.size * Math.sin(ratio * Math.PI);
      _pos.set(p.x, p.y, p.z);
      _quat.identity();
      _scale.set(s, s, s);
      _mat4.compose(_pos, _quat, _scale);
      this.burstInstanced.setMatrixAt(i, _mat4);
      const colHex =
        p.kind === 'gold' ? 0xffe082 : p.kind === 'smoke' ? 0xe2e8f0 : 0xffffff;
      this.burstInstanced.setColorAt(i, _color.setHex(colHex));
    }
    if (anyChanged) {
      this.burstInstanced.instanceMatrix.needsUpdate = true;
      if (this.burstInstanced.instanceColor) {
        this.burstInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private spawnTrailSpark(x: number, y: number, z: number, colorHex: number, size: number) {
    for (let i = 0; i < this.maxTrailSparks; i++) {
      const s = this.trailSparks[i];
      if (!s.active) {
        s.active = true;
        s.x = x + (Math.random() - 0.5) * 0.55;
        s.y = y + Math.random() * 0.28;
        s.z = z + (Math.random() - 0.5) * 0.55;
        s.vx = (Math.random() - 0.5) * 0.9;
        s.vy = 0.65 + Math.random() * 1.1;
        s.vz = (Math.random() - 0.5) * 0.9;
        s.maxLife = 0.42 + Math.random() * 0.25;
        s.life = s.maxLife;
        s.size = size;
        s.colorHex = colorHex;
        return;
      }
    }
  }

  private updateTrailSparks(dt: number, elapsed: number) {
    let anyChanged = false;
    for (let i = 0; i < this.maxTrailSparks; i++) {
      const s = this.trailSparks[i];
      if (!s.active) continue;
      anyChanged = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        _pos.set(0, -30, 0);
        _scale.set(0, 0, 0);
        _quat.identity();
        _mat4.compose(_pos, _quat, _scale);
        this.trailInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const ratio = s.life / s.maxLife;
      const sc = s.size * Math.sin(ratio * Math.PI);
      _pos.set(s.x, s.y, s.z);
      _euler.set(elapsed * 4 + i, elapsed * 5 + i, 0);
      _quat.setFromEuler(_euler);
      _scale.set(sc, sc, sc);
      _mat4.compose(_pos, _quat, _scale);
      this.trailInstanced.setMatrixAt(i, _mat4);
      this.trailInstanced.setColorAt(i, _color.setHex(s.colorHex));
    }
    if (anyChanged) {
      this.trailInstanced.instanceMatrix.needsUpdate = true;
      if (this.trailInstanced.instanceColor) {
        this.trailInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private spawnSnowIndentation(
    x: number,
    y: number,
    z: number,
    yaw: number,
    speedRatio: number,
    isBoosting: boolean
  ) {
    for (let i = 0; i < this.maxIndentations; i++) {
      const ind = this.snowIndentations[i];
      if (!ind.active) {
        ind.active = true;
        ind.x = x;
        ind.y = y;
        ind.z = z;
        ind.yaw = yaw;
        ind.maxLife = 3.0; // transient indentation lasting 3 seconds
        ind.life = 3.0;
        // Vary size according to current vehicle speed and boost state
        const speedFactor = Math.min(2.0, Math.max(0.4, speedRatio));
        const boostMultiplier = isBoosting ? 1.55 : 1.0;
        ind.width = (0.35 + speedFactor * 0.28) * boostMultiplier;
        ind.length = (0.44 + speedFactor * 0.38) * boostMultiplier;
        ind.depthScale = (1.0 + speedFactor * 0.45) * (isBoosting ? 1.45 : 1.0);
        return;
      }
    }
  }

  private updateSnowIndentations(dt: number) {
    if (!this.indentInstanced) return;
    let anyChanged = false;
    for (let i = 0; i < this.maxIndentations; i++) {
      const ind = this.snowIndentations[i];
      if (!ind.active) continue;
      anyChanged = true;
      ind.life -= dt;
      if (ind.life <= 0) {
        ind.active = false;
        _pos.set(0, -30, 0);
        _scale.set(0, 0, 0);
        _quat.identity();
        _mat4.compose(_pos, _quat, _scale);
        this.indentInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      const lifeRatio = ind.life / ind.maxLife; // 1.0 -> 0.0 over 3.0s
      // Remains crisp initially, then gently flattens & fades
      const fade = Math.min(1.0, lifeRatio * 1.35);
      _pos.set(ind.x, ind.y, ind.z);
      _euler.set(0, ind.yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(ind.width * fade, ind.depthScale * fade, ind.length * fade);
      _mat4.compose(_pos, _quat, _scale);
      this.indentInstanced.setMatrixAt(i, _mat4);
    }
    if (anyChanged) {
      this.indentInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private resetDensePatchesAndPlowedGlows() {
    this.densePatchSpawnAccum = 2.5;
    this.inDensePatch = false;
    _pos.set(0, -30, 0);
    _scale.set(0, 0, 0);
    _quat.identity();
    _mat4.compose(_pos, _quat, _scale);

    for (let i = 0; i < this.maxDensePatches; i++) {
      this.densePatches[i].active = false;
      this.densePatches[i].deformAmount = 0;
      this.densePatches[i].clearedProgress = 0;
    }
    if (this.densePatchInstanced) {
      for (let i = 0; i < this.maxDensePatches * this.lumpsPerPatch; i++) {
        this.densePatchInstanced.setMatrixAt(i, _mat4);
      }
      this.densePatchInstanced.instanceMatrix.needsUpdate = true;
    }
    if (this.denseDeformParticlesInstanced) {
      for (let i = 0; i < this.maxDensePatches * this.deformParticlesPerPatch; i++) {
        this.denseDeformParticlesInstanced.setMatrixAt(i, _mat4);
      }
      this.denseDeformParticlesInstanced.instanceMatrix.needsUpdate = true;
    }
    if (this.plowedGlowInstanced) {
      for (let i = 0; i < this.maxPlowedGlows; i++) {
        this.plowedGlows[i].active = false;
        this.plowedGlowInstanced.setMatrixAt(i, _mat4);
      }
      this.plowedGlowInstanced.instanceMatrix.needsUpdate = true;
    }
    if (this.swirlFrostInstanced) {
      for (let i = 0; i < this.maxSwirlFrost; i++) {
        this.swirlFrostItems[i].active = false;
        this.swirlFrostInstanced.setMatrixAt(i, _mat4);
      }
      this.swirlFrostInstanced.instanceMatrix.needsUpdate = true;
    }
    if (this.diamondDustInstanced) {
      for (let i = 0; i < this.maxDiamondDust; i++) {
        this.diamondDustItems[i].active = false;
        this.diamondDustInstanced.setMatrixAt(i, _mat4);
      }
      this.diamondDustInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private spawnDenseSnowPatch() {
    if (!this.neighborhood || this.neighborhood.cells.length === 0) return;
    let activeCount = 0;
    let freeSlot = -1;
    for (let i = 0; i < this.maxDensePatches; i++) {
      if (this.densePatches[i].active) activeCount++;
      else if (freeSlot === -1) freeSlot = i;
    }
    const maxConcurrent =
      this.climateEvent === 'blizzard' || this.progress.heavyBlizzardMode ? 6 : 4;
    if (freeSlot === -1 || activeCount >= maxConcurrent) return;

    const cells = this.neighborhood.cells;
    for (let attempt = 0; attempt < 24; attempt++) {
      const pick = cells[Math.floor(Math.random() * cells.length)];
      if (!pick) continue;
      const dTruck = Math.hypot(pick.x - this.truckX, pick.z - this.truckZ);
      if (dTruck < 4.5 || dTruck > 17) continue;
      const overlaps = this.densePatches.some(
        (p) => p.active && Math.hypot(p.x - pick.x, p.z - pick.z) < 4.2
      );
      if (overlaps) continue;

      const patch = this.densePatches[freeSlot];
      patch.active = true;
      patch.x = pick.x;
      patch.z = pick.z;
      patch.radius = 1.35 + Math.random() * 0.45;
      patch.maxLife = 15 + Math.random() * 7;
      patch.life = patch.maxLife;
      patch.deformAmount = 0;
      patch.clearedProgress = 0;
      patch.seedOffset = Math.random() * Math.PI * 2;
      return;
    }
  }

  private updateDenseSnowPatches(dt: number, elapsed: number) {
    if (!this.densePatchInstanced || !this.denseDeformParticlesInstanced) return;

    const spawnPeriod =
      this.climateEvent === 'blizzard' || this.progress.heavyBlizzardMode ? 2.6 : 4.8;
    this.densePatchSpawnAccum += dt;
    if (this.densePatchSpawnAccum >= spawnPeriod) {
      this.densePatchSpawnAccum = 0;
      this.spawnDenseSnowPatch();
    }

    const themeDef = WORLD_THEMES[this.progress.worldTheme] || WORLD_THEMES.winter;
    const baseHex = themeDef.driftColors[2];
    const topHex = themeDef.driftColors[0];
    let anyMatrixDirty = false;
    let truckSlowedByPatch = false;

    for (let pIdx = 0; pIdx < this.maxDensePatches; pIdx++) {
      const patch = this.densePatches[pIdx];
      if (!patch.active) {
        if (!patch.wasZeroed) {
          patch.wasZeroed = true;
          anyMatrixDirty = true;
          _pos.set(0, -30, 0);
          _scale.set(0, 0, 0);
          _quat.identity();
          _mat4.compose(_pos, _quat, _scale);
          for (let l = 0; l < this.lumpsPerPatch; l++) {
            this.densePatchInstanced.setMatrixAt(pIdx * this.lumpsPerPatch + l, _mat4);
          }
          for (let d = 0; d < this.deformParticlesPerPatch; d++) {
            this.denseDeformParticlesInstanced.setMatrixAt(
              pIdx * this.deformParticlesPerPatch + d,
              _mat4
            );
          }
        }
        continue;
      }
      patch.wasZeroed = false;
      anyMatrixDirty = true;
      patch.life -= dt;
      const dist = Math.hypot(this.truckX - patch.x, this.truckZ - patch.z);
      const isDrivenThrough = dist < patch.radius + 0.6 && patch.clearedProgress < 1;

      if (isDrivenThrough) {
        truckSlowedByPatch = true;
        patch.deformAmount = Math.min(1, patch.deformAmount + dt * 3.8);
        const clearRate = this.boostActiveTimer > 0 || this.feverActive ? 1.55 : 0.85;
        patch.clearedProgress = Math.min(1, patch.clearedProgress + dt * clearRate);
        if (this.truckSpeed > 0.45) {
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.065);
          if (Math.random() < 0.35) {
            this.spawnBurst(patch.x, 0.32, patch.z, 2, 'snow', 2.2);
          }
        }
        if (patch.clearedProgress >= 1) {
          patch.active = false;
          const bonusFlakes = Math.max(
            6,
            Math.round(8 * Math.max(1, this.progress.streakMultiplier || 1))
          );
          this.runSnowflakes += bonusFlakes;
          this.pendingFlakeBank += bonusFlakes;
          this.runScore += 120 * this.combo;
          this.spawnBurst(patch.x, 0.42, patch.z, 10, this.feverActive ? 'gold' : 'snow', 3.0);
          continue;
        }
      } else {
        patch.deformAmount = Math.max(0, patch.deformAmount - dt * 0.7);
      }

      if (patch.life <= 0) {
        patch.active = false;
        continue;
      }

      const ageFrac = 1 - patch.life / patch.maxLife;
      const lifeEnvelope =
        ageFrac < 0.1
          ? ageFrac / 0.1
          : patch.life < 1.5
          ? Math.max(0, patch.life / 1.5)
          : 1;
      const remainScale = Math.max(0.18, 1 - patch.clearedProgress * 0.72) * lifeEnvelope;
      const squashY = 1 - patch.deformAmount * 0.68;
      const splayXZ = 1 + patch.deformAmount * 0.42;
      const gy = groundHeightAt(patch.x, patch.z);

      for (let l = 0; l < this.lumpsPerPatch; l++) {
        const ang = (l / this.lumpsPerPatch) * Math.PI * 2 + patch.seedOffset;
        const radial = l === 0 ? 0 : 0.42 * patch.radius * (1 + patch.deformAmount * 0.25);
        const lx = patch.x + Math.cos(ang) * radial;
        const lz = patch.z + Math.sin(ang) * radial;
        const lumpSize = (l === 0 ? 1.18 : 0.78) * (patch.radius / 1.5) * remainScale;
        _pos.set(lx, gy + 0.052, lz);
        _euler.set(
          patch.deformAmount * 0.18 * Math.sin(elapsed * 14 + l),
          ang,
          patch.deformAmount * 0.18 * Math.cos(elapsed * 14 + l)
        );
        _quat.setFromEuler(_euler);
        _scale.set(lumpSize * splayXZ, lumpSize * 0.62 * squashY, lumpSize * splayXZ);
        _mat4.compose(_pos, _quat, _scale);
        const idx = pIdx * this.lumpsPerPatch + l;
        this.densePatchInstanced.setMatrixAt(idx, _mat4);
        _colorB.setHex(0xcffafe);
        _color.setHex(baseHex).lerp(_colorB, 0.28 + patch.deformAmount * 0.22);
        this.densePatchInstanced.setColorAt(idx, _color);
      }

      for (let d = 0; d < this.deformParticlesPerPatch; d++) {
        const ang = (d / this.deformParticlesPerPatch) * Math.PI * 2 + patch.seedOffset * 0.5;
        const pushOut = patch.deformAmount * (0.45 + (d % 3) * 0.22);
        const distR = (0.35 + (d % 4) * 0.26) * patch.radius + pushOut;
        const px = patch.x + Math.cos(ang) * distR;
        const pz = patch.z + Math.sin(ang) * distR;
        const heaveY =
          0.16 * remainScale +
          patch.deformAmount * (0.28 + Math.abs(Math.sin(elapsed * 16 + d)) * 0.22);
        const pScale = (0.8 + (d % 3) * 0.25) * remainScale;
        _pos.set(px, gy + heaveY, pz);
        _euler.set(elapsed * 2 + d, ang, patch.deformAmount * 1.4);
        _quat.setFromEuler(_euler);
        _scale.set(pScale, pScale * (1 - patch.deformAmount * 0.3), pScale);
        _mat4.compose(_pos, _quat, _scale);
        const idx = pIdx * this.deformParticlesPerPatch + d;
        this.denseDeformParticlesInstanced.setMatrixAt(idx, _mat4);
        this.denseDeformParticlesInstanced.setColorAt(idx, _color.setHex(topHex));
      }
    }

    this.inDensePatch = truckSlowedByPatch;
    if (anyMatrixDirty || truckSlowedByPatch) {
      this.densePatchInstanced.instanceMatrix.needsUpdate = true;
      if (this.densePatchInstanced.instanceColor) {
        this.densePatchInstanced.instanceColor.needsUpdate = true;
      }
      this.denseDeformParticlesInstanced.instanceMatrix.needsUpdate = true;
      if (this.denseDeformParticlesInstanced.instanceColor) {
        this.denseDeformParticlesInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private spawnPlowedGlow(x: number, y: number, z: number) {
    if (!this.plowedGlowInstanced) return;
    const slot = this.plowedGlows[this.plowedGlowCursor];
    this.plowedGlowCursor = (this.plowedGlowCursor + 1) % this.maxPlowedGlows;

    const theme = this.progress.worldTheme;
    const wakeHex = this.feverActive
      ? 0xfde047
      : theme === 'jungle'
      ? 0x6ee7b7
      : theme === 'desert'
      ? 0xfcd34d
      : theme === 'ocean'
      ? 0x22d3ee
      : theme === 'sakura'
      ? 0xf9a8d4
      : 0xbae6fd;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.maxLife = 3.2;
    slot.life = slot.maxLife;
    slot.colorHex = wakeHex;
  }

  private updatePlowedGlows(dt: number, elapsed: number) {
    if (!this.plowedGlowInstanced) return;
    let anyChanged = false;
    const hdrGain = this.feverActive ? 1.02 : 0.78;

    for (let i = 0; i < this.maxPlowedGlows; i++) {
      const g = this.plowedGlows[i];
      if (!g.active) continue;
      anyChanged = true;
      g.life -= dt;
      if (g.life <= 0) {
        g.active = false;
        _pos.set(0, -30, 0);
        _scale.set(0, 0, 0);
        _quat.identity();
        _mat4.compose(_pos, _quat, _scale);
        this.plowedGlowInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      const ratio = g.life / g.maxLife;
      const pulse = 0.88 + Math.sin(elapsed * 6 + i * 0.4) * 0.12;
      const sc = (0.72 + ratio * 0.36) * pulse;
      _pos.set(g.x, g.y, g.z);
      _quat.identity();
      _scale.set(sc, 1, sc);
      _mat4.compose(_pos, _quat, _scale);
      this.plowedGlowInstanced.setMatrixAt(i, _mat4);
      _color.setHex(g.colorHex).multiplyScalar(Math.max(0.25, ratio * hdrGain));
      this.plowedGlowInstanced.setColorAt(i, _color);
    }

    if (anyChanged) {
      this.plowedGlowInstanced.instanceMatrix.needsUpdate = true;
      if (this.plowedGlowInstanced.instanceColor) {
        this.plowedGlowInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private spawnSwirlFrost(x: number, y: number, z: number, colorHex: number, size: number) {
    if (!this.swirlFrostInstanced) return;
    const s = this.swirlFrostItems[this.swirlFrostCursor];
    this.swirlFrostCursor = (this.swirlFrostCursor + 1) % this.maxSwirlFrost;
    s.active = true;
    s.x = x;
    s.y = y;
    s.z = z;
    const ang = Math.random() * Math.PI * 2;
    const drift = 0.65 + Math.random() * 1.15;
    s.vx = this.weatherState.windX * 0.4 + Math.cos(ang) * drift;
    s.vz = this.weatherState.windZ * 0.4 + Math.sin(ang) * drift;
    s.spin = Math.random() * Math.PI * 2;
    s.spinSpeed = (Math.random() > 0.5 ? 1 : -1) * (3.8 + Math.random() * 3.4);
    s.maxLife = 0.9 + Math.random() * 0.5;
    s.life = s.maxLife;
    s.size = size;
    s.colorHex = colorHex;
  }

  private spawnCrystalSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size: number,
    maxLife = 0.58
  ) {
    if (!this.diamondDustInstanced) return;
    const d = this.diamondDustItems[this.diamondDustCursor];
    this.diamondDustCursor = (this.diamondDustCursor + 1) % this.maxDiamondDust;
    d.active = true;
    d.x = x;
    d.y = y;
    d.z = z;
    d.vx = vx;
    d.vy = vy;
    d.vz = vz;
    d.maxLife = maxLife;
    d.life = maxLife;
    d.size = size;
    d.phase = Math.random() * Math.PI * 2;
    d.colorHex = colorHex;
  }

  private spawnDiamondDust(x: number, y: number, z: number, colorHex: number, size: number) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 0.9 + Math.random() * 2.1;
    this.spawnCrystalSpark(
      x,
      y,
      z,
      Math.cos(ang) * rad + this.weatherState.windX * 0.25,
      0.95 + Math.random() * 1.45,
      Math.sin(ang) * rad + this.weatherState.windZ * 0.25,
      colorHex,
      size,
      0.68 + Math.random() * 0.42
    );
  }

  private updateSwirlFrostAndDiamondDust(dt: number, elapsed: number) {
    if (this.swirlFrostInstanced) {
      let swirlDirty = false;
      for (let i = 0; i < this.maxSwirlFrost; i++) {
        const s = this.swirlFrostItems[i];
        if (!s.active) continue;
        swirlDirty = true;
        s.life -= dt;
        if (s.life <= 0) {
          s.active = false;
          _pos.set(0, -30, 0);
          _scale.set(0, 0, 0);
          _quat.identity();
          _mat4.compose(_pos, _quat, _scale);
          this.swirlFrostInstanced.setMatrixAt(i, _mat4);
          continue;
        }
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        s.spin += s.spinSpeed * dt;
        const progress = 1 - s.life / s.maxLife;
        const envelope = Math.sin(progress * Math.PI);
        const sc = s.size * (0.65 + progress * 0.95) * envelope;
        _pos.set(s.x, s.y, s.z);
        _euler.set(0, s.spin, 0);
        _quat.setFromEuler(_euler);
        _scale.set(sc, 1, sc);
        _mat4.compose(_pos, _quat, _scale);
        this.swirlFrostInstanced.setMatrixAt(i, _mat4);
        _color.setHex(s.colorHex).multiplyScalar(0.45 + envelope * 0.45);
        this.swirlFrostInstanced.setColorAt(i, _color);
      }
      if (swirlDirty) {
        this.swirlFrostInstanced.instanceMatrix.needsUpdate = true;
        if (this.swirlFrostInstanced.instanceColor) {
          this.swirlFrostInstanced.instanceColor.needsUpdate = true;
        }
      }
    }

    if (this.diamondDustInstanced) {
      let dustDirty = false;
      for (let i = 0; i < this.maxDiamondDust; i++) {
        const d = this.diamondDustItems[i];
        if (!d.active) continue;
        dustDirty = true;
        d.life -= dt;
        if (d.life <= 0) {
          d.active = false;
          _pos.set(0, -30, 0);
          _scale.set(0, 0, 0);
          _quat.identity();
          _mat4.compose(_pos, _quat, _scale);
          this.diamondDustInstanced.setMatrixAt(i, _mat4);
          continue;
        }
        d.vy -= 1.2 * dt;
        d.x += d.vx * dt;
        d.y = Math.max(0.12, d.y + d.vy * dt);
        d.z += d.vz * dt;
        const ratio = d.life / d.maxLife;
        const glint = 0.35 + 0.95 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 22 + d.phase), 2);
        const sc = d.size * Math.sin(ratio * Math.PI) * glint;
        _pos.set(d.x, d.y, d.z);
        _euler.set(elapsed * 7 + d.phase, elapsed * 9 + d.phase, 0);
        _quat.setFromEuler(_euler);
        _scale.set(sc, sc * 1.45, sc);
        _mat4.compose(_pos, _quat, _scale);
        this.diamondDustInstanced.setMatrixAt(i, _mat4);
        _color.setHex(d.colorHex).multiplyScalar(0.95 + glint * 0.75);
        this.diamondDustInstanced.setColorAt(i, _color);
      }
      if (dustDirty) {
        this.diamondDustInstanced.instanceMatrix.needsUpdate = true;
        if (this.diamondDustInstanced.instanceColor) {
          this.diamondDustInstanced.instanceColor.needsUpdate = true;
        }
      }
    }
  }

  private updateBloomState(dt: number, elapsed: number) {
    // Dynamic high-contrast snowplow outline when inside dense snow patches
    const targetOutline = this.mode === 'playing' && this.inDensePatch ? 1.0 : 0.0;
    this.outlineAlpha = THREE.MathUtils.damp(this.outlineAlpha, targetOutline, 9, dt);
    const showOutline = this.outlineAlpha > 0.02;
    this.truck.outlineMat.opacity = this.outlineAlpha * 0.92;
    const pulseShift = 0.5 + 0.5 * Math.sin(elapsed * 8);
    this.truck.outlineMat.color.setHex(pulseShift > 0.5 ? 0x38bdf8 : 0xfbbf24);
    for (let i = 0; i < this.truck.outlineMeshes.length; i++) {
      this.truck.outlineMeshes[i].visible = showOutline;
    }
  }

  private updateProps(dt: number, elapsed: number) {
    if (this.goldenInstanced) {
      for (let i = 0; i < this.goldenCellIds.length; i++) {
        const cell = this.neighborhood.cells[this.goldenCellIds[i]];
        if (!cell || !cell.hasGoldenFlake) {
          _pos.set(0, -30, 0);
          _scale.set(0, 0, 0);
        } else {
          _pos.set(cell.x, 1.05 + Math.sin(elapsed * 3.0 + i) * 0.16, cell.z);
          _scale.set(1, 1, 1);
        }
        _euler.set(0, elapsed * 2.2 + i, 0);
        _quat.setFromEuler(_euler);
        _mat4.compose(_pos, _quat, _scale);
        this.goldenInstanced.setMatrixAt(i, _mat4);
      }
      this.goldenInstanced.instanceMatrix.needsUpdate = true;
    }

    // Bounce & spin unopened Gift Crates
    this.neighborhood.gifts.forEach((g, idx) => {
      const mesh = this.giftMeshes[idx];
      if (!mesh) return;
      if (g.opened) {
        mesh.visible = false;
      } else {
        mesh.position.y = 0.055 + Math.abs(Math.sin(elapsed * 2.5 + idx)) * 0.14;
        mesh.rotation.y = elapsed * 0.9 + idx;
      }
    });

    // Flicker Hearth Flames
    this.hearthRefs.forEach((h, idx) => {
      const flick = 0.85 + Math.sin(elapsed * 14 + idx * 2) * 0.18;
      h.flameMesh.scale.set(flick, 0.88 + Math.cos(elapsed * 11 + idx) * 0.2, flick);
      if (h.light) {
        h.light.intensity = 1.6 + Math.sin(elapsed * 12 + idx) * 0.45;
      }
    });

    // Animate waving snowmen
    this.neighborhood.snowmen.forEach((spot, idx) => {
      const ref = this.snowmanRefs[idx];
      if (!ref) return;
      if (spot.waveAnim > 0) {
        spot.waveAnim = Math.max(0, spot.waveAnim - dt);
        const w = Math.sin(elapsed * 16) * 0.55;
        ref.armLeft.rotation.z = w + 0.5;
        ref.armRight.rotation.z = -w - 0.5;
        ref.headGroup.rotation.z = Math.sin(elapsed * 10) * 0.15;
        ref.group.position.y =
          groundHeightAt(spot.x, spot.z) + Math.abs(Math.sin(elapsed * 8)) * 0.14;
      } else {
        ref.armLeft.rotation.z = THREE.MathUtils.damp(ref.armLeft.rotation.z, 0, 6, dt);
        ref.armRight.rotation.z = THREE.MathUtils.damp(ref.armRight.rotation.z, 0, 6, dt);
        ref.headGroup.rotation.z = THREE.MathUtils.damp(ref.headGroup.rotation.z, 0, 6, dt);
        ref.group.position.y = THREE.MathUtils.damp(
          ref.group.position.y,
          groundHeightAt(spot.x, spot.z),
          8,
          dt
        );
      }
    });

    // Animate Heavy Snowdrift Obstacle Mounds
    this.neighborhood.heavyDrifts.forEach((hd, idx) => {
      const mesh = this.heavyDriftMeshes[idx];
      if (!mesh) return;
      if (hd.broken) {
        hd.breakAnim = Math.min(1, hd.breakAnim + dt * 5.2);
        const s = Math.max(0, 1 - hd.breakAnim);
        mesh.group.scale.set(1 + hd.breakAnim * 0.35, s, 1 + hd.breakAnim * 0.35);
        mesh.ringMat.opacity = 0.45 * s;
        if (hd.breakAnim >= 1) mesh.group.visible = false;
      } else {
        const canBreakNow =
          this.boostActiveTimer > 0 ||
          this.holdBoostActive ||
          this.feverActive ||
          this.progress.bladeLevel >= 3;
        mesh.ringMat.color.setHex(canBreakNow ? 0xfde047 : 0x38bdf8);
        mesh.ringMat.opacity = 0.34 + 0.22 * (0.5 + 0.5 * Math.sin(elapsed * 4.5 + idx));
      }
    });

    // Tick Power-Up Buff Timers
    if (this.turboBuffTimer > 0) this.turboBuffTimer = Math.max(0, this.turboBuffTimer - dt);
    if (this.magnetBuffTimer > 0) this.magnetBuffTimer = Math.max(0, this.magnetBuffTimer - dt);
    if (this.wideBladeBuffTimer > 0)
      this.wideBladeBuffTimer = Math.max(0, this.wideBladeBuffTimer - dt);
    if (this.frozenBuffTimer > 0) this.frozenBuffTimer = Math.max(0, this.frozenBuffTimer - dt);

    // Animate & check Power-Up Crates (Turbo, Magnet, Wide Blade, Frozen Ice-Speed)
    this.neighborhood.powerCrates.forEach((pc, idx) => {
      const ref = this.powerCrateMeshes[idx];
      if (!ref || pc.collected) return;
      if ((pc.dropY ?? 0) > 0) {
        const nextDrop = Math.max(0, (pc.dropY ?? 0) - 9.5 * dt);
        pc.dropY = nextDrop;
        ref.group.position.y = 0.054 + nextDrop;
        if (nextDrop === 0) {
          this.spawnBurst(pc.x, 0.35, pc.z, 10, 'snow', 3.4);
          cozyAudio.playIceCrack();
        }
      }
      ref.core.rotation.y = elapsed * (pc.kind === 'frozen' ? 2.8 : 2.1) + idx;
      ref.core.position.y = 0.68 + Math.sin(elapsed * 3.4 + idx) * 0.12;
      ref.ringMat.opacity = 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(elapsed * 5 + idx));
      if ((pc.dropY ?? 0) < 0.8 && Math.hypot(this.truckX - pc.x, this.truckZ - pc.z) < 1.75) {
        pc.collected = true;
        ref.group.visible = false;
        if (pc.kind === 'turbo') {
          this.turboBuffTimer = 8.0;
          cozyAudio.playCratePickup();
          hapticManager.trigger('cratePickup', this.progress.hapticsEnabled);
          this.spawnBurst(pc.x, 0.72, pc.z, 16, 'gold', 4.4);
        } else if (pc.kind === 'frozen') {
          this.frozenBuffTimer = 8.0;
          cozyAudio.playFrozenCratePickup();
          hapticManager.trigger('frozenPickup', this.progress.hapticsEnabled);
          this.spawnBurst(pc.x, 0.78, pc.z, 20, 'snow', 5.2);
          this.spawnBurst(pc.x, 0.85, pc.z, 10, 'gold', 3.6);
        } else if (pc.kind === 'magnet') {
          this.magnetBuffTimer = 10.0;
          cozyAudio.playCratePickup();
          hapticManager.trigger('cratePickup', this.progress.hapticsEnabled);
          this.spawnBurst(pc.x, 0.72, pc.z, 16, 'snow', 4.2);
        } else {
          this.wideBladeBuffTimer = 10.0;
          cozyAudio.playCratePickup();
          hapticManager.trigger('cratePickup', this.progress.hapticsEnabled);
          this.spawnBurst(pc.x, 0.72, pc.z, 16, 'gold', 4.2);
        }
        this.runScore += (pc.kind === 'frozen' ? 300 : 200) * this.combo;
        this.boostCharge = Math.min(1, this.boostCharge + 0.4);
        this.callbacks.onPickupEvent?.('crate');
      }
    });

    // Animate & check Snow Ramps (airtime hop + sparks + bonus flakes)
    this.neighborhood.snowRamps.forEach((sr, idx) => {
      const ref = this.snowRampMeshes[idx];
      if (sr.cooldownSec > 0) sr.cooldownSec = Math.max(0, sr.cooldownSec - dt);
      if (ref) {
        ref.chevronMat.opacity = 0.6 + 0.38 * (0.5 + 0.5 * Math.sin(elapsed * 6.2 + idx));
      }
      if (
        sr.cooldownSec <= 0 &&
        this.truckHopY <= 0.08 &&
        this.truckSpeed > 2.2 &&
        Math.hypot(this.truckX - sr.x, this.truckZ - sr.z) < 1.48
      ) {
        sr.cooldownSec = 3.2;
        this.truckHopVy = 5.6;
        cozyAudio.playRampJump();
        hapticManager.trigger('rampJump', this.progress.hapticsEnabled);
        const bonusFlakes = 15;
        this.runSnowflakes += bonusFlakes;
        this.pendingFlakeBank += bonusFlakes;
        this.runScore += 180 * this.combo;
        this.spawnBurst(sr.x, 0.45, sr.z, 14, 'snow', 4.4);
        this.spawnBurst(sr.x, 0.65, sr.z, 7, 'gold', 3.4);
        this.callbacks.onPickupEvent?.('ramp');
      }
    });

    // Animate & check Bonus Archway Gates
    this.neighborhood.bonusGates.forEach((bg, idx) => {
      const ref = this.bonusGateMeshes[idx];
      if (ref && !bg.passed) {
        ref.barMat.emissiveIntensity = 1.15 + 0.45 * Math.sin(elapsed * 5.0 + idx);
        ref.stripMat.opacity = 0.45 + 0.25 * Math.sin(elapsed * 4.2 + idx);
      }
      if (!bg.passed && Math.hypot(this.truckX - bg.x, this.truckZ - bg.z) < 1.68) {
        bg.passed = true;
        if (ref) {
          ref.barMat.emissiveIntensity = 0.25;
          ref.barMat.color.setHex(0x38bdf8);
          ref.stripMat.opacity = 0.14;
        }
        this.combo = Math.min(25, this.combo + 1);
        if (this.combo > this.maxRunCombo) this.maxRunCombo = this.combo;
        this.comboTimer = Math.max(this.comboTimer, 3.2);
        this.runScore += 150 * this.combo;
        const bonusFlakes = 10;
        this.runSnowflakes += bonusFlakes;
        this.pendingFlakeBank += bonusFlakes;
        cozyAudio.playBonusGate();
        hapticManager.trigger('gatePass', this.progress.hapticsEnabled);
        this.spawnBurst(bg.x, 1.4, bg.z, 14, 'gold', 4.0);
        this.callbacks.onPickupEvent?.('gate');
      }
    });

    // Coin chain decay
    if (this.coinChainTimer > 0) {
      this.coinChainTimer = Math.max(0, this.coinChainTimer - dt);
      if (this.coinChainTimer === 0) this.coinChain = 0;
    }

    const equippedChassisDef =
      TRUCK_CHASSIS_CATALOG.find((c) => c.id === this.progress.equippedChassis) ||
      TRUCK_CHASSIS_CATALOG[0];

    // Animate & check Giant Boss Snowdrifts
    this.neighborhood.bossDrifts.forEach((bd, idx) => {
      const ref = this.bossDriftMeshes[idx];
      if (!ref || bd.defeated) return;
      if (bd.hitCooldown > 0) bd.hitCooldown = Math.max(0, bd.hitCooldown - dt);
      const hpRatio = Math.max(0.28, bd.hp / bd.maxHp);
      ref.mound.scale.setScalar(0.58 + hpRatio * 0.42 + Math.sin(elapsed * 3.8 + idx) * 0.025);
      ref.ringMat.opacity = 0.55 + Math.sin(elapsed * 5.2 + idx) * 0.25;
      ref.crystalMat.emissiveIntensity = 0.75 + Math.sin(elapsed * 4.5 + idx) * 0.35;

      const dist = Math.hypot(this.truckX - bd.x, this.truckZ - bd.z);
      if (dist < bd.radius + 1.05 && bd.hitCooldown <= 0) {
        bd.hitCooldown = 0.48;
        const damage =
          (this.frozenBuffTimer > 0 || this.turboBuffTimer > 0 || this.boostActiveTimer > 0
            ? 2
            : 1) * (equippedChassisDef.bossSmashMult >= 1.8 ? 2 : 1);
        bd.hp = Math.max(0, bd.hp - damage);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
        if (bd.hp <= 0) {
          bd.defeated = true;
          ref.group.visible = false;
          const bonusFlakes = 35;
          this.combo = Math.min(25, this.combo + 3);
          if (this.combo > this.maxRunCombo) this.maxRunCombo = this.combo;
          this.comboTimer = Math.max(this.comboTimer, 3.8);
          this.runScore += 450 * this.combo;
          this.runSnowflakes += bonusFlakes;
          this.pendingFlakeBank += bonusFlakes;
          cozyAudio.playBossShatter();
          hapticManager.trigger('trophyUnlock', this.progress.hapticsEnabled);
          this.spawnBurst(bd.x, 1.0, bd.z, 26, 'gold', 5.2);
          this.spawnBurst(bd.x, 0.9, bd.z, 20, 'snow', 4.8);
          this.callbacks.onPickupEvent?.('boss');
        } else {
          // Gentle knockback bounce + crunch
          const nx = dist > 0.01 ? (this.truckX - bd.x) / dist : 0;
          const nz = dist > 0.01 ? (this.truckZ - bd.z) / dist : 1;
          this.truckX += nx * 0.55;
          this.truckZ += nz * 0.55;
          this.truckSpeed *= 0.45;
          this.runScore += 120 * this.combo;
          cozyAudio.playBossHit();
          hapticManager.trigger('cratePickup', this.progress.hapticsEnabled);
          this.spawnBurst(bd.x, 0.85, bd.z, 14, 'snow', 3.8);
        }
      }
    });

    // Animate & collect Golden Coin Trails
    const coinGrabRadius =
      1.65 +
      (this.magnetBuffTimer > 0 ? 1.55 : 0) +
      equippedChassisDef.magnetAdd * 0.7;
    this.neighborhood.coins.forEach((coin, idx) => {
      const mesh = this.coinMeshes[idx];
      if (!mesh || coin.collected) return;
      mesh.rotation.y = elapsed * 2.8 + coin.phase;
      mesh.position.y = 0.62 + Math.sin(elapsed * 4.2 + coin.phase) * 0.14;
      if (Math.hypot(this.truckX - coin.x, this.truckZ - coin.z) < coinGrabRadius) {
        coin.collected = true;
        mesh.visible = false;
        this.coinChain = Math.min(20, this.coinChain + 1);
        this.coinChainTimer = 3.2;
        const flakeGain = this.progress.equippedChassis === 'retro' ? 6 : 4;
        this.runSnowflakes += flakeGain;
        this.pendingFlakeBank += flakeGain;
        this.comboTimer = Math.max(this.comboTimer, 2.8);
        if (this.coinChain % 4 === 0) {
          this.combo = Math.min(25, this.combo + 1);
          if (this.combo > this.maxRunCombo) this.maxRunCombo = this.combo;
        }
        this.runScore += (50 + this.coinChain * 15) * this.combo;
        cozyAudio.playCoinChime(this.coinChain - 1);
        hapticManager.trigger('goldFlake', this.progress.hapticsEnabled);
        this.spawnBurst(coin.x, 0.7, coin.z, 6, 'gold', 2.6);
        this.callbacks.onPickupEvent?.('coin');
      }
    });

    // Orient floating 3D objective arrow toward nearest boss / unlit cabin / crate / snow
    if (this.objectiveArrow && this.mode === 'playing') {
      const nearest = this.findNearestObjective();
      if (nearest) {
        this.objectiveArrow.group.visible = true;
        this.objectiveArrow.group.position.set(
          this.truckX,
          1.72 + Math.sin(elapsed * 4.0) * 0.12 + this.truckHopY,
          this.truckZ
        );
        this.objectiveArrow.group.rotation.y = Math.atan2(
          nearest.x - this.truckX,
          nearest.z - this.truckZ
        );
        this.objectiveArrow.mat.color.setHex(
          nearest.kind === 'boss'
            ? 0xf43f5e
            : nearest.kind === 'cabin'
            ? 0xfbbf24
            : nearest.kind === 'crate'
            ? 0x22d3ee
            : 0xe0f2fe
        );
      } else {
        this.objectiveArrow.group.visible = false;
      }
    } else if (this.objectiveArrow) {
      this.objectiveArrow.group.visible = false;
    }

    // Integrate ramp airtime gravity
    if (this.truckHopY > 0 || this.truckHopVy > 0) {
      this.truckHopVy -= 16.5 * dt;
      this.truckHopY += this.truckHopVy * dt;
      if (this.truckHopY <= 0) {
        this.truckHopY = 0;
        this.truckHopVy = 0;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.08);
        this.spawnBurst(this.truckX, 0.18, this.truckZ, 8, 'snow', 2.8);
      }
    }

    // Enhanced Cozy Cabin Lighting & Warm Glowing Animated Window Frames
    const profNow = WEATHER_PROFILES[this.weatherState.phase];
    const cabinLightsNight = this.progress.darkMode || profNow.nightLights;
    const warmKeyframes = [0xff9e3d, 0xffbe55, 0xffe08a, 0xffad42];
    this.neighborhood.cottages.forEach((spot, idx) => {
      const ref = this.cottageRefs[idx];
      if (!ref) return;
      const driveFrac =
        spot.totalDrivewayCells > 0
          ? Math.min(1, spot.clearedDrivewayCells / spot.totalDrivewayCells)
          : 0;
      const nearbyTotal = this.cottageNearbyTotals[idx] ?? 1;
      const nearbyFrac = Math.min(1, (this.cottageNearbyCleared[idx] ?? 0) / Math.max(1, nearbyTotal));
      const pathProgress = Math.max(driveFrac, nearbyFrac);
      const proximityWarmth =
        Math.max(0, 1 - Math.hypot(this.truckX - spot.x, this.truckZ - spot.z) / 9.5) * 0.55;

      // Progressive multi-frame window activation as snow clears nearby
      for (let w = 0; w < ref.windowPaneMats.length; w++) {
        const paneMat = ref.windowPaneMats[w];
        const haloMat = ref.windowHaloMats[w];
        const haloMesh = ref.windowHalos[w];
        const activationGate = w * 0.22; // 0.0 (left), 0.22 (right), 0.44 (side)
        const windowWarmth = spot.lit
          ? 1
          : Math.max(0, Math.min(1, (pathProgress + proximityWarmth * 0.65 - activationGate) * 1.9));

        const frameIdx = Math.floor((elapsed * 3.4 + idx * 1.3 + w * 0.9) % warmKeyframes.length);
        const hearthWave =
          0.9 +
          0.12 * Math.sin(elapsed * 5.2 + idx * 1.7 + w * 1.15) +
          0.06 * Math.cos(elapsed * 11.4 + idx * 2.3 + w * 0.7);
        const targetIntensity = spot.lit
          ? (cabinLightsNight ? 2.3 : 1.75) * hearthWave
          : (cabinLightsNight ? 0.85 : 0.28) + windowWarmth * 1.55 * hearthWave;

        paneMat.emissiveIntensity = THREE.MathUtils.damp(
          paneMat.emissiveIntensity,
          targetIntensity,
          6,
          dt
        );
        if (windowWarmth > 0.15 || spot.lit) {
          paneMat.emissive.setHex(warmKeyframes[frameIdx]);
        }

        if (haloMat && haloMesh) {
          const targetHaloOpacity = spot.lit
            ? (cabinLightsNight ? 0.52 : 0.34) * hearthWave
            : 0.04 + windowWarmth * (cabinLightsNight ? 0.38 : 0.26) * hearthWave;
          haloMat.opacity = THREE.MathUtils.damp(haloMat.opacity, targetHaloOpacity, 5, dt);
          haloMat.color.setHex(warmKeyframes[frameIdx]);
          const hScale = 0.88 + windowWarmth * 0.22 + (hearthWave - 0.9) * 0.35;
          haloMesh.scale.set(hScale, hScale, 1);
        }
      }

      const frameWarm = spot.lit
        ? (cabinLightsNight ? 0.58 : 0.38)
        : 0.06 + pathProgress * 0.28 + proximityWarmth * 0.22;
      ref.windowFrameMat.emissiveIntensity = THREE.MathUtils.damp(
        ref.windowFrameMat.emissiveIntensity,
        frameWarm,
        5,
        dt
      );

      if (spot.lit) {
        const hearthWave =
          0.9 +
          0.12 * Math.sin(elapsed * 5.2 + idx * 1.7) +
          0.06 * Math.cos(elapsed * 11.4 + idx * 2.3);
        const targetLantern = (cabinLightsNight ? 2.4 : 1.85) * hearthWave;
        ref.lanternMat.emissiveIntensity = THREE.MathUtils.damp(
          ref.lanternMat.emissiveIntensity,
          targetLantern,
          6,
          dt
        );
        ref.porchHaloMat.opacity = THREE.MathUtils.damp(
          ref.porchHaloMat.opacity,
          (cabinLightsNight ? 0.56 : 0.36) * hearthWave,
          5,
          dt
        );
        const haloScale = 0.95 + hearthWave * 0.08;
        ref.porchHalo.scale.set(haloScale, haloScale, 1);
      } else {
        const targetLantern = (cabinLightsNight ? 0.75 : 0.25) + pathProgress * 0.95 + proximityWarmth;
        ref.lanternMat.emissiveIntensity = THREE.MathUtils.damp(
          ref.lanternMat.emissiveIntensity,
          targetLantern,
          5,
          dt
        );
        ref.porchHaloMat.opacity = THREE.MathUtils.damp(
          ref.porchHaloMat.opacity,
          0.06 + pathProgress * 0.26 + proximityWarmth * 0.16,
          4,
          dt
        );
      }
    });

    // Chimney smoke puffs
    this.smokeAccum += dt;
    if (this.smokeAccum >= 0.45) {
      this.smokeAccum = 0;
      this.neighborhood.cottages.forEach((spot, idx) => {
        if (!spot.lit) return;
        const ref = this.cottageRefs[idx];
        if (!ref) return;
        _pos.copy(ref.chimneyPos).applyAxisAngle(_upAxis, spot.rotationY);
        this.spawnBurst(spot.x + _pos.x, _pos.y, spot.z + _pos.z, 1, 'smoke');
      });
    }

    // Tree shake
    if (this.treeTopAInstanced && this.treeTopBInstanced) {
      let treeMoved = false;
      for (let i = 0; i < this.neighborhood.trees.length; i++) {
        const t = this.neighborhood.trees[i];
        if (t.shakeTimer > 0) {
          t.shakeTimer = Math.max(0, t.shakeTimer - dt);
          treeMoved = true;
          const gy = groundHeightAt(t.x, t.z);
          _pos.set(t.x, gy, t.z);
          const tilt = Math.sin(elapsed * 32) * 0.08 * t.shakeTimer;
          _euler.set(tilt, (i * 1.17) % (Math.PI * 2), tilt * 0.7);
          _quat.setFromEuler(_euler);
          _scale.set(t.scale, t.scale, t.scale);
          _mat4.compose(_pos, _quat, _scale);
          this.treeTopAInstanced.setMatrixAt(i, _mat4);
          this.treeTopBInstanced.setMatrixAt(i, _mat4);
        }
      }
      if (treeMoved) {
        this.treeTopAInstanced.instanceMatrix.needsUpdate = true;
        this.treeTopBInstanced.instanceMatrix.needsUpdate = true;
      }
    }
  }

  private clearSnowCell(cell: GeneratedNeighborhood['cells'][number], fromFeverBonus: boolean) {
    if (cell.cleared) return;
    cell.cleared = true;
    this.clearedCellsCount++;
    this.spawnPlowedGlow(cell.x, 0.062, cell.z);

    const maxCombo = 8 + this.progress.comboLevel * 2;
    const comboWindow = 2.6 + (this.progress.comboLevel - 1) * 0.35;
    const prevCombo = this.combo;
    if (this.comboTimer > 0) {
      const nextCombo = Math.min(maxCombo, this.combo + 1);
      if (nextCombo > prevCombo) {
        this.addComboParticles(cell.x, 0.5, cell.z, nextCombo);
        if (nextCombo === 3 || nextCombo === 5 || nextCombo === 8 || nextCombo === 10) {
          hapticManager.trigger('comboMilestone', this.progress.hapticsEnabled);
        }
        // High-intensity burst at major multiplier thresholds (10, 20, 30)
        if (nextCombo === 10 || nextCombo === 20 || nextCombo === 30) {
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
          this.spawnBurst(this.truckX, 0.9, this.truckZ, 24, 'gold', 4.8);
          this.addComboParticles(this.truckX, 0.65, this.truckZ, nextCombo + 6);
        }
      }
      this.combo = nextCombo;
    } else {
      this.combo = 1;
    }
    this.comboTimer = comboWindow;
    this.maxRunCombo = Math.max(this.maxRunCombo, this.combo);

    // Stamp 3D Combo-Heat ground marker & record 30s trail telemetry when streak >= 5
    if (this.combo >= 5) {
      const dHeat = Math.hypot(cell.x - this.lastComboHeatPos.x, cell.z - this.lastComboHeatPos.z);
      if (dHeat >= 1.35) {
        this.lastComboHeatPos.set(cell.x, 0, cell.z);
        this.comboTrailHistory.push({
          x: cell.x,
          z: cell.z,
          combo: this.combo,
          t: this.elapsedSec,
        });
        if (this.comboHeatInstanced && this.comboHeatCount < this.maxComboHeatMarkers) {
          const idx = this.comboHeatCount++;
          const gy = groundHeightAt(cell.x, cell.z);
          _pos.set(cell.x, Math.max(0.055, gy + 0.055), cell.z);
          _quat.identity();
          const sc = this.combo >= 20 ? 1.25 : this.combo >= 10 ? 1.08 : 0.92;
          _scale.set(sc, sc, sc);
          _mat4.compose(_pos, _quat, _scale);
          this.comboHeatInstanced.setMatrixAt(idx, _mat4);
          const heatColor =
            this.combo >= 20 ? 0x38bdf8 : this.combo >= 10 ? 0xfb7185 : 0xfde047;
          this.comboHeatInstanced.setColorAt(idx, _color.setHex(heatColor));
          this.comboHeatInstanced.instanceMatrix.needsUpdate = true;
          if (this.comboHeatInstanced.instanceColor) {
            this.comboHeatInstanced.instanceColor.needsUpdate = true;
          }
        }
      }
    }

    const feverMult = this.feverActive || fromFeverBonus ? 2 : 1;
    const climateMult =
      this.climateEvent === 'ice_storm' ? 2.0 : this.climateEvent === 'blizzard' ? 1.5 : 1;
    const sledMult = this.sledRunTimer > 0 ? 2.5 : 1;
    const heavyMult = this.progress.heavyBlizzardMode ? 1.25 : 1;
    const adMult = this.adBoostTimer > 0 ? this.adBoostMult : 1;
    const streakMult = Math.max(1, this.progress.streakMultiplier || 1);
    const baseFlake = cell.depth;
    let earnedFlakes = Math.max(
      1,
      Math.round(
        baseFlake *
          (1 + Math.floor(this.combo / 4)) *
          feverMult *
          climateMult *
          sledMult *
          heavyMult *
          adMult *
          streakMult
      )
    );
    let earnedScore = Math.round(
      baseFlake * 10 * this.combo * feverMult * climateMult * heavyMult
    );

    if (cell.hasGoldenFlake) {
      cell.hasGoldenFlake = false;
      earnedFlakes += Math.round(25 * feverMult * streakMult * adMult);
      earnedScore += 250 * feverMult;
      this.hasGoldPickupBank = true;
      cozyAudio.playGoldChime();
      this.showToast('goldenFlakeToast');
      this.spawnBurst(cell.x, 0.8, cell.z, 14, 'gold', 3.4);
      hapticManager.trigger('goldFlake', this.progress.hapticsEnabled);
    }

    if (!this.feverActive) {
      const stormFeverBoost = this.climateEvent === 'ice_storm' ? 1.5 : 1;
      this.feverMeter = Math.min(1, this.feverMeter + 0.012 * stormFeverBoost);
      if (this.feverMeter >= 1) {
        this.activateFever();
      }
    }

    this.runSnowflakes += earnedFlakes;
    this.runScore += earnedScore;
    this.pendingFlakeBank += earnedFlakes;
    this.pendingClearedBank += 1;

    this.callbacks.onMissionEvent({
      snowDelta: 1,
      snowVolumeDelta: cell.depth,
      combo: this.combo,
    });

    for (let ci = 0; ci < this.neighborhood.cottages.length; ci++) {
      const cotSpot = this.neighborhood.cottages[ci];
      if (Math.hypot(cell.x - cotSpot.x, cell.z - cotSpot.z) <= 8.5) {
        this.cottageNearbyCleared[ci] = (this.cottageNearbyCleared[ci] ?? 0) + 1;
      }
    }

    if (cell.cottageId !== null) {
      const cot = this.neighborhood.cottages[cell.cottageId];
      if (cot && !cot.lit) {
        cot.clearedDrivewayCells++;
        if (cot.clearedDrivewayCells >= cot.totalDrivewayCells) {
          cot.lit = true;
          this.rescuedCabinsInRun += 1;
          const litFlakes = Math.round(35 * feverMult * streakMult * adMult);
          this.runSnowflakes += litFlakes;
          this.pendingFlakeBank += litFlakes;
          this.runScore += 350 * this.combo;
          this.comboTimer = Math.max(this.comboTimer, comboWindow + 2.0);
          this.refreshWeatherState(false);
          cozyAudio.playCottageLit();
          hapticManager.trigger('cottageLit', this.progress.hapticsEnabled);
          this.showToast(`🏡 Cabin Rescued! +${litFlakes} ❄️`);
          this.callbacks.onMissionEvent({ cottageLit: true });
          this.callbacks.onTutorialUpdate({ litCottageOrBoosted: true });
          this.spawnBurst(cot.x, 1.4, cot.z, 22, 'gold', 4.2);
          this.spawnBurst(cot.x, 2.2, cot.z, 10, 'smoke', 2.4);
          if (
            !this.sledRunTriggeredInRun &&
            this.neighborhood.cottages.length > 0 &&
            this.rescuedCabinsInRun >= this.neighborhood.cottages.length
          ) {
            this.triggerBonusSledRun(12);
          }
        }
      }
    }
  }

  private activateFever() {
    this.feverActive = true;
    this.feverTimer = 11.5;
    this.feverMeter = 1;
    this.shakeIntensity = 0.3;
    cozyAudio.setFeverMode(true);
    cozyAudio.playFeverStart();
    hapticManager.trigger('boostActivate', this.progress.hapticsEnabled);
    this.showToast('feverStartToast');
    this.spawnBurst(this.truckX, 0.9, this.truckZ, 26, 'gold', 5.2);
  }

  private updateMiniBuddy(dt: number, elapsed: number) {
    if (this.progress.buddyLevel <= 0) return;

    // Pick nearest uncleared cell if current target is cleared or missing
    let target =
      this.buddyTargetCellId !== null
        ? this.neighborhood.cells[this.buddyTargetCellId]
        : undefined;
    if (!target || target.cleared) {
      let bestDist = Infinity;
      let bestId: number | null = null;
      const cells = this.neighborhood.cells;
      for (let i = 0; i < cells.length; i += 2) {
        const c = cells[i];
        if (c.cleared) continue;
        const d = Math.hypot(c.x - this.buddyX, c.z - this.buddyZ);
        if (d < bestDist) {
          bestDist = d;
          bestId = c.id;
        }
      }
      if (bestId === null) {
        for (let i = 0; i < cells.length; i++) {
          if (!cells[i].cleared) {
            bestId = cells[i].id;
            break;
          }
        }
      }
      this.buddyTargetCellId = bestId;
      target = bestId !== null ? cells[bestId] : undefined;
    }

    const buddySpeed = 3.2 + this.progress.buddyLevel * 0.45;
    if (target) {
      const dx = target.x - this.buddyX;
      const dz = target.z - this.buddyZ;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.2) {
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - this.buddyYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.buddyYaw += diff * (1 - Math.exp(-8 * dt));
        this.buddyX += (dx / dist) * buddySpeed * dt;
        this.buddyZ += (dz / dist) * buddySpeed * dt;
      }
      // Clear snow near buddy
      const buddyRadius = 0.95 + this.progress.buddyLevel * 0.08;
      const gx0 = Math.floor(this.buddyX - buddyRadius);
      const gx1 = Math.ceil(this.buddyX + buddyRadius);
      const gz0 = Math.floor(this.buddyZ - buddyRadius);
      const gz1 = Math.ceil(this.buddyZ + buddyRadius);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const cell = this.neighborhood.cellMap.get(`${gx},${gz}`);
          if (cell && !cell.cleared && Math.hypot(cell.x - this.buddyX, cell.z - this.buddyZ) <= buddyRadius) {
            this.clearSnowCell(cell, false);
            this.spawnBurst(cell.x, 0.25, cell.z, 2, 'snow', 1.8);
          }
        }
      }
    }

    const gy = groundHeightAt(this.buddyX, this.buddyZ);
    this.buddy.group.position.set(this.buddyX, gy + 0.055, this.buddyZ);
    this.buddy.group.rotation.y = this.buddyYaw;
    this.buddy.beaconMat.emissiveIntensity = 0.7 + Math.sin(elapsed * 10) * 0.5;
    this.buddy.wheels.forEach((w) => (w.rotation.x += buddySpeed * dt * 2.5));
  }

  private updateCompanionsAndGhost(dt: number, elapsed: number) {
    // 1. Snowman Companion follow + passive snowflake generation
    const sinY = Math.sin(this.truckYaw);
    const cosY = Math.cos(this.truckYaw);
    const snowTargetX = this.truckX - cosY * 2.0 - sinY * 1.4;
    const snowTargetZ = this.truckZ + sinY * 2.0 - cosY * 1.4;
    this.snowmanX = THREE.MathUtils.damp(this.snowmanX, snowTargetX, 4.5, dt);
    this.snowmanZ = THREE.MathUtils.damp(this.snowmanZ, snowTargetZ, 4.5, dt);
    let snowYawDiff = this.truckYaw - this.snowmanYaw;
    while (snowYawDiff > Math.PI) snowYawDiff -= Math.PI * 2;
    while (snowYawDiff < -Math.PI) snowYawDiff += Math.PI * 2;
    this.snowmanYaw += snowYawDiff * (1 - Math.exp(-6 * dt));

    const snowDistMoved = Math.hypot(snowTargetX - this.snowmanX, snowTargetZ - this.snowmanZ);
    const hop = Math.abs(Math.sin(elapsed * 5.2)) * Math.min(0.16, 0.04 + snowDistMoved * 0.06);
    const sGy = groundHeightAt(this.snowmanX, this.snowmanZ);
    this.snowmanCompanion.group.position.set(this.snowmanX, sGy + 0.055 + hop, this.snowmanZ);
    this.snowmanCompanion.group.rotation.y = this.snowmanYaw;
    this.snowmanCompanion.headGroup.rotation.z = Math.sin(elapsed * 3.8) * 0.1;

    const snowSpec = SNOWMAN_CATALOG[this.progress.equippedSnowman];
    this.snowmanGenAccum += dt;
    if (this.snowmanGenAccum >= snowSpec.intervalSec) {
      this.snowmanGenAccum = 0;
      const bonus = Math.max(
        1,
        Math.round(snowSpec.passiveFlakes * Math.max(1, this.progress.streakMultiplier || 1))
      );
      this.runSnowflakes += bonus;
      this.pendingFlakeBank += bonus;
      this.spawnBurst(this.snowmanX, 1.1, this.snowmanZ, 5, 'gold', 1.8);
    }

    // 2. Cozy Pet follow + lively waddle/tail animation
    if (this.cozyPet) {
      const petTargetX = this.truckX + cosY * 2.0 - sinY * 1.5;
      const petTargetZ = this.truckZ - sinY * 2.0 - cosY * 1.5;
      this.petX = THREE.MathUtils.damp(this.petX, petTargetX, 5.8, dt);
      this.petZ = THREE.MathUtils.damp(this.petZ, petTargetZ, 5.8, dt);
      let petYawDiff = this.truckYaw - this.petYaw;
      while (petYawDiff > Math.PI) petYawDiff -= Math.PI * 2;
      while (petYawDiff < -Math.PI) petYawDiff += Math.PI * 2;
      this.petYaw += petYawDiff * (1 - Math.exp(-8 * dt));

      const pGy = groundHeightAt(this.petX, this.petZ);
      const trot = Math.abs(Math.sin(elapsed * 9.5)) * 0.09;
      this.cozyPet.group.position.set(this.petX, pGy + 0.055 + trot, this.petZ);
      this.cozyPet.group.rotation.y = this.petYaw;
      this.cozyPet.bodyGroup.rotation.z = Math.sin(elapsed * 8.5) * 0.1;
      this.cozyPet.tailGroup.rotation.y = Math.sin(elapsed * 14) * 0.55;
      this.cozyPet.wingOrEarL.rotation.z = Math.sin(elapsed * 10) * 0.25;
      this.cozyPet.wingOrEarR.rotation.z = -Math.sin(elapsed * 10) * 0.25;
    }

    // 3. Asynchronous Racing Ghost playback + recording
    this.recordAccum += dt;
    if (this.recordAccum >= 0.2 && this.recordedFrames.length < 2400) {
      this.recordAccum = 0;
      this.recordedFrames.push({
        t: Number(this.elapsedSec.toFixed(2)),
        x: Number(this.truckX.toFixed(2)),
        z: Number(this.truckZ.toFixed(2)),
        yaw: Number(this.truckYaw.toFixed(2)),
      });
    }

    if (this.progress.ghostEnabled && this.activeGhost && this.activeGhost.frames.length >= 2) {
      const frames = this.activeGhost.frames;
      while (
        this.ghostCursor < frames.length - 2 &&
        frames[this.ghostCursor + 1].t < this.elapsedSec
      ) {
        this.ghostCursor++;
      }
      const f0 = frames[this.ghostCursor];
      const f1 = frames[Math.min(frames.length - 1, this.ghostCursor + 1)];
      const span = Math.max(0.001, f1.t - f0.t);
      const alpha = THREE.MathUtils.clamp((this.elapsedSec - f0.t) / span, 0, 1);
      const gx = f0.x + (f1.x - f0.x) * alpha;
      const gz = f0.z + (f1.z - f0.z) * alpha;
      let yDiff = f1.yaw - f0.yaw;
      while (yDiff > Math.PI) yDiff -= Math.PI * 2;
      while (yDiff < -Math.PI) yDiff += Math.PI * 2;
      const gyaw = f0.yaw + yDiff * alpha;
      this.ghostTruck.position.set(
        gx,
        groundHeightAt(gx, gz) + 0.058 + Math.sin(elapsed * 5) * 0.035,
        gz
      );
      this.ghostTruck.rotation.y = gyaw;
    }
  }

  private updateGameplay(dt: number, elapsed: number) {
    this.elapsedSec += dt;

    // 1. Isometric-aligned input
    let rawRight = 0;
    let rawForward = 0;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) rawRight += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) rawRight -= 1;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) rawForward += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) rawForward -= 1;

    rawRight += this.touchMoveVec.x;
    rawForward -= this.touchMoveVec.y;

    let wishX = rawRight * 0.7071 - rawForward * 0.7071;
    let wishZ = -rawRight * 0.7071 - rawForward * 0.7071;
    let wishMag = Math.hypot(wishX, wishZ);
    if (wishMag > 0.08) {
      wishX /= Math.max(1, wishMag);
      wishZ /= Math.max(1, wishMag);
      this.callbacks.onTutorialUpdate({ moved: true });
    } else if (this.progress.autoSteerAssist && this.mode === 'playing') {
      const target = this.findNearestObjective();
      if (target) {
        const dx = target.x - this.truckX;
        const dz = target.z - this.truckZ;
        const d = Math.hypot(dx, dz);
        if (d > 0.4) {
          wishX = dx / d;
          wishZ = dz / d;
          wishMag = 0.88;
        } else {
          wishX = 0;
          wishZ = 0;
        }
      } else {
        wishX = 0;
        wishZ = 0;
      }
    } else {
      wishX = 0;
      wishZ = 0;
    }

    // 2. Fever & Ad Surge countdown
    if (this.adBoostTimer > 0) {
      this.adBoostTimer = Math.max(0, this.adBoostTimer - dt);
      if (this.adBoostTimer === 0) this.adBoostMult = 1;
    }
    if (this.activeChallenge?.id === 'speed_90s' && this.elapsedSec > 90 && !this.challengeFailed) {
      this.challengeFailed = true;
      this.showToast('dailyChallengeFailed');
    }

    if (this.feverActive) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
      this.feverMeter = this.feverTimer / 11.5;
      if (this.feverTimer <= 0) {
        this.feverActive = false;
        this.feverMeter = 0;
        cozyAudio.setFeverMode(false);
      }
    }

    // 3. Boost Surge & Hold-to-Boost Channeling (disabled during no_boost Daily Challenge)
    const isBoostHeldInput = this.boostHeld || this.heldKeys.has('Space');
    if (this.boostQueued) {
      this.boostQueued = false;
      if (this.activeChallenge?.id === 'no_boost') {
        this.showToast('🛑 Boost locked during Purist Challenge!');
      } else if (this.boostCharge >= 0.99 && this.boostActiveTimer <= 0) {
        this.boostCharge = 0;
        this.boostActiveTimer = 2.4;
        this.shakeIntensity = 0.25;
        cozyAudio.playBoost();
        cozyAudio.playBassBoostPunch();
        hapticManager.trigger('boostActivate', this.progress.hapticsEnabled);
        this.callbacks.onTutorialUpdate({ litCottageOrBoosted: true });
        this.spawnBurst(this.truckX, 0.5, this.truckZ, 18, 'snow', 4.5);
      }
    }
    this.holdBoostActive = false;
    if (this.boostActiveTimer > 0) {
      this.boostActiveTimer = Math.max(0, this.boostActiveTimer - dt);
    } else if (
      isBoostHeldInput &&
      this.activeChallenge?.id !== 'no_boost' &&
      this.boostCharge > 0.08
    ) {
      this.holdBoostActive = true;
      this.boostCharge = Math.max(0, this.boostCharge - dt * 0.36);
      this.callbacks.onTutorialUpdate({ litCottageOrBoosted: true });
    } else {
      const chassisBoostDef =
        TRUCK_CHASSIS_CATALOG.find((c) => c.id === this.progress.equippedChassis) ||
        TRUCK_CHASSIS_CATALOG[0];
      this.boostCharge = Math.min(1, this.boostCharge + dt * 0.16 * chassisBoostDef.boostChargeMult);
    }
    const isBoostEmpowering = this.boostActiveTimer > 0 || this.holdBoostActive;
    if (this.iceSlideTimer > 0) {
      this.iceSlideTimer = Math.max(0, this.iceSlideTimer - dt);
    }

    // 2a. Bonus Sled Run timer + milestone fallback if neighborhood has no cabins
    if (this.sledRunTimer > 0) {
      this.sledRunTimer = Math.max(0, this.sledRunTimer - dt);
      if (Math.random() < 0.35) {
        this.spawnTrailSpark(this.truckX, 0.45, this.truckZ, 0xfde047, 0.24);
      }
    } else if (
      !this.sledRunTriggeredInRun &&
      this.neighborhood.cottages.length === 0 &&
      this.clearedCellsCount >= Math.max(10, Math.round(this.neighborhood.cells.length * 0.7))
    ) {
      this.triggerBonusSledRun(12);
    }

    // 2b. Dynamic Climate Event Cycle (Blizzard Surge / Ice Storm / Alpine Sunshine) + Pre-Warning
    if (this.climateEvent !== 'none') {
      this.climateTimer = Math.max(0, this.climateTimer - dt);
      if (this.climateTimer <= 0) {
        this.climateEvent = 'none';
        const rEvt = Math.random();
        this.pendingClimateEvent = rEvt < 0.4 ? 'blizzard' : rEvt < 0.72 ? 'ice_storm' : 'sunshine';
        this.climateCooldown = 28 + Math.random() * 14;
        this.blizzardWarningBeeped = false;
        this.refreshWeatherState(false);
      }
    } else {
      this.climateCooldown = Math.max(0, this.climateCooldown - dt);
      if (
        this.climateCooldown <= 7 &&
        this.climateCooldown > 0 &&
        (this.pendingClimateEvent === 'blizzard' || this.pendingClimateEvent === 'ice_storm') &&
        !this.blizzardWarningBeeped
      ) {
        this.blizzardWarningBeeped = true;
        cozyAudio.playPreBlizzardAlertSound();
      }
      if (this.climateCooldown <= 0) {
        this.climateEvent = this.pendingClimateEvent;
        this.climateTimer = this.climateEvent === 'ice_storm' ? 12 : 14;
        this.refreshWeatherState(false);
        if (this.climateEvent === 'ice_storm') {
          this.spawnIceStormFrozenDrops(this.isMobileGpu ? 2 : 3);
        }
        cozyAudio.playSnowmanWave();
      }
    }

    // 4. Truck Kinematics (deep drift + temporary procedural dense patch slowdown unless boosting)
    this.updateDenseSnowPatches(dt, elapsed);
    const underCell = this.neighborhood.cellMap.get(
      `${Math.round(this.truckX)},${Math.round(this.truckZ)}`
    );
    const inDeepDrift =
      Boolean(underCell && !underCell.cleared && underCell.depth === 3) &&
      !isBoostEmpowering &&
      !this.feverActive;
    this.deepDriftSlowing = inDeepDrift || this.inDensePatch;
    const densePatchDragMult = this.inDensePatch
      ? this.feverActive
        ? 0.82
        : isBoostEmpowering
        ? 0.78
        : 0.52
      : 1.0;
    const depthDragMult = (inDeepDrift ? 0.76 : 1.0) * densePatchDragMult;

    const chassisSpeedDef =
      TRUCK_CHASSIS_CATALOG.find((c) => c.id === this.progress.equippedChassis) ||
      TRUCK_CHASSIS_CATALOG[0];
    const baseMaxSpeed = (6.4 + (this.progress.speedLevel - 1) * 0.58) * chassisSpeedDef.speedMult;
    const speedMult =
      depthDragMult *
      (isBoostEmpowering ? 1.45 : 1.0) *
      (this.turboBuffTimer > 0 ? 1.45 : 1.0) *
      (this.frozenBuffTimer > 0 ? 1.65 : 1.0) *
      (this.feverActive ? 1.32 : 1.0) *
      (this.sledRunTimer > 0 ? 1.45 : 1.0) *
      (this.iceSlideTimer > 0 ? 1.25 : 1.0) *
      (this.climateEvent === 'ice_storm' ? 1.18 : 1.0) *
      (this.climateEvent === 'sunshine' ? 1.25 : 1.0);
    const maxSpeed = baseMaxSpeed * speedMult;
    const targetSpeed = wishMag > 0.08 ? maxSpeed * Math.min(1, wishMag) : 0;
    const touchActive = Math.hypot(this.touchMoveVec.x, this.touchMoveVec.y) > 0.05;
    this.truckSpeed = THREE.MathUtils.damp(
      this.truckSpeed,
      targetSpeed,
      touchActive ? 11.5 : 8.5,
      dt
    );

    if (this.heavyDriftToastCooldown > 0) {
      this.heavyDriftToastCooldown = Math.max(0, this.heavyDriftToastCooldown - dt);
    }

    const prevYaw = this.truckYaw;
    if (wishMag > 0.08) {
      const targetYaw = Math.atan2(wishX, wishZ);
      let diff = targetYaw - this.truckYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const steerRate = touchActive ? 16.0 : 12.0;
      this.truckYaw += diff * (1 - Math.exp(-steerRate * dt));
      this.steerAngle = THREE.MathUtils.damp(
        this.steerAngle,
        THREE.MathUtils.clamp(diff, -0.45, 0.45),
        14,
        dt
      );
    } else {
      this.steerAngle = THREE.MathUtils.damp(this.steerAngle, 0, 12, dt);
    }
    let yawTurnDelta = this.truckYaw - prevYaw;
    while (yawTurnDelta > Math.PI) yawTurnDelta -= Math.PI * 2;
    while (yawTurnDelta < -Math.PI) yawTurnDelta += Math.PI * 2;
    const yawRate = Math.abs(yawTurnDelta) / Math.max(0.008, dt);

    const nextX = THREE.MathUtils.clamp(
      this.truckX + Math.sin(this.truckYaw) * this.truckSpeed * dt,
      -21.2,
      21.2
    );
    const nextZ = THREE.MathUtils.clamp(
      this.truckZ + Math.cos(this.truckYaw) * this.truckSpeed * dt,
      -21.2,
      21.2
    );

    let blocked = false;
    for (const c of this.neighborhood.cottages) {
      if (Math.hypot(nextX - c.x, nextZ - c.z) < 2.25) {
        blocked = true;
        break;
      }
    }

    // Heavy Snowdrift Obstacle Mound collisions: Hold Boost, Surge, Fever, or Blade Lv.3+ pushes right through!
    if (!blocked) {
      const canSmashDrifts =
        isBoostEmpowering ||
        this.turboBuffTimer > 0 ||
        this.frozenBuffTimer > 0 ||
        this.feverActive ||
        this.progress.bladeLevel >= 3;
      for (const hd of this.neighborhood.heavyDrifts) {
        if (hd.broken) continue;
        if (Math.hypot(nextX - hd.x, nextZ - hd.z) < hd.radius + 0.62) {
          this.bladeEngageTimer = 0.42;
          if (canSmashDrifts) {
            hd.broken = true;
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.28);
            cozyAudio.playHeavyDriftBreak();
            hapticManager.trigger('snowBankImpact', this.progress.hapticsEnabled);
            const bonusFlakes = Math.round(
              25 * Math.max(1, this.progress.streakMultiplier || 1)
            );
            this.runSnowflakes += bonusFlakes;
            this.pendingFlakeBank += bonusFlakes;
            this.runScore += 450 * this.combo;
            this.spawnBurst(hd.x, 0.55, hd.z, 24, 'snow', 5.4);
            this.spawnBurst(hd.x, 0.78, hd.z, 10, 'gold', 3.8);
          } else {
            blocked = true;
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.11);
            cozyAudio.playHeavyDriftBump();
            hapticManager.trigger('snowBankImpact', this.progress.hapticsEnabled);
            if (this.heavyDriftToastCooldown <= 0) {
              this.heavyDriftToastCooldown = 3.2;
              this.showToast('heavyDriftToast');
            }
          }
          break;
        }
      }
    }

    if (!blocked) {
      this.truckX = nextX;
      this.truckZ = nextZ;
    } else {
      if (this.truckSpeed > 2.2) {
        hapticManager.trigger('snowBankImpact', this.progress.hapticsEnabled);
      }
      this.truckSpeed *= 0.28;
    }

    const groundY = groundHeightAt(this.truckX, this.truckZ);
    this.truck.group.position.set(this.truckX, groundY + 0.055 + this.truckHopY, this.truckZ);
    this.truck.group.rotation.y = this.truckYaw;
    this.truck.group.rotation.x = this.truckHopY > 0.04 ? -this.truckHopVy * 0.045 : 0;
    this.truck.group.rotation.z = -this.steerAngle * 0.12;
    this.truck.beaconMat.emissiveIntensity = 0.7 + Math.sin(elapsed * 8) * 0.5;
    this.truck.tailLightMat.emissiveIntensity =
      this.boostActiveTimer > 0
        ? 1.5 + Math.sin(elapsed * 22) * 1.1
        : wishMag > 0.08
        ? 0.85
        : 1.25;
    if (this.truck.auraRing.visible) {
      this.truck.auraRing.rotation.z = elapsed * 2.2;
      const pulse = 1 + Math.sin(elapsed * 4.5) * 0.06;
      this.truck.auraRing.scale.set(pulse, pulse, 1);
    }
    if (this.truck.haloMesh.visible) {
      this.truck.haloMesh.position.y = 2.15 + Math.sin(elapsed * 3.5) * 0.06;
    }

    this.wheelSpin += this.truckSpeed * dt * 2.8;
    this.truck.wheelMeshes.forEach((w) => (w.rotation.x = this.wheelSpin));
    this.truck.frontSteerPivots.forEach((p) => (p.rotation.y = this.steerAngle));

    // 4b. Purchasable Snow Trail + Combo-Reactive Visual Trail behind truck engine
    const trailDef =
      SNOW_TRAIL_CATALOG.find((t) => t.id === this.progress.snowTrail) || SNOW_TRAIL_CATALOG[0];
    if (this.truckSpeed > 0.5) {
      const comboTier = this.feverActive ? 4 : this.combo >= 8 ? 3 : this.combo >= 4 ? 2 : 1;
      const emitInterval =
        trailDef.id === 'classic_white'
          ? comboTier === 4
            ? 0.024
            : comboTier === 3
            ? 0.04
            : comboTier === 2
            ? 0.065
            : 0.1
          : Math.max(0.02, 0.075 - comboTier * 0.013);
      this.trailEmitAccum += dt;
      while (this.trailEmitAccum >= emitInterval) {
        this.trailEmitAccum -= emitInterval;
        const rearX = this.truckX - Math.sin(this.truckYaw) * 1.15;
        const rearZ = this.truckZ - Math.cos(this.truckYaw) * 1.15;
        let trailColor = trailDef.colors[Math.floor(Math.random() * trailDef.colors.length)];
        let trailSize = 0.58 + comboTier * 0.18;
        if (trailDef.style === 'ribbon') {
          const ribbonShift = Math.sin(elapsed * 12) * 0.48;
          const sideX = Math.cos(this.truckYaw) * ribbonShift;
          const sideZ = -Math.sin(this.truckYaw) * ribbonShift;
          this.spawnTrailSpark(rearX + sideX, groundY + 0.34, rearZ + sideZ, trailColor, trailSize * 1.15);
          continue;
        }
        if (trailDef.style === 'geometric') {
          trailSize *= 1.24;
        }
        if (trailDef.id === 'classic_white' && comboTier >= 2) {
          if (comboTier === 2) trailColor = Math.random() > 0.5 ? 0x6ee7b7 : 0x7dd3fc;
          else if (comboTier === 3) trailColor = Math.random() > 0.5 ? 0xc4b5fd : 0xfde047;
          else {
            const r = Math.random();
            trailColor = r < 0.34 ? 0xfbbf24 : r < 0.68 ? 0xfb7185 : 0x38bdf8;
          }
        }
        this.spawnTrailSpark(rearX, groundY + 0.32, rearZ, trailColor, trailSize);
      }
    }

    // 4b-2. Sharp Turn Deep-Snow Particle Dust Spray & Freshly Packed Snow Crystal Sparkles
    const rearCenterX = this.truckX - Math.sin(this.truckYaw) * 0.95;
    const rearCenterZ = this.truckZ - Math.cos(this.truckYaw) * 0.95;
    const rearCell = this.neighborhood.cellMap.get(
      `${Math.round(rearCenterX)},${Math.round(rearCenterZ)}`
    );
    const turnSide = this.steerAngle >= 0 ? -1 : 1;
    const outDirX = Math.cos(this.truckYaw) * turnSide;
    const outDirZ = -Math.sin(this.truckYaw) * turnSide;
    const outerCell = this.neighborhood.cellMap.get(
      `${Math.round(rearCenterX + outDirX * 1.05)},${Math.round(rearCenterZ + outDirZ * 1.05)}`
    );
    const isSharpTurn =
      (Math.abs(this.steerAngle) > 0.16 || yawRate > 1.2) && this.truckSpeed > 1.65;
    const isFreshPacked = (c: SnowCell | undefined) =>
      Boolean(c && (!c.cleared || c.scaleY > 0.25));
    const onFreshPackedSnow =
      isFreshPacked(underCell) || isFreshPacked(rearCell) || isFreshPacked(outerCell);
    const onDeepSnowForDust =
      Boolean(underCell && underCell.depth >= 2) ||
      Boolean(rearCell && rearCell.depth >= 2) ||
      this.inDensePatch;

    if (isSharpTurn && onDeepSnowForDust && this.truckSpeed > 1.85) {
      this.sharpTurnDustAccum += dt;
      if (this.sharpTurnDustAccum >= 0.036) {
        this.sharpTurnDustAccum = 0;
        const latX = outDirX * 0.88;
        const latZ = outDirZ * 0.88;
        const dustX = rearCenterX + latX;
        const dustZ = rearCenterZ + latZ;
        const themeDefDust = WORLD_THEMES[this.progress.worldTheme] || WORLD_THEMES.winter;
        this.spawnBurst(dustX, groundY + 0.24, dustZ, 6, 'snow', 3.8);
        this.spawnBurst(rearCenterX - latX * 0.55, groundY + 0.2, rearCenterZ - latZ * 0.55, 2, 'snow', 2.8);
        this.spawnTrailSpark(dustX, groundY + 0.34, dustZ, themeDefDust.particleHex, 1.05);
      }
    }

    if (isSharpTurn && onFreshPackedSnow) {
      const turnIntensity = Math.min(1.6, Math.max(Math.abs(this.steerAngle) * 3.2, yawRate * 0.45));
      this.sharpTurnCrystalAccum += dt * turnIntensity;
      if (this.sharpTurnCrystalAccum >= 0.042) {
        this.sharpTurnCrystalAccum = 0;
        const count = this.feverActive || onDeepSnowForDust ? 6 : 4;
        const fwdX = Math.sin(this.truckYaw);
        const fwdZ = Math.cos(this.truckYaw);
        for (let ci = 0; ci < count; ci++) {
          const fromFront = ci % 2 === 0;
          const along = fromFront ? 0.55 + Math.random() * 0.45 : -0.75 - Math.random() * 0.45;
          const sideDist = 0.72 + Math.random() * 0.38;
          const cx = this.truckX + fwdX * along + outDirX * sideDist;
          const cz = this.truckZ + fwdZ * along + outDirZ * sideDist;
          const cy = groundHeightAt(cx, cz) + 0.18 + Math.random() * 0.26;
          const outwardSpeed = (1.9 + Math.random() * 2.4) * Math.min(1.4, this.truckSpeed / 4.2);
          const backSpray = -0.65 - Math.random() * 1.1;
          const cvx = outDirX * outwardSpeed + fwdX * backSpray + (Math.random() - 0.5) * 0.7;
          const cvz = outDirZ * outwardSpeed + fwdZ * backSpray + (Math.random() - 0.5) * 0.7;
          const cvy = 1.65 + Math.random() * 1.75;
          const roll = Math.random();
          const crystalHex = this.feverActive
            ? roll < 0.45
              ? 0xfef08a
              : roll < 0.78
              ? 0xffffff
              : 0x67e8f9
            : roll < 0.32
            ? 0xffffff
            : roll < 0.62
            ? 0xe0f2fe
            : roll < 0.85
            ? 0x67e8f9
            : 0xc4b5fd;
          this.spawnCrystalSpark(
            cx,
            cy,
            cz,
            cvx,
            cvy,
            cvz,
            crystalHex,
            0.85 + Math.random() * 0.65,
            0.48 + Math.random() * 0.36
          );
        }
        // Subtle crisp frost glint dust around the outer tire arc
        this.spawnBurst(
          rearCenterX + outDirX * 0.82,
          groundY + 0.2,
          rearCenterZ + outDirZ * 0.82,
          2,
          'snow',
          2.6
        );
      }
    }

    // 4b-3. Localized Pro Weather Particles (swirling wind gusts near truck & snowdrifts)
    if (this.progress.proWeatherParticles && this.weatherState.snowfallIntensity > 0.9) {
      this.proWindAccum += dt * this.weatherState.snowfallIntensity;
      if (this.proWindAccum >= 0.09) {
        this.proWindAccum = 0;
        const gx = this.truckX + (Math.random() - 0.5) * 11;
        const gz = this.truckZ + (Math.random() - 0.5) * 11;
        const gy = groundHeightAt(gx, gz) + 0.25 + Math.random() * 0.8;
        const themeDef = WORLD_THEMES[this.progress.worldTheme] || WORLD_THEMES.winter;
        this.spawnTrailSpark(gx, gy, gz, themeDef.particleHex, 0.55 + Math.random() * 0.35);
      }
    }

    // 4b-4. Dynamic Swirling Ground Frost & Sparkling Diamond-Dust Crystals during boost / high-combo
    const highComboOrBoost =
      isBoostEmpowering || this.feverActive || this.combo >= 4;
    if (this.truckSpeed > 1.35 || this.climateEvent === 'blizzard' || this.progress.heavyBlizzardMode) {
      this.swirlFrostAccum += dt * (highComboOrBoost ? 2.2 : 1.0);
      const swirlRate = isBoostEmpowering || this.feverActive ? 0.055 : 0.12;
      if (this.swirlFrostAccum >= swirlRate) {
        this.swirlFrostAccum = 0;
        const rearDist = 1.05 + Math.random() * 0.9;
        const sideOffset = (Math.random() - 0.5) * 2.1;
        const sx =
          this.truckX -
          Math.sin(this.truckYaw) * rearDist +
          Math.cos(this.truckYaw) * sideOffset;
        const sz =
          this.truckZ -
          Math.cos(this.truckYaw) * rearDist -
          Math.sin(this.truckYaw) * sideOffset;
        const sy = Math.max(0.068, groundHeightAt(sx, sz) + 0.068);
        const swirlCol = this.feverActive
          ? 0xfde047
          : (WORLD_THEMES[this.progress.worldTheme] || WORLD_THEMES.winter).particleHex;
        this.spawnSwirlFrost(
          sx,
          sy,
          sz,
          swirlCol,
          (highComboOrBoost ? 1.18 : 0.82) + Math.random() * 0.42
        );
      }
    }
    if (highComboOrBoost && this.truckSpeed > 1.2) {
      this.diamondDustAccum += dt;
      const dustRate = this.boostActiveTimer > 0 || this.feverActive ? 0.032 : 0.075;
      while (this.diamondDustAccum >= dustRate) {
        this.diamondDustAccum -= dustRate;
        const dx = this.truckX + (Math.random() - 0.5) * 3.2;
        const dz = this.truckZ + (Math.random() - 0.5) * 3.2;
        const dy = groundHeightAt(dx, dz) + 0.22 + Math.random() * 0.85;
        const glitterHex = this.feverActive
          ? Math.random() > 0.45
            ? 0xfef08a
            : 0xffffff
          : Math.random() > 0.5
          ? 0xe0f2fe
          : 0xbae6fd;
        this.spawnDiamondDust(dx, dy, dz, glitterHex, 0.72 + Math.random() * 0.55);
      }
    }

    // 4c. Transient snow indentation particles behind snowplow (lasting 3 seconds)
    const distFromLastIndent = Math.hypot(
      this.truckX - this.lastIndentPos.x,
      this.truckZ - this.lastIndentPos.z
    );
    if (distFromLastIndent >= 0.48 && this.truckSpeed > 0.35) {
      this.lastIndentPos.set(this.truckX, 0, this.truckZ);
      const rearX = this.truckX - Math.sin(this.truckYaw) * 1.1;
      const rearZ = this.truckZ - Math.cos(this.truckYaw) * 1.1;
      const rGy = groundHeightAt(rearX, rearZ);
      const isBoosting = this.boostActiveTimer > 0;
      const speedRatio = Math.min(2.0, this.truckSpeed / 4.2);
      this.spawnSnowIndentation(
        rearX,
        Math.max(0.056, rGy + 0.056),
        rearZ,
        this.truckYaw,
        speedRatio,
        isBoosting
      );
    }

    // 5. Plow Snow Clearing (with Snowman & Cozy Pet radius buffs)
    const chassisBuffDef =
      TRUCK_CHASSIS_CATALOG.find((c) => c.id === this.progress.equippedChassis) ||
      TRUCK_CHASSIS_CATALOG[0];
    const bladeRadius =
      (1.24 + (this.progress.bladeLevel - 1) * 0.16) *
      chassisBuffDef.bladeMult *
      (this.boostActiveTimer > 0 ? 1.35 : 1.0) *
      (this.feverActive ? 1.28 : 1.0) *
      (this.sledRunTimer > 0 ? 1.32 : 1.0) +
      (this.wideBladeBuffTimer > 0 ? 0.85 : 0);
    const snowmanBonus = SNOWMAN_CATALOG[this.progress.equippedSnowman].magnetBonus;
    const petBonus =
      this.progress.equippedPet !== 'none'
        ? COZY_PET_CATALOG[this.progress.equippedPet].radiusBonus
        : 0;
    const magnetBonus =
      (this.progress.magnetLevel - 1) * 0.22 +
      snowmanBonus +
      petBonus +
      chassisBuffDef.magnetAdd +
      (this.magnetBuffTimer > 0 ? 1.35 : 0) +
      (this.sledRunTimer > 0 ? 0.65 : 0);
    const clearRadius = bladeRadius + magnetBonus;

    const bladeX = this.truckX + Math.sin(this.truckYaw) * 1.35;
    const bladeZ = this.truckZ + Math.cos(this.truckYaw) * 1.35;

    const prevCleared = this.clearedCellsCount;
    let hitDeepDrift = false;
    let maxClearedDepth = 1;
    const minGx = Math.floor(bladeX - clearRadius - 1);
    const maxGx = Math.ceil(bladeX + clearRadius + 1);
    const minGz = Math.floor(bladeZ - clearRadius - 1);
    const maxGz = Math.ceil(bladeZ + clearRadius + 1);

    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const cell = this.neighborhood.cellMap.get(`${gx},${gz}`);
        if (!cell || cell.cleared) continue;
        if (Math.hypot(cell.x - bladeX, cell.z - bladeZ) <= clearRadius) {
          if (cell.depth === 3) hitDeepDrift = true;
          if (cell.depth > maxClearedDepth) maxClearedDepth = cell.depth;
          this.clearSnowCell(cell, false);
        }
      }
    }

    const clearedThisFrame = this.clearedCellsCount - prevCleared;
    if (clearedThisFrame > 0) {
      cozyAudio.playSnowClearChime(this.combo);
      cozyAudio.playPowderCrunch(maxClearedDepth, this.truckSpeed / Math.max(1, maxSpeed));
      if (Math.random() < 0.14) {
        hapticManager.trigger('collectFlake', this.progress.hapticsEnabled);
      }
      this.spawnBurst(
        bladeX,
        0.35,
        bladeZ,
        Math.min(12, clearedThisFrame * 3),
        this.feverActive ? 'gold' : 'snow',
        2.8
      );
      if (hitDeepDrift) {
        this.bladeEngageTimer = Math.max(this.bladeEngageTimer, 0.26);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.13);
        hapticManager.trigger('snowBankImpact', this.progress.hapticsEnabled);
        if (Math.random() < 0.28) cozyAudio.playIceCrack();
      }
      if (this.clearedCellsCount >= 10) {
        this.callbacks.onTutorialUpdate({ clearedTen: true });
      }
      if (this.combo >= 3) {
        this.callbacks.onTutorialUpdate({ reachedCombo3: true });
      }
    }

    // 5b. Dynamic Blade-Vibration & Snow-Shaving Tilt Animation when engaging Heavy Snowdrifts or Boosting through Deep Snow
    if (this.bladeEngageTimer > 0) {
      this.bladeEngageTimer = Math.max(0, this.bladeEngageTimer - dt);
    }
    const boostingDeepSnow =
      (isBoostEmpowering || this.feverActive) &&
      (Boolean(underCell && underCell.depth >= 2) ||
        this.inDensePatch ||
        (clearedThisFrame > 0 && maxClearedDepth >= 2));
    const heavyEngaged = this.bladeEngageTimer > 0 || hitDeepDrift || boostingDeepSnow;

    const targetBladePitch =
      this.bladeEngageTimer > 0
        ? 0.24
        : boostingDeepSnow
        ? 0.19
        : hitDeepDrift || (clearedThisFrame > 0 && maxClearedDepth >= 2)
        ? 0.11
        : isBoostEmpowering
        ? 0.06
        : 0;
    const targetBladeRoll = boostingDeepSnow
      ? Math.sin(elapsed * 18) * 0.095 - this.steerAngle * 0.22
      : heavyEngaged
      ? Math.sin(elapsed * 24) * 0.065 - this.steerAngle * 0.18
      : -this.steerAngle * 0.1;
    const targetVibAmp =
      this.bladeEngageTimer > 0
        ? 1.0
        : boostingDeepSnow
        ? 0.85
        : hitDeepDrift
        ? 0.55
        : isBoostEmpowering && this.truckSpeed > 2.0
        ? 0.28
        : 0.0;

    this.bladePitch = THREE.MathUtils.damp(this.bladePitch, targetBladePitch, 16, dt);
    this.bladeRoll = THREE.MathUtils.damp(this.bladeRoll, targetBladeRoll, 16, dt);
    this.bladeVib = THREE.MathUtils.damp(this.bladeVib, targetVibAmp, 14, dt);

    const vibY = this.bladeVib > 0.02 ? Math.sin(elapsed * 64) * 0.036 * this.bladeVib : 0;
    const vibZ = this.bladeVib > 0.02 ? Math.cos(elapsed * 52) * 0.028 * this.bladeVib : 0;
    const vibRoll = this.bladeVib > 0.02 ? Math.sin(elapsed * 78) * 0.048 * this.bladeVib : 0;
    this.truck.bladeGroup.position.set(
      0,
      0.36 - this.bladePitch * 0.14 + vibY,
      1.24 - this.bladePitch * 0.12 + vibZ
    );
    this.truck.bladeGroup.rotation.set(this.bladePitch, 0, this.bladeRoll + vibRoll);

    if (heavyEngaged && this.truckSpeed > 1.2 && Math.random() < 0.55) {
      const wingSpan = 1.0 + (this.progress.bladeLevel - 1) * 0.12;
      const sideSign = Math.random() > 0.5 ? 1 : -1;
      const wingX = bladeX + Math.cos(this.truckYaw) * wingSpan * sideSign;
      const wingZ = bladeZ - Math.sin(this.truckYaw) * wingSpan * sideSign;
      this.spawnBurst(wingX, groundY + 0.28, wingZ, 3, isBoostEmpowering ? 'gold' : 'snow', 3.4);
    }

    // 6. Autonomous Mini-Buddy, Snowman Companion, Cozy Pet & Ghost Racer Update
    this.updateMiniBuddy(dt, elapsed);
    this.updateCompanionsAndGhost(dt, elapsed);

    const totalCells = Math.max(1, this.neighborhood.cells.length);
    const clearedPctNow = (this.clearedCellsCount / totalCells) * 100;
    const cottagesLitNow = this.neighborhood.cottages.filter((c) => c.lit).length;
    const cottageRatio = cottagesLitNow / Math.max(1, this.neighborhood.cottages.length);
    cozyAudio.updateDynamicAmbience(
      this.truckSpeed / Math.max(1, maxSpeed),
      this.truckSpeed > 0.5 && (clearedThisFrame > 0 || this.comboTimer > 1.5),
      this.weatherState.gustStrength,
      this.combo,
      clearedPctNow,
      elapsed,
      cottageRatio,
      this.progress.blizzardIntensity * (this.progress.heavyBlizzardMode ? 1.45 : 1.0)
    );

    // 7. Animate cleared snow cells shrinking down
    if (this.snowInstanced) {
      let dirty = false;
      const depthHeights = { 1: 0.24, 2: 0.44, 3: 0.72 };
      const cells = this.neighborhood.cells;
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        if (c.cleared && c.scaleY > 0.001) {
          c.scaleY = THREE.MathUtils.damp(c.scaleY, 0, 16, dt);
          if (c.scaleY < 0.01) c.scaleY = 0;
          _pos.set(c.x, 0.052, c.z);
          _quat.identity();
          _scale.set(
            c.scaleY > 0 ? 1 : 0,
            c.scaleY * depthHeights[c.depth],
            c.scaleY > 0 ? 1 : 0
          );
          _mat4.compose(_pos, _quat, _scale);
          this.snowInstanced.setMatrixAt(i, _mat4);
          dirty = true;
        }
      }
      if (dirty) {
        this.snowInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    // 8. World Encounters (Snowmen, Cocoa Stands, Gifts, Ice Patches, Hearths, Trees)
    const encStreakMult = Math.max(1, this.progress.streakMultiplier || 1);
    this.neighborhood.snowmen.forEach((s) => {
      if (!s.greeted && Math.hypot(this.truckX - s.x, this.truckZ - s.z) < 2.9) {
        s.greeted = true;
        s.waveAnim = 2.8;
        const smFlakes = Math.round(15 * encStreakMult);
        this.runSnowflakes += smFlakes;
        this.pendingFlakeBank += smFlakes;
        this.runScore += 150 * this.combo;
        cozyAudio.playSnowmanWave();
        hapticManager.trigger('wildlife', this.progress.hapticsEnabled);
        this.showToast('snowmanToast');
        this.spawnBurst(s.x, 1.5, s.z, 12, 'gold', 2.4);
      }
    });

    this.neighborhood.cocoaStands.forEach((c) => {
      if (c.cooldownSec > 0) c.cooldownSec = Math.max(0, c.cooldownSec - dt);
      if (c.cooldownSec <= 0 && Math.hypot(this.truckX - c.x, this.truckZ - c.z) < 2.8) {
        c.cooldownSec = 18;
        this.boostCharge = 1;
        this.boostActiveTimer = 3.2;
        this.comboTimer = 3.5 + (this.progress.comboLevel - 1) * 0.35;
        cozyAudio.playUpgrade();
        hapticManager.trigger('boostActivate', this.progress.hapticsEnabled);
        this.showToast('cocoaToast');
        this.spawnBurst(c.x, 1.8, c.z, 16, 'gold', 3.2);
      }
    });

    this.neighborhood.gifts.forEach((g) => {
      if (!g.opened && Math.hypot(this.truckX - g.x, this.truckZ - g.z) < 2.2) {
        g.opened = true;
        this.giftsOpenedInRun++;
        const giftFlakes = Math.round(45 * encStreakMult);
        this.runSnowflakes += giftFlakes;
        this.pendingFlakeBank += giftFlakes;
        this.runScore += 450 * this.combo;
        this.feverMeter = Math.min(1, this.feverMeter + 0.3);
        cozyAudio.playGiftOpen();
        hapticManager.trigger('dailyReward', this.progress.hapticsEnabled);
        this.showToast('giftCrateToast');
        this.callbacks.onGiftOpened();
        this.callbacks.onMissionEvent({ giftOpened: true });
        this.spawnBurst(g.x, 1.0, g.z, 22, 'gold', 4.2);
        if (this.feverMeter >= 1 && !this.feverActive) {
          this.activateFever();
        }
      }
    });

    this.neighborhood.icePatches.forEach((ip) => {
      if (ip.cooldownSec > 0) ip.cooldownSec = Math.max(0, ip.cooldownSec - dt);
      if (ip.cooldownSec <= 0 && Math.hypot(this.truckX - ip.x, this.truckZ - ip.z) < ip.radius + 0.6) {
        ip.cooldownSec = 7;
        this.iceSlideTimer = 1.8;
        cozyAudio.playIceCrack();
        hapticManager.trigger('snowBankImpact', this.progress.hapticsEnabled);
        if (this.activeChallenge?.id === 'powder_only' && !this.challengeFailed) {
          this.challengeFailed = true;
          this.showToast('dailyChallengeFailed');
        } else {
          this.showToast('iceSlideToast');
        }
        this.spawnBurst(this.truckX, 0.2, this.truckZ, 10, 'snow', 3.2);
      }
    });

    this.neighborhood.hearths.forEach((h) => {
      if (!h.triggered && Math.hypot(this.truckX - h.x, this.truckZ - h.z) < 3.4) {
        h.triggered = true;
        let melted = 0;
        for (const c of this.neighborhood.cells) {
          if (!c.cleared && Math.hypot(c.x - h.x, c.z - h.z) <= 4.8) {
            this.clearSnowCell(c, true);
            melted++;
          }
        }
        if (melted > 0) {
          cozyAudio.playUpgrade();
          hapticManager.trigger('cottageLit', this.progress.hapticsEnabled);
          this.showToast('hearthWarmToast');
          this.spawnBurst(h.x, 1.1, h.z, 20, 'gold', 4.4);
        }
      }
    });

    this.neighborhood.trees.forEach((t) => {
      if (t.shakeTimer <= 0 && Math.hypot(this.truckX - t.x, this.truckZ - t.z) < 1.9) {
        t.shakeTimer = 1.0;
        hapticManager.trigger('treeBump', this.progress.hapticsEnabled);
        this.spawnBurst(t.x, 1.9, t.z, 8, 'snow', 2.0);
      }
    });

    // 8b. Winter Wildlife wandering & proximity bonus
    this.neighborhood.wildlife.forEach((w, idx) => {
      const ref = this.wildlifeRefs[idx];
      if (!ref) return;
      const tPhase = elapsed * (w.kind === 'rabbit' ? 0.9 : 0.45) + w.phase;
      const targetX = w.homeX + Math.cos(tPhase) * 2.1;
      const targetZ = w.homeZ + Math.sin(tPhase * 0.8) * 2.1;
      const dx = targetX - w.x;
      const dz = targetZ - w.z;
      w.x = targetX;
      w.z = targetZ;
      if (Math.hypot(dx, dz) > 0.001) {
        w.rotationY = Math.atan2(dx, dz);
      }
      if (w.hopTimer > 0) w.hopTimer = Math.max(0, w.hopTimer - dt);
      const hopHeight =
        w.hopTimer > 0
          ? Math.abs(Math.sin(elapsed * 14)) * 0.45
          : Math.abs(Math.sin(elapsed * (w.kind === 'rabbit' ? 6 : 3.2) + w.phase)) * 0.08;
      ref.group.position.set(w.x, groundHeightAt(w.x, w.z) + hopHeight, w.z);
      ref.group.rotation.y = w.rotationY;
      ref.headGroup.rotation.x = Math.sin(elapsed * 2.4 + w.phase) * 0.14;

      if (!w.bonusClaimed && Math.hypot(this.truckX - w.x, this.truckZ - w.z) < 3.2) {
        w.bonusClaimed = true;
        w.hopTimer = 3.0;
        const wildFlakes = Math.round(20 * encStreakMult);
        this.runSnowflakes += wildFlakes;
        this.pendingFlakeBank += wildFlakes;
        this.runScore += 200 * this.combo;
        cozyAudio.playSnowmanWave();
        hapticManager.trigger('wildlife', this.progress.hapticsEnabled);
        this.showToast('wildlifeToast');
        this.spawnBurst(w.x, 0.9, w.z, 12, 'gold', 2.4);
      }
    });

    // 9. Combo Decay & Toast Timer
    if (this.comboTimer > 0) {
      const windSpeed = Math.hypot(this.weatherState.windX, this.weatherState.windZ) * 14;
      const windDecayPenalty = 1 + Math.min(0.65, windSpeed / 95);
      this.comboTimer = Math.max(0, this.comboTimer - dt * windDecayPenalty);
      if (this.comboTimer === 0) this.combo = 1;
    }
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) this.toastMessage = null;
    }

    // 10. Camera Follow + Shake
    this.camTargetX = THREE.MathUtils.damp(this.camTargetX, this.truckX, 5.5, dt);
    this.camTargetZ = THREE.MathUtils.damp(this.camTargetZ, this.truckZ, 5.5, dt);

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.002) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(
      this.camTargetX + 20 + shakeX,
      19 + shakeY,
      this.camTargetZ + 20
    );
    this.camera.lookAt(this.camTargetX, 0.5, this.camTargetZ);

    // Sample snow-cleared-over-time curve every 2s for Victory Analytics chart
    this.timelineSampleAccum += dt;
    if (this.timelineSampleAccum >= 2.0 && this.clearedTimeline.length < 180) {
      this.timelineSampleAccum = 0;
      this.clearedTimeline.push({
        t: Math.round(this.elapsedSec),
        pct: Number(clearedPctNow.toFixed(1)),
        flakes: this.runSnowflakes,
      });
    }

    // 11. Victory Check
    if (!this.victoryTriggered && clearedPctNow >= 95) {
      this.victoryTriggered = true;
      this.mode = 'victory';
      if (this.activeChallenge) {
        if (this.activeChallenge.id === 'no_boost') {
          this.challengeCompleted = !this.challengeFailed;
        } else if (this.activeChallenge.id === 'powder_only') {
          this.challengeCompleted = !this.challengeFailed && this.maxRunCombo >= 6;
        } else if (this.activeChallenge.id === 'speed_90s') {
          this.challengeCompleted = !this.challengeFailed && this.elapsedSec <= 90;
        } else if (this.activeChallenge.id === 'full_cottages') {
          this.challengeCompleted =
            !this.challengeFailed && cottagesLitNow >= this.neighborhood.cottages.length;
        }
      }

      cozyAudio.setFeverMode(false);
      cozyAudio.updateDynamicAmbience(0, false, this.weatherState.gustStrength, 1, 100, elapsed);
      cozyAudio.playVictory();
      hapticManager.trigger('dailyReward', this.progress.hapticsEnabled);
      if (this.pendingFlakeBank > 0 || this.hasGoldPickupBank) {
        this.callbacks.onSnowflakesEarned(
          this.pendingFlakeBank,
          this.pendingClearedBank,
          this.hasGoldPickupBank
        );
        this.pendingFlakeBank = 0;
        this.pendingClearedBank = 0;
        this.hasGoldPickupBank = false;
      }
      this.clearedTimeline.push({
        t: Math.round(this.elapsedSec),
        pct: Math.min(100, Math.round(clearedPctNow)),
        flakes: this.runSnowflakes,
      });
      this.emitHud();
      this.callbacks.onLevelComplete({
        neighborhoodName: this.neighborhood.name,
        seed: this.neighborhood.seed,
        biome: this.neighborhood.biome,
        score: this.runScore,
        snowClearedPct: Math.min(100, Math.round(clearedPctNow)),
        maxCombo: this.maxRunCombo,
        durationSec: Math.round(this.elapsedSec),
        challengeCompleted: this.challengeCompleted,
        challengeId: this.activeChallenge?.id ?? null,
        clearedTimeline: [...this.clearedTimeline],
      });
      return;
    }

    // 12. Throttled HUD Sync
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.1) {
      this.hudSyncAccum = 0;
      if (this.pendingFlakeBank > 0 || this.hasGoldPickupBank) {
        this.callbacks.onSnowflakesEarned(
          this.pendingFlakeBank,
          this.pendingClearedBank,
          this.hasGoldPickupBank
        );
        this.pendingFlakeBank = 0;
        this.pendingClearedBank = 0;
        this.hasGoldPickupBank = false;
      }
      this.emitHud();
    }
  }

  private emitHud() {
    const total = Math.max(1, this.neighborhood.cells.length);
    const maxComboWin = 2.6 + (this.progress.comboLevel - 1) * 0.35;
    const windAngleDeg = Math.round(
      ((Math.atan2(this.weatherState.windZ, this.weatherState.windX) * 180) / Math.PI + 360) % 360
    );
    const windSpeedKmh = Math.round(
      Math.hypot(this.weatherState.windX, this.weatherState.windZ) * 14
    );
    // Wind impact on effective combo decay speed (used by HUD & Wind-vs-Combo correlation chart)
    const windDecayPenalty = 1 + Math.min(0.65, windSpeedKmh / 95);
    const comboDecayRatePerSec = Number((windDecayPenalty / Math.max(1, maxComboWin)).toFixed(3));

    const cutoffT = this.elapsedSec - 30;
    if (this.comboTrailHistory.length > 0 && this.comboTrailHistory[0].t < cutoffT) {
      this.comboTrailHistory = this.comboTrailHistory.filter((m) => m.t >= cutoffT);
    }
    const comboTrailMarkers: ComboTrailMarker[] = this.comboTrailHistory.slice(-28).map((m) => ({
      x: Number(m.x.toFixed(1)),
      z: Number(m.z.toFixed(1)),
      combo: m.combo,
      ageSec: Number(Math.max(0, this.elapsedSec - m.t).toFixed(1)),
    }));

    const weatherWarning =
      this.climateEvent === 'none' &&
      (this.pendingClimateEvent === 'blizzard' || this.pendingClimateEvent === 'ice_storm') &&
      this.climateCooldown > 0 &&
      this.climateCooldown <= 7
        ? { kind: 'blizzard' as const, etaSec: Math.ceil(this.climateCooldown) }
        : windSpeedKmh >= 42 ||
          ((this.climateEvent === 'blizzard' || this.climateEvent === 'ice_storm') &&
            this.climateTimer > 0)
        ? {
            kind:
              this.climateEvent === 'blizzard' || this.climateEvent === 'ice_storm'
                ? ('blizzard' as const)
                : ('wind' as const),
            etaSec: Math.max(1, Math.ceil(this.climateTimer || 5)),
          }
        : null;

    const phaseBaseTime: Record<WeatherPhase, number> = {
      morning: 0.28,
      flurry: 0.48,
      sunset: 0.73,
      aurora: 0.9,
      morning_fog: 0.22,
    };
    const cycleOffset = ((this.elapsedSec % 180) / 180) * 0.1;
    const rawTod = (phaseBaseTime[this.weatherState.phase] ?? 0.35) + cycleOffset;
    const timeOfDay = Number((rawTod % 1).toFixed(3));

    // Local snow depth estimate within ~3.6m radius around the truck
    let nearbySnowCells = 0;
    let snowDepthSumCm = 0;
    const cx = Math.round(this.truckX);
    const cz = Math.round(this.truckZ);
    const depthCmMap: Record<1 | 2 | 3, number> = { 1: 14, 2: 30, 3: 52 };
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        if (dx * dx + dz * dz > 13) continue;
        const cell = this.neighborhood.cellMap.get(`${cx + dx},${cz + dz}`);
        if (cell && !cell.cleared) {
          nearbySnowCells++;
          snowDepthSumCm += depthCmMap[cell.depth];
        }
      }
    }
    let densePatchBonusCm = 0;
    for (let i = 0; i < this.densePatches.length; i++) {
      const dp = this.densePatches[i];
      if (!dp.active) continue;
      if (Math.hypot(dp.x - this.truckX, dp.z - this.truckZ) <= dp.radius + 3.2) {
        densePatchBonusCm = Math.max(
          densePatchBonusCm,
          Math.round(18 * (1 - dp.clearedProgress))
        );
      }
    }
    const avgBaseDepthCm = nearbySnowCells > 0 ? snowDepthSumCm / nearbySnowCells : 0;
    const localSnowDepthCm = Math.min(
      75,
      Math.round(
        (nearbySnowCells > 0 ? avgBaseDepthCm + densePatchBonusCm : densePatchBonusCm) *
          (this.progress.heavyBlizzardMode ? 1.15 : 1.0)
      )
    );

    this.callbacks.onHudUpdate({
      neighborhoodName: this.neighborhood.name,
      seed: this.neighborhood.seed,
      biome: this.neighborhood.biome,
      clearedPct: Math.min(100, (this.clearedCellsCount / total) * 100),
      clearedCells: this.clearedCellsCount,
      totalCells: total,
      runScore: this.runScore,
      runSnowflakes: this.runSnowflakes,
      combo: this.combo,
      comboTimerPct: Math.min(1, this.comboTimer / maxComboWin),
      boostCharge: this.boostCharge,
      isBoosting: this.boostActiveTimer > 0 || this.holdBoostActive,
      feverMeter: this.feverMeter,
      feverActive: this.feverActive,
      feverTimeLeft: this.feverTimer,
      cottagesLit: this.neighborhood.cottages.filter((c) => c.lit).length,
      totalCottages: this.neighborhood.cottages.length,
      snowmenGreeted: this.neighborhood.snowmen.filter((s) => s.greeted).length,
      giftsOpenedInRun: this.giftsOpenedInRun,
      elapsedSec: Math.floor(this.elapsedSec),
      hasGhost: Boolean(
        this.progress.ghostEnabled && this.activeGhost && this.activeGhost.frames.length >= 2
      ),
      ghostBestSec: this.activeGhost ? Math.round(this.activeGhost.durationSec) : null,
      bestSeedDurationSec: this.activeGhost ? Math.round(this.activeGhost.durationSec) : null,
      streakMultiplier: this.progress.streakMultiplier || 1,
      weather: { ...this.weatherState },
      climateEvent: this.climateEvent,
      climateTimeLeft: Math.ceil(this.climateTimer),
      weatherWarning,
      wildlifeBonusClaimed: this.neighborhood.wildlife.filter((w) => w.bonusClaimed).length,
      wildlifeTotal: this.neighborhood.wildlife.length,
      liveWeatherLabel: this.liveWeatherMod.label,
      toastMessage: this.toastMessage,
      worldTheme: this.progress.worldTheme,
      heavyBlizzardMode: this.progress.heavyBlizzardMode,
      windAngleDeg,
      windSpeedKmh,
      comboDecayRatePerSec,
      comboTrailMarkers,
      timeOfDay,
      timeOfDayPct: Number((((this.elapsedSec % 180) / 180) * 100).toFixed(1)),
      deepDriftSlowing: this.deepDriftSlowing,
      activeChallengeId: this.activeChallenge?.id ?? null,
      challengeFailed: this.challengeFailed,
      challengeCompleted: this.challengeCompleted,
      spatial8dEnabled: this.progress.spatial8dEnabled,
      localSnowDepthCm,
      localSnowCellsNearby: nearbySnowCells,
      rescuedCabins: this.rescuedCabinsInRun,
      sledRunActive: this.sledRunTimer > 0,
      sledRunTimeLeft: Math.ceil(this.sledRunTimer),
      ghostAheadSec:
        this.progress.ghostEnabled && this.activeGhost && this.activeGhost.durationSec > 0
          ? Math.round(
              (this.clearedCellsCount / total) * this.activeGhost.durationSec - this.elapsedSec
            )
          : null,
      activeCrateBuff:
        this.frozenBuffTimer > 0
          ? { kind: 'frozen', timeLeft: Math.ceil(this.frozenBuffTimer) }
          : this.turboBuffTimer > 0
          ? { kind: 'turbo', timeLeft: Math.ceil(this.turboBuffTimer) }
          : this.magnetBuffTimer > 0
          ? { kind: 'magnet', timeLeft: Math.ceil(this.magnetBuffTimer) }
          : this.wideBladeBuffTimer > 0
          ? { kind: 'wide', timeLeft: Math.ceil(this.wideBladeBuffTimer) }
          : null,
      airborne: this.truckHopY > 0.1,
      coinChain: this.coinChain,
      radarData: this.buildRadarSnapshot(),
    });
  }

  private findNearestObjective(): {
    x: number;
    z: number;
    kind: 'boss' | 'cabin' | 'crate' | 'snow';
  } | null {
    if (!this.neighborhood) return null;
    let best: { x: number; z: number; kind: 'boss' | 'cabin' | 'crate' | 'snow' } | null = null;
    let bestDist = Infinity;

    for (const bd of this.neighborhood.bossDrifts) {
      if (bd.defeated) continue;
      const d = Math.hypot(bd.x - this.truckX, bd.z - this.truckZ);
      if (d < bestDist) {
        bestDist = d;
        best = { x: bd.x, z: bd.z, kind: 'boss' };
      }
    }
    if (best) return best;

    for (const c of this.neighborhood.cottages) {
      if (c.lit) continue;
      const d = Math.hypot(c.x - this.truckX, c.z - this.truckZ);
      if (d < bestDist) {
        bestDist = d;
        best = { x: c.x, z: c.z, kind: 'cabin' };
      }
    }
    if (best) return best;

    for (const pc of this.neighborhood.powerCrates) {
      if (pc.collected) continue;
      const d = Math.hypot(pc.x - this.truckX, pc.z - this.truckZ);
      if (d < bestDist) {
        bestDist = d;
        best = { x: pc.x, z: pc.z, kind: 'crate' };
      }
    }
    if (best) return best;

    for (let i = 0; i < this.neighborhood.cells.length; i += 2) {
      const cell = this.neighborhood.cells[i];
      if (cell.cleared) continue;
      const d = Math.hypot(cell.x - this.truckX, cell.z - this.truckZ);
      if (d < bestDist) {
        bestDist = d;
        best = { x: cell.x, z: cell.z, kind: 'snow' };
      }
    }
    return best;
  }

  private buildRadarSnapshot(): RadarData | null {
    if (!this.neighborhood) return null;
    const nearest = this.findNearestObjective();
    const nearestArrowAngleDeg = nearest
      ? Math.round(
          (Math.atan2(nearest.x - this.truckX, nearest.z - this.truckZ) * 180) / Math.PI
        )
      : null;
    return {
      truckX: this.truckX,
      truckZ: this.truckZ,
      truckYaw: this.truckYaw,
      halfExtent: 19,
      cabins: this.neighborhood.cottages.map((c) => ({ x: c.x, z: c.z, lit: c.lit })),
      crates: this.neighborhood.powerCrates
        .filter((pc) => !pc.collected)
        .map((pc) => ({ x: pc.x, z: pc.z, kind: pc.kind })),
      bosses: this.neighborhood.bossDrifts
        .filter((bd) => !bd.defeated)
        .map((bd) => ({ x: bd.x, z: bd.z, hpPct: bd.hp / bd.maxHp })),
      coins: this.neighborhood.coins
        .filter((c) => !c.collected)
        .slice(0, 18)
        .map((c) => ({ x: c.x, z: c.z })),
      nearestArrowAngleDeg,
      nearestArrowKind: nearest ? nearest.kind : null,
    };
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    cancelAnimationFrame(this.fencePollId);
    clearTimeout(this.frameId);
    clearTimeout(this.fencePollId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.terrainMesh.geometry.dispose();
    this.terrainMat.dispose();
    this.ambientSnowPoints.geometry.dispose();
    (this.ambientSnowPoints.material as THREE.Material).dispose();
    this.shadowTex.dispose();
    this.snowTex.dispose();
    this.snowNormalTex.dispose();
    this.snowRoughnessTex.dispose();
    this.snowBlockTex.dispose();
    this.snowBlockNormalTex.dispose();
    this.snowSpriteTex.dispose();
    this.roadTex.dispose();
    this.roadNormalTex.dispose();
    this.swirlFrostTex.dispose();
    this.densePatchInstanced.geometry.dispose();
    (this.densePatchInstanced.material as THREE.Material).dispose();
    this.denseDeformParticlesInstanced.geometry.dispose();
    (this.denseDeformParticlesInstanced.material as THREE.Material).dispose();
    this.plowedGlowInstanced.geometry.dispose();
    (this.plowedGlowInstanced.material as THREE.Material).dispose();
    this.swirlFrostInstanced.geometry.dispose();
    (this.swirlFrostInstanced.material as THREE.Material).dispose();
    this.diamondDustInstanced.geometry.dispose();
    (this.diamondDustInstanced.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
