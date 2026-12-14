import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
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
  PhotoFilterId,
  PlayerProgress,
  resolveWeatherForHour,
  RunProgressSample,
  SNOW_TRAIL_CATALOG,
  SNOWMAN_CATALOG,
  TempCosmeticId,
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
} from './levelGenerator';
import {
  applyTempCosmeticOnTruck,
  applyTruckAppearance,
  BuddyRefs,
  CompanionRefs,
  CottageRefs,
  CozyPetRefs,
  createCocoaStandModel,
  createCottageModel,
  createCozyPetModel,
  createGiftCrateModel,
  createGhostTruckModel,
  createHearthModel,
  createIcePatchModel,
  createMiniBuddyModel,
  createRoadTexture,
  createSnowflakeSpriteTexture,
  createSnowGroundTexture,
  createSnowmanCompanionModel,
  createSnowmanModel,
  createSnowplowTruck,
  createSoftShadowTexture,
  createStreetLampModel,
  createWinterWildlifeModel,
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
const _targetBg = new THREE.Color();
const _targetFog = new THREE.Color();
const _upAxis = new THREE.Vector3(0, 1, 0);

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

export interface EngineCallbacks {
  onHudUpdate: (hud: LiveHudState) => void;
  onSnowflakesEarned: (amount: number, clearedCount: number, isGoldFlake?: boolean) => void;
  onGiftOpened: () => void;
  onMissionEvent: (evt: {
    snowDelta?: number;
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
}

const UltraHdScreenShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uTime: { value: 0 },
    uSharpness: { value: 0.28 },
    uFrostAmount: { value: 0.0 },
    uFilterMode: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uSharpness;
    uniform float uFrostAmount;
    uniform float uFilterMode;
    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float frostNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    void main() {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 up = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
      vec3 down = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
      vec3 left = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
      vec3 right = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;

      // Subtle unsharp mask for Ultra-HD edge & snow crystal clarity
      vec3 sharp = base.rgb + uSharpness * (4.0 * base.rgb - up - down - left - right);
      vec3 col = clamp(sharp, 0.0, 4.0);

      // Photo Mode post-processing filters (1=Warm Sepia, 2=Cold Arctic, 3=Vintage Polaroid)
      if (uFilterMode > 0.5 && uFilterMode < 1.5) {
        vec3 sepia = vec3(
          dot(col, vec3(0.393, 0.769, 0.189)),
          dot(col, vec3(0.349, 0.686, 0.168)),
          dot(col, vec3(0.272, 0.534, 0.131))
        );
        col = mix(col, sepia * vec3(1.06, 0.99, 0.9), 0.85);
      } else if (uFilterMode >= 1.5 && uFilterMode < 2.5) {
        col = (col - 0.5) * 1.12 + 0.5;
        col *= vec3(0.88, 0.99, 1.14);
        col = max(col, 0.0);
      } else if (uFilterMode >= 2.5) {
        col = mix(col, col * vec3(1.05, 1.0, 0.92) + vec3(0.02, 0.04, 0.06), 0.78);
        float vig = smoothstep(0.45, 0.92, length(vUv - 0.5));
        col *= (1.0 - vig * 0.24);
      }

      // Corner-only screen-space frost accumulation during heavy blizzard (strictly 0.0 at center)
      if (uFrostAmount > 0.01) {
        vec2 centered = (vUv - 0.5) * 2.0;
        float cornerDist = length(centered * vec2(0.92, 0.96));
        float cornerMask = smoothstep(0.86, 1.38, cornerDist);
        float n1 = frostNoise(vUv * 18.0 + vec2(uTime * 0.04, -uTime * 0.03));
        float n2 = frostNoise(vUv * 42.0 - vec2(uTime * 0.02, 0.0));
        float crystal = clamp(n1 * 0.62 + n2 * 0.48, 0.0, 1.0);
        float frostAlpha = clamp(cornerMask * (0.45 + crystal * 0.75) * uFrostAmount * 0.72, 0.0, 0.78);
        vec3 frostColor = mix(vec3(0.76, 0.9, 1.0), vec3(0.96, 0.99, 1.0), crystal);
        col = mix(col, frostColor, frostAlpha);
      }

      gl_FragColor = vec4(col, base.a);
    }
  `,
};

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
    fogDensity: 0.0012,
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
    fogDensity: 0.0016,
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
    fogDensity: 0.0015,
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
    fogDensity: 0.0011,
    snowfallIntensity: 1.5,
    windX: 1.85,
    windZ: -1.25,
    gustStrength: 0.8,
    nightLights: true,
  },
};

export class SnowplowEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private screenEffectsPass: ShaderPass | null = null;
  private photoFilter: PhotoFilterId = 'none';
  private frostAccum = 0;
  private outlineAlpha = 0;
  private clearedTimeline: RunProgressSample[] = [];
  private timelineSampleAccum = 0;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private frameId = 0;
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
  private snowSpriteTex: THREE.CanvasTexture;
  private roadTex: THREE.CanvasTexture;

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
  private snowmanRefs: SnowmanRefs[] = [];
  private lampBulbMats: THREE.MeshStandardMaterial[] = [];
  private giftMeshes: THREE.Group[] = [];
  private hearthRefs: Array<{
    group: THREE.Group;
    flameMesh: THREE.Mesh;
    light: THREE.PointLight | null;
  }> = [];
  private wildlifeRefs: WildlifeRefs[] = [];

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
  private frustumSize = 20;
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

  // Simulation state
  private mode: 'title' | 'playing' | 'paused' | 'victory' | 'photo' | 'replay' = 'title';
  private progress: PlayerProgress;
  private callbacks: EngineCallbacks;

  // Dynamic Climate & Live Weather Modifiers
  private liveWeatherMod: { intensityMult: number; windMult: number; label: string | null } = {
    intensityMult: 1,
    windMult: 1,
    label: null,
  };
  private climateEvent: DynamicClimateEvent = 'none';
  private pendingClimateEvent: 'blizzard' | 'sunshine' = 'blizzard';
  private climateTimer = 0;
  private climateCooldown = 18;
  private blizzardWarningBeeped = false;

  // Photo Mode free camera state
  private photoYaw = 0.785;
  private photoPitch = 0.62;
  private photoPanX = 0;
  private photoPanZ = 0;

  // Replay Editor playback state
  private replayState: {
    frames: GhostFrame[];
    cursorTime: number;
    startSec: number;
    endSec: number;
    speed: number;
    playing: boolean;
  } = {
    frames: [],
    cursorTime: 0,
    startSec: 0,
    endSec: 10,
    speed: 1,
    playing: false,
  };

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
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const initW = Math.max(1, container.clientWidth || window.innerWidth);
    const initH = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(initW, initH, false);
    const domEl = this.renderer.domElement;
    domEl.style.display = 'block';
    domEl.style.width = '100%';
    domEl.style.height = '100%';
    container.appendChild(domEl);

    // 3. Scene & Balanced Studio Environment (subtle IBL so all 5 themes stay crisp & vivid)
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.2;
    pmrem.dispose();

    this.scene.background = new THREE.Color(0xbce0fb);
    this.scene.fog = new THREE.FogExp2(0xbce0fb, 0.00055);

    // 4. Isometric Orthographic Camera (responsive frustum on both desktop & portrait mobile viewports)
    const aspect = Math.max(0.45, initW / initH);
    const baseTitleFrustum = 22.5;
    const effFrustum = aspect < 1 ? baseTitleFrustum / Math.max(0.56, aspect * 0.94) : baseTitleFrustum;
    this.camera = new THREE.OrthographicCamera(
      (-effFrustum * aspect) / 2,
      (effFrustum * aspect) / 2,
      effFrustum / 2,
      -effFrustum / 2,
      0.5,
      160
    );
    this.camera.position.set(19, 16.5, 19);
    this.camera.lookAt(0, 0.4, 0);

    // 5. Three-Point Cozy Lighting Rig (balanced to preserve terrain & drift contrast)
    this.hemiLight = new THREE.HemisphereLight(0xd9ecff, 0xd8cce6, 0.68);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe6c4, 1.24);
    this.keyLight.position.set(18, 28, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 72;
    const d = 26;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0xb8d4ff, 0.34);
    this.rimLight.position.set(-18, 12, -16);
    this.scene.add(this.rimLight);

    // 6. Shared Procedural Textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.shadowTex = createSoftShadowTexture();
    this.snowTex = createSnowGroundTexture(maxAniso);
    this.snowSpriteTex = createSnowflakeSpriteTexture();
    this.roadTex = createRoadTexture(maxAniso);

    // 7. Continuous Rolling Winter Terrain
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
    this.terrainMat = new THREE.MeshStandardMaterial({
      color: initialTheme.terrainHex,
      map: this.snowTex,
      roughness: 0.92,
      metalness: 0.0,
    });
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
    applyTempCosmeticOnTruck(this.truck, this.getActiveTempCosmetic());
    this.scene.add(this.truck.group);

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
    const indentGeo = new THREE.BoxGeometry(0.38, 0.026, 0.46);
    const indentMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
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
      roughness: 0.72,
      metalness: 0.04,
    });
    this.densePatchInstanced = new THREE.InstancedMesh(
      denseMoundGeo,
      denseMoundMat,
      this.maxDensePatches * this.lumpsPerPatch
    );
    this.densePatchInstanced.castShadow = !this.isSoftwareGl;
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

    // 10f. Luminous Plowed-Path Glow Tiles (ethereal glow captured by UnrealBloomPass)
    const wakeGeo = new THREE.PlaneGeometry(0.94, 0.94);
    wakeGeo.rotateX(-Math.PI / 2);
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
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

    // 11. MSAA Post-Processing Bloom + Ultra-HD Sharpen / Frost / Photo Shader Pass (GPU only)
    if (!this.isSoftwareGl) {
      try {
        const gl = this.renderer.getContext();
        const isWebGL2 =
          typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
        const maxSamples = isWebGL2
          ? Math.min(4, Math.max(0, this.renderer.capabilities.maxSamples || 0))
          : 0;
        const hasHalfFloat = Boolean(
          isWebGL2 &&
            (gl.getExtension('EXT_color_buffer_half_float') ||
              gl.getExtension('EXT_color_buffer_float'))
        );
        const pr = this.renderer.getPixelRatio();
        let composer: EffectComposer;
        try {
          if (maxSamples > 0 || hasHalfFloat) {
            const msaaRt = new THREE.WebGLRenderTarget(
              Math.max(1, Math.round(initW * pr)),
              Math.max(1, Math.round(initH * pr)),
              {
                samples: maxSamples,
                type: hasHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
              }
            );
            composer = new EffectComposer(this.renderer, msaaRt);
          } else {
            composer = new EffectComposer(this.renderer);
          }
        } catch {
          composer = new EffectComposer(this.renderer);
        }
        composer.setPixelRatio(pr);
        composer.setSize(initW, initH);
        composer.addPass(new RenderPass(this.scene, this.camera));
        const bloomPass = new UnrealBloomPass(
          new THREE.Vector2(initW, initH),
          0.26,
          0.4,
          0.95
        );
        composer.addPass(bloomPass);
        const screenEffectsPass = new ShaderPass(UltraHdScreenShader);
        screenEffectsPass.uniforms.uResolution.value.set(
          Math.max(1, initW * pr),
          Math.max(1, initH * pr)
        );
        composer.addPass(screenEffectsPass);
        composer.addPass(new OutputPass());
        this.composer = composer;
        this.bloomPass = bloomPass;
        this.screenEffectsPass = screenEffectsPass;
      } catch {
        this.composer = null;
        this.bloomPass = null;
        this.screenEffectsPass = null;
      }
    }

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
      this.snowSpriteTex,
      this.roadTex,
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
    this.snowmanRefs = [];
    this.lampBulbMats = [];
    this.giftMeshes = [];
    this.hearthRefs = [];
    this.wildlifeRefs = [];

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
    this.pendingClimateEvent = Math.random() < 0.55 ? 'blizzard' : 'sunshine';
    this.climateTimer = 0;
    this.climateCooldown = 16;
    this.blizzardWarningBeeped = false;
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
    this.ghostTruck.visible = Boolean(ghostRecording && ghostRecording.frames.length >= 2);
    cozyAudio.setFeverMode(false);

    // 1. Road paving
    const roadCells = this.neighborhood.cells;
    const roadTileGeo = new THREE.BoxGeometry(1.04, 0.04, 1.04);
    const roadTileMat = new THREE.MeshStandardMaterial({
      color: themeDef.roadHex,
      map: this.roadTex,
      roughness: 0.86,
      metalness: 0.04,
    });
    this.roadTileMat = roadTileMat;
    const roadInst = new THREE.InstancedMesh(roadTileGeo, roadTileMat, roadCells.length);
    roadInst.receiveShadow = true;
    for (let i = 0; i < roadCells.length; i++) {
      const c = roadCells[i];
      _pos.set(c.x, 0.02, c.z);
      _quat.identity();
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      roadInst.setMatrixAt(i, _mat4);
    }
    roadInst.instanceMatrix.needsUpdate = true;
    roadInst.computeBoundingSphere();
    this.worldGroup.add(roadInst);

    // 2. Plowable Snow / World Drift Carpet
    const snowGeo = new THREE.BoxGeometry(0.96, 1, 0.96);
    snowGeo.translate(0, 0.5, 0);
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.02,
    });
    this.snowInstanced = new THREE.InstancedMesh(snowGeo, snowMat, roadCells.length);
    this.snowInstanced.castShadow = true;
    this.snowInstanced.receiveShadow = true;
    this.snowInstanced.frustumCulled = false;

    const depthHeights = { 1: 0.24, 2: 0.44, 3: 0.72 };
    const depthColors: Record<1 | 2 | 3, number> = {
      1: themeDef.driftColors[0],
      2: themeDef.driftColors[1],
      3: themeDef.driftColors[2],
    };
    for (let i = 0; i < roadCells.length; i++) {
      const c = roadCells[i];
      _pos.set(c.x, 0.04, c.z);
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
      mesh.position.set(g.x, 0.04, g.z);
      this.worldGroup.add(mesh);
      this.giftMeshes.push(mesh);
    });

    // 9. Slippery Ice Patches
    this.neighborhood.icePatches.forEach((ip) => {
      const ice = createIcePatchModel(ip.radius);
      ice.position.set(ip.x, 0.045, ip.z);
      this.worldGroup.add(ice);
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
        _color.setHex(t.tint).lerp(new THREE.Color(0xf4f9ff), 0.35);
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
    this.truck.group.position.set(this.truckX, 0.02, this.truckZ);
    this.truck.group.rotation.y = this.truckYaw;
    this.buddy.group.position.set(this.buddyX, 0.02, this.buddyZ);
    this.snowmanCompanion.group.position.set(this.snowmanX, 0.02, this.snowmanZ);
    if (this.cozyPet) {
      this.cozyPet.group.position.set(this.petX, 0.02, this.petZ);
    }
    if (this.activeGhost && this.activeGhost.frames.length >= 2) {
      const f0 = this.activeGhost.frames[0];
      this.ghostTruck.position.set(f0.x, 0.04, f0.z);
      this.ghostTruck.rotation.y = f0.yaw;
    }

    this.refreshWeatherState(true);
    this.emitHud();
  }

  public setGhostRecording(ghost: GhostRecording | null) {
    this.activeGhost = ghost;
    this.ghostCursor = 0;
    this.ghostTruck.visible = Boolean(ghost && ghost.frames.length >= 2);
    if (this.ghostTruck.visible && ghost && ghost.frames[0]) {
      this.ghostTruck.position.set(ghost.frames[0].x, 0.04, ghost.frames[0].z);
      this.ghostTruck.rotation.y = ghost.frames[0].yaw;
    }
  }

  public getRecordedFrames(): GhostFrame[] {
    return this.recordedFrames;
  }

  public setMode(mode: 'title' | 'playing' | 'paused' | 'victory' | 'photo' | 'replay') {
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
    if (mode !== 'replay') {
      this.replayState.playing = false;
      this.ghostTruck.visible = Boolean(this.activeGhost && this.activeGhost.frames.length >= 2);
    }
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

  public enterPhotoMode() {
    this.photoPanX = this.truckX;
    this.photoPanZ = this.truckZ;
    this.photoYaw = Math.PI * 0.25;
    this.photoPitch = 0.62;
    this.setMode('photo');
  }

  public setPhotoFilter(filter: PhotoFilterId) {
    this.photoFilter = filter;
    if (this.screenEffectsPass) {
      this.screenEffectsPass.uniforms.uFilterMode.value =
        this.mode === 'photo'
          ? filter === 'warm_sepia'
            ? 1.0
            : filter === 'cold_arctic'
            ? 2.0
            : filter === 'vintage_polaroid'
            ? 3.0
            : 0.0
          : 0.0;
    }
    if (!this.contextLost) this.renderScene();
  }

  public forceDynamicClimateEvent(kind: 'blizzard' | 'sunshine', durationSec = 12) {
    this.climateEvent = kind;
    this.climateTimer = Math.max(4, durationSec);
    this.climateCooldown = 26;
    this.blizzardWarningBeeped = false;
    this.refreshWeatherState(false);
    this.showToast(kind === 'blizzard' ? 'climateBlizzard' : 'climateSunshine');
    cozyAudio.playSnowmanWave();
  }

  public panPhotoCamera(dx: number, dz: number) {
    this.photoPanX = THREE.MathUtils.clamp(this.photoPanX + dx, -28, 28);
    this.photoPanZ = THREE.MathUtils.clamp(this.photoPanZ + dz, -28, 28);
  }

  public orbitPhotoCamera(dYaw: number, dPitch: number) {
    this.photoYaw += dYaw;
    this.photoPitch = THREE.MathUtils.clamp(this.photoPitch + dPitch, 0.28, 1.25);
  }

  public resetPhotoCamera() {
    this.photoPanX = this.truckX;
    this.photoPanZ = this.truckZ;
    this.photoYaw = Math.PI * 0.25;
    this.photoPitch = 0.62;
    this.camZoom = 1.0;
    this.camera.zoom = 1.0;
    this.camera.updateProjectionMatrix();
  }

  public startReplayPlayback(
    frames: GhostFrame[],
    startSec: number,
    endSec: number,
    speed: number
  ) {
    this.replayState = {
      frames,
      cursorTime: startSec,
      startSec,
      endSec: Math.max(startSec + 0.5, endSec),
      speed,
      playing: true,
    };
    this.ghostTruck.visible = true;
    this.setMode('replay');
  }

  public setReplayRange(startSec: number, endSec: number, speed: number, playing: boolean) {
    this.replayState.startSec = startSec;
    this.replayState.endSec = Math.max(startSec + 0.5, endSec);
    this.replayState.speed = speed;
    this.replayState.playing = playing;
    if (this.replayState.cursorTime < startSec || this.replayState.cursorTime > this.replayState.endSec) {
      this.replayState.cursorTime = startSec;
    }
  }

  public seekReplayTime(tSec: number) {
    this.replayState.cursorTime = THREE.MathUtils.clamp(
      tSec,
      this.replayState.startSec,
      this.replayState.endSec
    );
  }

  public stopReplayPlayback() {
    this.replayState.playing = false;
    this.setMode('paused');
  }

  public startClipCaptureStream(fps = 30): MediaStream {
    const canvas = this.renderer.domElement as HTMLCanvasElement & {
      captureStream?: (frameRate?: number) => MediaStream;
    };
    if (typeof canvas.captureStream === 'function') {
      return canvas.captureStream(fps);
    }
    throw new Error('Canvas captureStream is not supported in this browser.');
  }

  public updateProgress(progress: PlayerProgress) {
    const appearanceChanged =
      progress.truckColor !== this.progress.truckColor ||
      progress.activeVariant !== this.progress.activeVariant;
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
    }
    if (tempCosmeticChanged) {
      applyTempCosmeticOnTruck(this.truck, this.getActiveTempCosmetic());
    }
    if (worldThemeChanged) {
      this.applyWorldThemeToScene(progress.worldTheme);
      this.loadSeed(this.neighborhood?.seed || 'FROST-101', this.activeGhost, true);
    }
    if (darkOrWeatherChanged || worldThemeChanged) {
      this.refreshWeatherState(progress.darkMode !== prevDark || worldThemeChanged);
      this.renderScene();
    }
    cozyAudio.setWeatherMood(
      this.weatherState.phase,
      this.progress.heavyBlizzardMode,
      this.progress.worldTheme
    );
    this.buddy.group.visible = progress.buddyLevel > 0;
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
        _color.setHex(tint).lerp(new THREE.Color(def.driftColors[0]), 0.3);
        this.treeTopBInstanced.setColorAt(i, _color);
      }
      if (this.treeTopAInstanced.instanceColor) this.treeTopAInstanced.instanceColor.needsUpdate = true;
      if (this.treeTopBInstanced.instanceColor) this.treeTopBInstanced.instanceColor.needsUpdate = true;
    }

    const isWinterTheme = theme === 'winter';
    this.cottageRefs.forEach((c, idx) => {
      if (c.roofMat) c.roofMat.color.setHex(def.roofPalette[idx % def.roofPalette.length]);
      if (c.wallMat) c.wallMat.color.setHex(def.wallPalette[idx % def.wallPalette.length]);
      if (c.snowCap) c.snowCap.visible = isWinterTheme;
    });

    if (this.indentInstanced) {
      const darkColor = new THREE.Color(def.roadHex).multiplyScalar(0.75);
      (this.indentInstanced.material as THREE.MeshStandardMaterial).color.copy(darkColor);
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
      this.snowmanCompanion.group.position.set(this.snowmanX, 0.02, this.snowmanZ);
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
        this.cozyPet.group.position.set(this.petX, 0.02, this.petZ);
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
      this.climateEvent === 'blizzard' ? 1.65 : this.climateEvent === 'sunshine' ? 0.35 : 1.0;
    const climateWindMult =
      this.climateEvent === 'blizzard' ? 1.55 : this.climateEvent === 'sunshine' ? 0.5 : 1.0;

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

    // Scale active falling snow draw range & crisp size conditionally by mode (subtle on title screen so 3D world is crystal-clear)
    const isTitleMode = this.mode === 'title';
    const activeSnow = isTitleMode
      ? Math.min(72, Math.round(48 * Math.min(1.5, totalIntensity)))
      : Math.min(260, Math.round(135 * Math.min(1.9, totalIntensity)));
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
      c.windowMat.emissiveIntensity = lit ? (lightsOn ? 2.0 : 1.45) : lightsOn ? 0.95 : 0.35;
      c.lanternMat.emissiveIntensity = lit ? (lightsOn ? 2.2 : 1.7) : lightsOn ? 0.75 : 0.25;
      if (c.porchLight) c.porchLight.intensity = lit ? (lightsOn ? 2.4 : 1.4) : lightsOn ? 0.6 : 0;
      if (c.snowCap) {
        c.snowCap.visible = this.progress.worldTheme === 'winter';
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

    if (immediate) {
      const bg = new THREE.Color(daySky);
      this.scene.background = bg.clone();
      const maxFog = isTitleMode ? 0.00055 : 0.00095;
      const targetFogDensity = Math.min(
        maxFog,
        prof.fogDensity *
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
        ? new THREE.Color(prof.bg).lerp(new THREE.Color(themeDef.skyBgOverride), 0.56).getHex()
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
      const maxFog = this.mode === 'title' ? 0.00055 : 0.00095;
      const targetDensity = Math.min(
        maxFog,
        prof.fogDensity * themeDef.fogScale * (0.65 + 0.35 * sliderMult) * heavyMult * climateFogMult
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
      _color.lerp(new THREE.Color(0xffb884), sunsetWarmth * 1.4);
    }
    this.keyLight.color.lerp(_color, 1 - Math.exp(-2 * dt));
    this.keyLight.intensity = THREE.MathUtils.damp(
      this.keyLight.intensity,
      this.climateEvent === 'sunshine' ? prof.keyInt * 1.25 : prof.keyInt,
      2,
      dt
    );
    _color.setHex(prof.hemiGround).lerp(new THREE.Color(themeDef.terrainHex), 0.35);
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

  public adjustZoom(delta: number) {
    this.camZoom = THREE.MathUtils.clamp(this.camZoom + delta, 0.72, 1.55);
    this.camera.zoom = this.camZoom;
    this.camera.updateProjectionMatrix();
  }

  public capturePostcardDataUrl(): string {
    try {
      this.renderScene();
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return '';
    }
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

  private showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 2.6;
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
    const baseFrustum = this.mode === 'title' ? 22.5 : this.frustumSize;
    const effFrustum = aspect < 1 ? baseFrustum / Math.max(0.56, aspect * 0.94) : baseFrustum;
    this.camera.left = (-effFrustum * aspect) / 2;
    this.camera.right = (effFrustum * aspect) / 2;
    this.camera.top = effFrustum / 2;
    this.camera.bottom = -effFrustum / 2;
    this.camera.updateProjectionMatrix();
    const pr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
    if (this.screenEffectsPass) {
      this.screenEffectsPass.uniforms.uResolution.value.set(
        Math.max(1, w * pr),
        Math.max(1, h * pr)
      );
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
  };

  private onWheel = (e: WheelEvent) => {
    const dir = e.deltaY > 0 ? -0.08 : 0.08;
    this.adjustZoom(dir);
  };

  private renderScene() {
    if (this.contextLost || this.disposed) return;
    if (this.composer && !this.isSoftwareGl) {
      try {
        this.composer.render();
        return;
      } catch {
        try {
          this.composer.dispose();
        } catch {
          // Ignore disposal errors
        }
        this.composer = null;
        this.bloomPass = null;
        this.screenEffectsPass = null;
      }
    }
    try {
      this.renderer.render(this.scene, this.camera);
    } catch {
      // Prevent uncaught WebGL error from breaking animation loop scheduling
    }
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(() => {
        if (!this.disposed) {
          this.frameId = requestAnimationFrame(this.tick);
        }
      }, 32);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    this.weatherCheckAccum += dt;
    if (this.weatherCheckAccum >= 10) {
      this.weatherCheckAccum = 0;
      this.refreshWeatherState(false);
    }
    this.blendWeatherAtmosphere(dt, elapsed);

    this.updateAmbientSnow(dt, elapsed);
    this.updateParticles(dt);
    this.updateTrailSparks(dt, elapsed);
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
    } else if (this.mode === 'photo') {
      let panRight = 0;
      let panFwd = 0;
      if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) panRight += 1;
      if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) panRight -= 1;
      if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) panFwd += 1;
      if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) panFwd -= 1;
      if (panRight !== 0 || panFwd !== 0) {
        const sinY = Math.sin(this.photoYaw);
        const cosY = Math.cos(this.photoYaw);
        const speed = 12 * dt;
        this.panPhotoCamera(
          (panRight * cosY - panFwd * sinY) * speed,
          (-panRight * sinY - panFwd * cosY) * speed
        );
      }
      const dist = 28;
      const horiz = Math.cos(this.photoPitch) * dist;
      const vert = Math.sin(this.photoPitch) * dist;
      this.camera.position.set(
        this.photoPanX + Math.sin(this.photoYaw) * horiz,
        vert,
        this.photoPanZ + Math.cos(this.photoYaw) * horiz
      );
      this.camera.lookAt(this.photoPanX, 0.6, this.photoPanZ);
    } else if (this.mode === 'replay') {
      this.updateReplayPlayback(dt, elapsed);
    }

    this.renderScene();
    this.scheduleNextFrame();
  };

  private updateReplayPlayback(dt: number, elapsed: number) {
    const rs = this.replayState;
    if (rs.frames.length < 2) return;
    if (rs.playing) {
      rs.cursorTime += dt * rs.speed;
      if (rs.cursorTime > rs.endSec) {
        rs.cursorTime = rs.startSec;
      }
    }
    const frames = rs.frames;
    let idx = 0;
    while (idx < frames.length - 2 && frames[idx + 1].t < rs.cursorTime) {
      idx++;
    }
    const f0 = frames[idx];
    const f1 = frames[Math.min(frames.length - 1, idx + 1)];
    const span = Math.max(0.001, f1.t - f0.t);
    const alpha = THREE.MathUtils.clamp((rs.cursorTime - f0.t) / span, 0, 1);
    const rx = f0.x + (f1.x - f0.x) * alpha;
    const rz = f0.z + (f1.z - f0.z) * alpha;
    let yDiff = f1.yaw - f0.yaw;
    while (yDiff > Math.PI) yDiff -= Math.PI * 2;
    while (yDiff < -Math.PI) yDiff += Math.PI * 2;
    const ryaw = f0.yaw + yDiff * alpha;

    const gy = groundHeightAt(rx, rz);
    this.ghostTruck.visible = true;
    this.ghostTruck.position.set(rx, gy + 0.04, rz);
    this.ghostTruck.rotation.y = ryaw;

    this.camTargetX = THREE.MathUtils.damp(this.camTargetX, rx, 6, dt);
    this.camTargetZ = THREE.MathUtils.damp(this.camTargetZ, rz, 6, dt);
    this.camera.position.set(this.camTargetX + 20, 19, this.camTargetZ + 20);
    this.camera.lookAt(this.camTargetX, 0.5, this.camTargetZ);

    if (rs.playing) {
      this.trailEmitAccum += dt;
      if (this.trailEmitAccum >= 0.04) {
        this.trailEmitAccum = 0;
        this.spawnTrailSpark(rx, gy + 0.3, rz, 0x38bdf8, 0.95 + Math.sin(elapsed * 6) * 0.2);
      }
    }
  }

  private updateAmbientSnow(dt: number, elapsed: number) {
    const pos = this.ambientSnowPositions;
    const isTitleMode = this.mode === 'title';
    const activeCount = isTitleMode
      ? Math.min(72, Math.round(48 * Math.min(1.5, this.weatherState.snowfallIntensity)))
      : Math.min(260, Math.round(135 * Math.min(1.9, this.weatherState.snowfallIntensity)));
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
    let anyActive = false;
    let truckSlowedByPatch = false;

    for (let pIdx = 0; pIdx < this.maxDensePatches; pIdx++) {
      const patch = this.densePatches[pIdx];
      if (!patch.active) {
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
        continue;
      }

      anyActive = true;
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
        _pos.set(lx, gy + 0.04, lz);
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
        _color.setHex(baseHex).lerp(new THREE.Color(0xcffafe), 0.28 + patch.deformAmount * 0.22);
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
    if (anyActive || truckSlowedByPatch) {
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
    const hdrGain = this.feverActive ? 1.85 : 1.38;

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

  private updateBloomState(dt: number, elapsed: number) {
    if (this.bloomPass) {
      const isFever = this.feverActive;
      const targetStrength = isFever ? 0.56 + Math.sin(elapsed * 8) * 0.08 : 0.26;
      const targetRadius = isFever ? 0.58 : 0.4;
      const targetThreshold = isFever ? 0.85 : 0.95;

      this.bloomPass.strength = THREE.MathUtils.damp(this.bloomPass.strength, targetStrength, 6, dt);
      this.bloomPass.radius = THREE.MathUtils.damp(this.bloomPass.radius, targetRadius, 6, dt);
      this.bloomPass.threshold = THREE.MathUtils.damp(
        this.bloomPass.threshold,
        targetThreshold,
        6,
        dt
      );
    }

    if (this.screenEffectsPass) {
      const blizzardFrost =
        this.progress.heavyBlizzardMode || this.climateEvent === 'blizzard'
          ? this.mode === 'playing'
            ? 1.0
            : 0.55
          : 0.0;
      this.frostAccum = THREE.MathUtils.damp(this.frostAccum, blizzardFrost, 2.2, dt);
      this.screenEffectsPass.uniforms.uTime.value = elapsed;
      this.screenEffectsPass.uniforms.uFrostAmount.value = this.frostAccum;
      this.screenEffectsPass.uniforms.uFilterMode.value =
        this.mode === 'photo'
          ? this.photoFilter === 'warm_sepia'
            ? 1.0
            : this.photoFilter === 'cold_arctic'
            ? 2.0
            : this.photoFilter === 'vintage_polaroid'
            ? 3.0
            : 0.0
          : 0.0;
    }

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
        mesh.position.y = 0.04 + Math.abs(Math.sin(elapsed * 2.5 + idx)) * 0.14;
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
    this.spawnPlowedGlow(cell.x, 0.052, cell.z);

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
    const climateMult = this.climateEvent === 'blizzard' ? 1.5 : 1;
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
      this.feverMeter = Math.min(1, this.feverMeter + 0.012);
      if (this.feverMeter >= 1) {
        this.activateFever();
      }
    }

    this.runSnowflakes += earnedFlakes;
    this.runScore += earnedScore;
    this.pendingFlakeBank += earnedFlakes;
    this.pendingClearedBank += 1;

    this.callbacks.onMissionEvent({ snowDelta: 1, combo: this.combo });

    if (cell.cottageId !== null) {
      const cot = this.neighborhood.cottages[cell.cottageId];
      if (cot && !cot.lit) {
        cot.clearedDrivewayCells++;
        if (cot.clearedDrivewayCells >= cot.totalDrivewayCells) {
          cot.lit = true;
          const litFlakes = Math.round(20 * feverMult * streakMult * adMult);
          this.runSnowflakes += litFlakes;
          this.pendingFlakeBank += litFlakes;
          this.runScore += 300 * this.combo;
          this.comboTimer = Math.max(this.comboTimer, comboWindow + 1.5);
          this.refreshWeatherState(false);
          cozyAudio.playCottageLit();
          hapticManager.trigger('cottageLit', this.progress.hapticsEnabled);
          this.showToast('cottageLitToast');
          this.callbacks.onMissionEvent({ cottageLit: true });
          this.callbacks.onTutorialUpdate({ litCottageOrBoosted: true });
          this.spawnBurst(cot.x, 1.4, cot.z, 18, 'gold', 4.0);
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
    this.buddy.group.position.set(this.buddyX, gy + 0.02, this.buddyZ);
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
    this.snowmanCompanion.group.position.set(this.snowmanX, sGy + 0.02 + hop, this.snowmanZ);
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
      this.cozyPet.group.position.set(this.petX, pGy + 0.02 + trot, this.petZ);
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

    if (this.activeGhost && this.activeGhost.frames.length >= 2) {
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
        groundHeightAt(gx, gz) + 0.04 + Math.sin(elapsed * 5) * 0.035,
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
    const wishMag = Math.hypot(wishX, wishZ);
    if (wishMag > 0.08) {
      wishX /= Math.max(1, wishMag);
      wishZ /= Math.max(1, wishMag);
      this.callbacks.onTutorialUpdate({ moved: true });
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

    // 3. Boost Surge (disabled during no_boost Daily Challenge)
    if (this.boostQueued) {
      this.boostQueued = false;
      if (this.activeChallenge?.id === 'no_boost') {
        this.showToast('🛑 Boost locked during Purist Challenge!');
      } else if (this.boostCharge >= 0.99 && this.boostActiveTimer <= 0) {
        this.boostCharge = 0;
        this.boostActiveTimer = 2.4;
        this.shakeIntensity = 0.25;
        cozyAudio.playBoost();
        hapticManager.trigger('boostActivate', this.progress.hapticsEnabled);
        this.callbacks.onTutorialUpdate({ litCottageOrBoosted: true });
        this.spawnBurst(this.truckX, 0.5, this.truckZ, 18, 'snow', 4.5);
      }
    }
    if (this.boostActiveTimer > 0) {
      this.boostActiveTimer = Math.max(0, this.boostActiveTimer - dt);
    } else {
      this.boostCharge = Math.min(1, this.boostCharge + dt * 0.15);
    }
    if (this.iceSlideTimer > 0) {
      this.iceSlideTimer = Math.max(0, this.iceSlideTimer - dt);
    }

    // 2b. Dynamic Climate Event Cycle (Blizzard Surge / Alpine Sunshine) + 7s Pre-Blizzard Warning
    if (this.climateEvent !== 'none') {
      this.climateTimer = Math.max(0, this.climateTimer - dt);
      if (this.climateTimer <= 0) {
        this.climateEvent = 'none';
        this.pendingClimateEvent = Math.random() < 0.58 ? 'blizzard' : 'sunshine';
        this.climateCooldown = 28 + Math.random() * 14;
        this.blizzardWarningBeeped = false;
        this.refreshWeatherState(false);
      }
    } else {
      this.climateCooldown = Math.max(0, this.climateCooldown - dt);
      if (this.climateCooldown <= 7 && this.climateCooldown > 0 && this.pendingClimateEvent === 'blizzard' && !this.blizzardWarningBeeped) {
        this.blizzardWarningBeeped = true;
        cozyAudio.playPreBlizzardAlertSound();
      }
      if (this.climateCooldown <= 0) {
        this.climateEvent = this.pendingClimateEvent;
        this.climateTimer = 14;
        this.refreshWeatherState(false);
        this.showToast(this.climateEvent === 'blizzard' ? 'climateBlizzard' : 'climateSunshine');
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
      this.boostActiveTimer <= 0 &&
      !this.feverActive;
    this.deepDriftSlowing = inDeepDrift || this.inDensePatch;
    const densePatchDragMult = this.inDensePatch
      ? this.feverActive
        ? 0.82
        : this.boostActiveTimer > 0
        ? 0.78
        : 0.52
      : 1.0;
    const depthDragMult = (inDeepDrift ? 0.76 : 1.0) * densePatchDragMult;

    const baseMaxSpeed = 6.4 + (this.progress.speedLevel - 1) * 0.58;
    const speedMult =
      depthDragMult *
      (this.boostActiveTimer > 0 ? 1.45 : 1.0) *
      (this.feverActive ? 1.32 : 1.0) *
      (this.iceSlideTimer > 0 ? 1.25 : 1.0) *
      (this.climateEvent === 'sunshine' ? 1.25 : 1.0);
    const maxSpeed = baseMaxSpeed * speedMult;
    const targetSpeed = wishMag > 0.08 ? maxSpeed * Math.min(1, wishMag) : 0;
    this.truckSpeed = THREE.MathUtils.damp(this.truckSpeed, targetSpeed, 7.5, dt);

    if (wishMag > 0.08) {
      const targetYaw = Math.atan2(wishX, wishZ);
      let diff = targetYaw - this.truckYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.truckYaw += diff * (1 - Math.exp(-10 * dt));
      this.steerAngle = THREE.MathUtils.damp(
        this.steerAngle,
        THREE.MathUtils.clamp(diff, -0.45, 0.45),
        12,
        dt
      );
    } else {
      this.steerAngle = THREE.MathUtils.damp(this.steerAngle, 0, 10, dt);
    }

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
    if (!blocked) {
      this.truckX = nextX;
      this.truckZ = nextZ;
    } else {
      if (this.truckSpeed > 2.2) {
        hapticManager.trigger('snowBankImpact', this.progress.hapticsEnabled);
      }
      this.truckSpeed *= 0.35;
    }

    const groundY = groundHeightAt(this.truckX, this.truckZ);
    this.truck.group.position.set(this.truckX, groundY + 0.02, this.truckZ);
    this.truck.group.rotation.y = this.truckYaw;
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

    // 4b-2. Localized Pro Weather Particles (swirling wind gusts near truck & snowdrifts)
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
    const bladeRadius =
      (1.24 + (this.progress.bladeLevel - 1) * 0.16) *
      (this.boostActiveTimer > 0 ? 1.35 : 1.0) *
      (this.feverActive ? 1.28 : 1.0);
    const snowmanBonus = SNOWMAN_CATALOG[this.progress.equippedSnowman].magnetBonus;
    const petBonus =
      this.progress.equippedPet !== 'none'
        ? COZY_PET_CATALOG[this.progress.equippedPet].radiusBonus
        : 0;
    const magnetBonus = (this.progress.magnetLevel - 1) * 0.22 + snowmanBonus + petBonus;
    const clearRadius = bladeRadius + magnetBonus;

    const bladeX = this.truckX + Math.sin(this.truckYaw) * 1.35;
    const bladeZ = this.truckZ + Math.cos(this.truckYaw) * 1.35;

    const prevCleared = this.clearedCellsCount;
    let hitDeepDrift = false;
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
          this.clearSnowCell(cell, false);
        }
      }
    }

    const clearedThisFrame = this.clearedCellsCount - prevCleared;
    if (clearedThisFrame > 0) {
      cozyAudio.playSnowClearChime(this.combo);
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
          _pos.set(c.x, 0.04, c.z);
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
      this.pendingClimateEvent === 'blizzard' &&
      this.climateCooldown > 0 &&
      this.climateCooldown <= 7
        ? { kind: 'blizzard' as const, etaSec: Math.ceil(this.climateCooldown) }
        : windSpeedKmh >= 42 || (this.climateEvent === 'blizzard' && this.climateTimer > 0)
        ? {
            kind: this.climateEvent === 'blizzard' ? ('blizzard' as const) : ('wind' as const),
            etaSec: Math.max(1, Math.ceil(this.climateTimer || 5)),
          }
        : null;

    const phaseBaseTime: Record<WeatherPhase, number> = {
      morning: 0.28,
      flurry: 0.48,
      sunset: 0.73,
      aurora: 0.9,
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
      isBoosting: this.boostActiveTimer > 0,
      feverMeter: this.feverMeter,
      feverActive: this.feverActive,
      feverTimeLeft: this.feverTimer,
      cottagesLit: this.neighborhood.cottages.filter((c) => c.lit).length,
      totalCottages: this.neighborhood.cottages.length,
      snowmenGreeted: this.neighborhood.snowmen.filter((s) => s.greeted).length,
      giftsOpenedInRun: this.giftsOpenedInRun,
      elapsedSec: Math.floor(this.elapsedSec),
      hasGhost: Boolean(this.activeGhost && this.activeGhost.frames.length >= 2),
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
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.shadowTex.dispose();
    this.snowTex.dispose();
    this.snowSpriteTex.dispose();
    this.roadTex.dispose();
    this.densePatchInstanced.geometry.dispose();
    (this.densePatchInstanced.material as THREE.Material).dispose();
    this.denseDeformParticlesInstanced.geometry.dispose();
    (this.denseDeformParticlesInstanced.material as THREE.Material).dispose();
    this.plowedGlowInstanced.geometry.dispose();
    (this.plowedGlowInstanced.material as THREE.Material).dispose();
    this.bloomPass?.dispose();
    this.screenEffectsPass?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
