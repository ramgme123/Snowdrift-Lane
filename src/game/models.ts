import * as THREE from 'three';
import {
  ACCESSORY_PALETTE,
  AccessoryColor,
  COSMETIC_VARIANTS,
  CosmeticVariant,
  PetKind,
  SnowmanStyle,
  TEMP_COSMETICS,
  TempCosmeticId,
  TRUCK_PALETTE,
  TruckColor,
} from '../types/game';

export interface TruckRefs {
  group: THREE.Group;
  bodyMat: THREE.MeshPhysicalMaterial;
  accentMat: THREE.MeshStandardMaterial;
  bladeGroup: THREE.Group;
  wheelMeshes: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  beaconMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  tailLightMat: THREE.MeshStandardMaterial;
  headlightSpots: THREE.SpotLight[];
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  haloMesh: THREE.Mesh;
  outlineMeshes: THREE.Mesh[];
  outlineMat: THREE.MeshBasicMaterial;
}

export interface CottageRefs {
  group: THREE.Group;
  roofMat: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshStandardMaterial;
  windowMat: THREE.MeshStandardMaterial;
  lanternMat: THREE.MeshStandardMaterial;
  snowCap: THREE.Mesh;
  porchLight: THREE.PointLight | null;
  chimneyPos: THREE.Vector3;
}

export interface SnowmanRefs {
  group: THREE.Group;
  armLeft: THREE.Object3D;
  armRight: THREE.Object3D;
  headGroup: THREE.Object3D;
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(30, 41, 68, 0.55)');
  grad.addColorStop(0.55, 'rgba(30, 41, 68, 0.22)');
  grad.addColorStop(1, 'rgba(30, 41, 68, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnowGroundTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 0.6 + Math.random() * 1.8;
    ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.04)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSnowflakeSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.82)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7F8AA4';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle pastel cobble/asphalt speckle
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 2 + Math.random() * 5;
    const h = 2 + Math.random() * 4;
    ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(42,50,74,0.12)';
    ctx.fillRect(x, y, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSnowplowTruck(
  colorKey: TruckColor,
  shadowTex: THREE.Texture,
  isSoftwareGl: boolean
): TruckRefs {
  const palette = TRUCK_PALETTE[colorKey];
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: palette.hex,
    roughness: 0.34,
    metalness: 0.14,
    clearcoat: 0.1,
    clearcoatRoughness: 0.18,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: palette.accentHex,
    roughness: 0.52,
    metalness: 0.05,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x4b556b,
    roughness: 0.32,
    metalness: 0.78,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x2d3342,
    roughness: 0.88,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9f0ff,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.65 : 0.78,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff5cc,
    emissive: 0xffdf85,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    emissive: 0xef4444,
    emissiveIntensity: 0.85,
    roughness: 0.22,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff9f2e,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  });

  // Contact shadow grounding plane
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 3.2),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.42,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  // 1. Primary Chassis (ExtrudeGeometry with bevels)
  const chassisShape = new THREE.Shape();
  chassisShape.moveTo(-0.68, -1.05);
  chassisShape.lineTo(0.68, -1.05);
  chassisShape.lineTo(0.72, 0.95);
  chassisShape.lineTo(-0.72, 0.95);
  chassisShape.closePath();

  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: 0.38,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  chassisGeo.rotateX(Math.PI / 2);
  const chassis = new THREE.Mesh(chassisGeo, bodyMat);
  chassis.position.set(0, 0.7, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // 2. Cozy Rounded Cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.72, 1.05), accentMat);
  cab.position.set(0, 1.06, -0.02);
  cab.castShadow = true;
  cab.receiveShadow = true;
  group.add(cab);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 0.96), bodyMat);
  roof.position.set(0, 1.46, -0.02);
  roof.castShadow = true;
  group.add(roof);

  // 3. Windshield, Side Windows & Cute Anime Driver Mascot
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.42, 0.08), glassMat);
  windshield.position.set(0, 1.12, 0.5);
  group.add(windshield);

  const driverHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xffe4cf, roughness: 0.6 })
  );
  driverHead.position.set(0, 1.07, 0.24);
  const driverBeanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.55 })
  );
  driverBeanie.position.set(0, 1.1, 0.24);
  const animeEyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const animeSparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const dEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), animeEyeMat);
  dEyeL.position.set(-0.065, 1.07, 0.4);
  const dEyeR = dEyeL.clone();
  dEyeR.position.x = 0.065;
  const dSparkL = new THREE.Mesh(new THREE.SphereGeometry(0.014, 5, 5), animeSparkMat);
  dSparkL.position.set(-0.072, 1.085, 0.425);
  const dSparkR = dSparkL.clone();
  dSparkR.position.x = 0.058;
  group.add(driverHead, driverBeanie, dEyeL, dEyeR, dSparkL, dSparkR);

  const sideWinL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.72), glassMat);
  sideWinL.position.set(-0.6, 1.12, -0.02);
  group.add(sideWinL);
  const sideWinR = sideWinL.clone();
  sideWinR.position.x = 0.6;
  group.add(sideWinR);

  // 4. Rear Salt Spreader Hopper
  const hopper = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.48, 0.65), metalMat);
  hopper.position.set(0, 0.94, -0.78);
  hopper.castShadow = true;
  group.add(hopper);

  const saltPile = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.25, 6), accentMat);
  saltPile.position.set(0, 1.28, -0.78);
  group.add(saltPile);

  // 5. Roof Amber Beacon & Chimney Exhaust
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 12), beaconMat);
  beacon.position.set(0, 1.61, 0.1);
  group.add(beacon);

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.55, 8), metalMat);
  exhaust.position.set(0.55, 1.25, -0.45);
  group.add(exhaust);

  // 6. Headlights (+ optional spotlights for night mode)
  const headL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), headlightMat);
  headL.rotation.x = Math.PI / 2;
  headL.position.set(-0.46, 0.62, 1.0);
  group.add(headL);

  const headR = headL.clone();
  headR.position.x = 0.46;
  group.add(headR);

  // Rear Glowing Tail Lights
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.08), tailLightMat);
  tailL.position.set(-0.46, 0.72, -1.11);
  const tailR = tailL.clone();
  tailR.position.x = 0.46;
  group.add(tailL, tailR);

  const headlightSpots: THREE.SpotLight[] = [];

  // 7. Four Chunky Winter Wheels with Front Steer Pivots
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.26, 12);
  hubGeo.rotateZ(Math.PI / 2);

  const wheelMeshes: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];

  const wheelPositions: Array<[number, number, boolean]> = [
    [-0.76, 0.58, true],
    [0.76, 0.58, true],
    [-0.76, -0.68, false],
    [0.76, -0.68, false],
  ];

  wheelPositions.forEach(([wx, wz, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.32, wz);
    const wheelGroup = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, accentMat);
    wheelGroup.add(tire, hub);
    pivot.add(wheelGroup);
    group.add(pivot);
    wheelMeshes.push(wheelGroup);
    if (isFront) frontSteerPivots.push(pivot);
  });

  // 8. Curved V-Blade Assembly (pivoted at front hitch)
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0, 0.36, 1.24);

  const bladeArm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.45), metalMat);
  bladeArm.position.set(0, 0.02, -0.15);
  bladeGroup.add(bladeArm);

  // Angled left & right V-wings
  const wingGeo = new THREE.BoxGeometry(1.12, 0.56, 0.12);
  const wingL = new THREE.Mesh(wingGeo, bodyMat);
  wingL.position.set(-0.48, 0.05, 0.12);
  wingL.rotation.y = 0.24;
  wingL.castShadow = true;

  const wingR = new THREE.Mesh(wingGeo, bodyMat);
  wingR.position.set(0.48, 0.05, 0.12);
  wingR.rotation.y = -0.24;
  wingR.castShadow = true;

  // Rubber wear strip along blade bottom
  const stripGeo = new THREE.BoxGeometry(1.14, 0.1, 0.14);
  const stripL = new THREE.Mesh(stripGeo, metalMat);
  stripL.position.set(-0.48, -0.22, 0.13);
  stripL.rotation.y = 0.24;

  const stripR = new THREE.Mesh(stripGeo, metalMat);
  stripR.position.set(0.48, -0.22, 0.13);
  stripR.rotation.y = -0.24;

  // Glowing side marker tips
  const tipGeo = new THREE.SphereGeometry(0.08, 8, 8);
  const tipL = new THREE.Mesh(tipGeo, beaconMat);
  tipL.position.set(-1.02, 0.34, 0.0);
  const tipR = new THREE.Mesh(tipGeo, beaconMat);
  tipR.position.set(1.02, 0.34, 0.0);

  bladeGroup.add(wingL, wingR, stripL, stripR, tipL, tipR);
  group.add(bladeGroup);

  // 9. Daily Challenge Temporary Cosmetic 3D Aura & Halo Crown
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.38, 1.68, 28), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  auraRing.visible = false;
  group.add(auraRing);

  const haloMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.54, 0.06, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  haloMesh.rotation.x = Math.PI / 2;
  haloMesh.position.set(0, 1.98, -0.02);
  haloMesh.visible = false;
  group.add(haloMesh);

  // 10. High-Contrast Inverted-Hull Outline for Dense Snow Patch Contrast
  const outlineMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const outlineChassis = new THREE.Mesh(chassisGeo, outlineMat);
  outlineChassis.position.copy(chassis.position);
  outlineChassis.scale.set(1.07, 1.1, 1.06);

  const outlineCab = new THREE.Mesh(cab.geometry, outlineMat);
  outlineCab.position.copy(cab.position);
  outlineCab.scale.set(1.08, 1.1, 1.08);

  const outlineRoof = new THREE.Mesh(roof.geometry, outlineMat);
  outlineRoof.position.copy(roof.position);
  outlineRoof.scale.set(1.08, 1.18, 1.08);

  const outlineWingL = new THREE.Mesh(wingGeo, outlineMat);
  outlineWingL.position.copy(wingL.position);
  outlineWingL.rotation.copy(wingL.rotation);
  outlineWingL.scale.set(1.06, 1.12, 1.24);

  const outlineWingR = new THREE.Mesh(wingGeo, outlineMat);
  outlineWingR.position.copy(wingR.position);
  outlineWingR.rotation.copy(wingR.rotation);
  outlineWingR.scale.set(1.06, 1.12, 1.24);

  const outlineMeshes = [
    outlineChassis,
    outlineCab,
    outlineRoof,
    outlineWingL,
    outlineWingR,
  ];
  outlineMeshes.forEach((m) => {
    m.visible = false;
    m.renderOrder = 2;
  });
  group.add(outlineChassis, outlineCab, outlineRoof);
  bladeGroup.add(outlineWingL, outlineWingR);

  return {
    group,
    bodyMat,
    accentMat,
    bladeGroup,
    wheelMeshes,
    frontSteerPivots,
    beaconMat,
    headlightMat,
    tailLightMat,
    headlightSpots,
    auraRing,
    auraMat,
    haloMesh,
    outlineMeshes,
    outlineMat,
  };
}

export function applyTruckAppearance(
  refs: TruckRefs,
  colorKey: TruckColor,
  variantKey: CosmeticVariant
) {
  const pal = TRUCK_PALETTE[colorKey];
  const variant = COSMETIC_VARIANTS[variantKey] || COSMETIC_VARIANTS.none;
  refs.bodyMat.color.setHex(pal.hex);
  if (variant.tintHex !== undefined) {
    refs.bodyMat.color.lerp(new THREE.Color(variant.tintHex), 0.45);
  }
  refs.bodyMat.metalness = variant.metalness;
  refs.bodyMat.roughness = variant.roughness;
  refs.bodyMat.clearcoat = variant.clearcoat;
  refs.bodyMat.emissive.setHex(variant.emissiveHex ?? 0x000000);
  refs.bodyMat.emissiveIntensity = variant.emissiveHex ? 0.14 : 0;
  refs.bodyMat.needsUpdate = true;
  refs.accentMat.color.setHex(pal.accentHex);
}

export function applyTempCosmeticOnTruck(refs: TruckRefs, cosmetic: TempCosmeticId | '') {
  if (!cosmetic || !(cosmetic in TEMP_COSMETICS)) {
    refs.auraRing.visible = false;
    refs.haloMesh.visible = false;
    return;
  }
  const def = TEMP_COSMETICS[cosmetic];
  refs.auraMat.color.setHex(def.glowHex);
  (refs.haloMesh.material as THREE.MeshBasicMaterial).color.setHex(def.glowHex);
  refs.auraRing.visible = true;
  refs.haloMesh.visible = cosmetic === 'halo_aura' || cosmetic === 'sakura_crown';
}

export function createCottageModel(
  roofColor: number,
  wallColor: number,
  shadowTex: THREE.Texture,
  isSoftwareGl: boolean
): CottageRefs {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b8, roughness: 0.9 });
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.58 });
  const snowRoofMat = new THREE.MeshStandardMaterial({ color: 0xf6faff, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8f6249, roughness: 0.78 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffb347,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: 0xffbe55,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 4.8),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.38,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  // 1. Stone Foundation
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.36, 2.8), stoneMat);
  base.position.y = 0.18;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // 2. Cabin Walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(2.95, 1.7, 2.55), wallMat);
  walls.position.y = 1.2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // 3. Gabled Roof (ExtrudeGeometry)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.82, 0);
  roofShape.lineTo(0, 1.38);
  roofShape.lineTo(1.82, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 2.95,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -1.475);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 1.98;
  roof.castShadow = true;
  group.add(roof);

  // Snow blanket cap on roof
  const snowCap = new THREE.Mesh(roofGeo, snowRoofMat);
  snowCap.scale.set(1.03, 1.03, 1.01);
  snowCap.position.y = 2.09;
  group.add(snowCap);

  // 4. Brick Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.25, 0.46), stoneMat);
  chimney.position.set(0.85, 2.8, -0.5);
  chimney.castShadow = true;
  group.add(chimney);

  // 5. Door, Porch & Glowing Windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.0, 0.12), woodMat);
  door.position.set(0, 0.86, 1.29);
  group.add(door);

  const winL = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.1), windowMat);
  winL.position.set(-0.82, 1.15, 1.29);
  const winR = winL.clone();
  winR.position.x = 0.82;
  const winSide = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.54, 0.65), windowMat);
  winSide.position.set(-1.49, 1.15, 0);
  group.add(winL, winR, winSide);

  // Porch Lantern
  const lanternPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.08), woodMat);
  lanternPost.position.set(0.45, 1.48, 1.44);
  const lanternBulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), lanternMat);
  lanternBulb.position.set(0.45, 1.26, 1.44);
  group.add(lanternPost, lanternBulb);

  const porchLight: THREE.PointLight | null = null;
  void isSoftwareGl;

  return {
    group,
    roofMat,
    wallMat,
    windowMat,
    lanternMat,
    snowCap,
    porchLight,
    chimneyPos: new THREE.Vector3(0.85, 3.55, -0.5),
  };
}

export function createSnowmanModel(scarfColor: number, shadowTex: THREE.Texture): SnowmanRefs {
  const group = new THREE.Group();
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf7fbff, roughness: 0.78 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: scarfColor, roughness: 0.85 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf5924c, roughness: 0.6 });
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x2c3347, roughness: 0.5 });
  const stickMat = new THREE.MeshStandardMaterial({ color: 0x7c5840, roughness: 0.9 });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.36,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const bot = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), snowMat);
  bot.position.y = 0.42;
  bot.castShadow = true;

  const mid = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), snowMat);
  mid.position.y = 1.02;
  mid.castShadow = true;

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.52;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), snowMat);
  head.castShadow = true;
  headGroup.add(head);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 8), carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.01, 0.29);
  headGroup.add(nose);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), coalMat);
  eyeL.position.set(-0.08, 0.07, 0.22);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  headGroup.add(eyeL, eyeR);

  // Cozy beanie
  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 16), scarfMat);
  hatBrim.rotation.x = Math.PI / 2;
  hatBrim.position.y = 0.16;
  const hatTop = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), scarfMat);
  hatTop.position.y = 0.16;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), snowMat);
  pom.position.y = 0.39;
  headGroup.add(hatBrim, hatTop, pom);

  // Scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 16), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.28;

  // Stick Arms
  const armLeft = new THREE.Group();
  armLeft.position.set(-0.32, 1.08, 0);
  const stickL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.55, 6), stickMat);
  stickL.rotation.z = Math.PI / 3;
  stickL.position.set(-0.22, 0.1, 0);
  armLeft.add(stickL);

  const armRight = new THREE.Group();
  armRight.position.set(0.32, 1.08, 0);
  const stickR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.55, 6), stickMat);
  stickR.rotation.z = -Math.PI / 3;
  stickR.position.set(0.22, 0.1, 0);
  armRight.add(stickR);

  group.add(bot, mid, headGroup, scarf, armLeft, armRight);

  return { group, armLeft, armRight, headGroup };
}

export function createCocoaStandModel(shadowTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb68666, roughness: 0.78 });
  const awningA = new THREE.MeshStandardMaterial({ color: 0xf48b82, roughness: 0.6 });
  const awningB = new THREE.MeshStandardMaterial({ color: 0xfff8ef, roughness: 0.6 });
  const mugMat = new THREE.MeshStandardMaterial({ color: 0x7fd1b9, roughness: 0.35 });
  const cocoaMat = new THREE.MeshStandardMaterial({ color: 0x5d3a2c, roughness: 0.25 });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.2),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.38,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 1.05), woodMat);
  counter.position.y = 0.45;
  counter.castShadow = true;
  group.add(counter);

  const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8), woodMat);
  poleL.position.set(-0.82, 1.45, 0.44);
  const poleR = poleL.clone();
  poleR.position.x = 0.82;
  const poleBL = poleL.clone();
  poleBL.position.z = -0.44;
  const poleBR = poleR.clone();
  poleBR.position.z = -0.44;
  group.add(poleL, poleR, poleBL, poleBR);

  // Striped Awning
  for (let i = 0; i < 5; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.39, 0.12, 1.25),
      i % 2 === 0 ? awningA : awningB
    );
    stripe.position.set(-0.78 + i * 0.39, 2.05, 0);
    stripe.rotation.x = 0.16;
    stripe.castShadow = true;
    group.add(stripe);
  }

  // Giant Steaming Cocoa Mug on top
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.44, 14), mugMat);
  mug.position.set(0, 2.34, 0);
  const cocoa = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 14), cocoaMat);
  cocoa.position.set(0, 2.54, 0);
  const marsh1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.11), awningB);
  marsh1.position.set(-0.07, 2.58, 0.05);
  const marsh2 = marsh1.clone();
  marsh2.position.set(0.07, 2.58, -0.05);
  group.add(mug, cocoa, marsh1, marsh2);

  return group;
}

export function createStreetLampModel(shadowTex: THREE.Texture): {
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x424b63,
    roughness: 0.42,
    metalness: 0.65,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffc66d,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.3,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.3, 8), ironMat);
  plinth.position.y = 0.15;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 8), ironMat);
  post.position.y = 1.45;
  post.castShadow = true;

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 6), ironMat);
  cap.position.y = 2.86;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bulbMat);
  bulb.position.y = 2.68;

  group.add(plinth, post, cap, bulb);
  return { group, bulbMat };
}

export interface BuddyRefs {
  group: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  wheels: THREE.Object3D[];
}

export function createMiniBuddyModel(shadowTex: THREE.Texture): BuddyRefs {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x7fd1b9,
    roughness: 0.35,
    metalness: 0.12,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfff7ec,
    roughness: 0.55,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.15,
    metalness: 0.35,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.4,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfacc15,
    emissiveIntensity: 1.1,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.5),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.38,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.42, 0.88), bodyMat);
  hull.position.y = 0.36;
  hull.castShadow = true;
  group.add(hull);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.62), creamMat);
  cap.position.set(0, 0.68, -0.05);
  cap.castShadow = true;
  group.add(cap);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.08), visorMat);
  visor.position.set(0, 0.42, 0.45);
  group.add(visor);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
  eyeL.position.set(-0.14, 0.43, 0.49);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.14;
  group.add(eyeL, eyeR);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.28, 6), visorMat);
  antenna.position.set(0, 0.9, -0.05);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), beaconMat);
  beacon.position.set(0, 1.06, -0.05);
  group.add(antenna, beacon);

  // Cute curved mini blade
  const miniBlade = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.28, 0.1), creamMat);
  miniBlade.position.set(0, 0.22, 0.56);
  miniBlade.castShadow = true;
  group.add(miniBlade);

  const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels: THREE.Object3D[] = [];
  [
    [-0.42, 0.26],
    [0.42, 0.26],
    [-0.42, -0.28],
    [0.42, -0.28],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, visorMat);
    w.position.set(wx, 0.18, wz);
    w.castShadow = true;
    group.add(w);
    wheels.push(w);
  });

  return { group, beaconMat, wheels };
}

export function createGiftCrateModel(
  boxColor: number,
  ribbonColor: number,
  shadowTex: THREE.Texture
): THREE.Group {
  const group = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({
    color: boxColor,
    roughness: 0.42,
    metalness: 0.08,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    color: ribbonColor,
    emissive: ribbonColor,
    emissiveIntensity: 0.18,
    roughness: 0.3,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.34,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.76), boxMat);
  box.position.y = 0.48;
  box.castShadow = true;
  group.add(box);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.84), boxMat);
  lid.position.y = 0.84;
  lid.castShadow = true;
  group.add(lid);

  const ribA = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.78, 0.14), ribMat);
  ribA.position.y = 0.54;
  const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.86), ribMat);
  ribB.position.y = 0.54;
  group.add(ribA, ribB);

  const bowL = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 14), ribMat);
  bowL.position.set(-0.12, 0.98, 0);
  bowL.rotation.y = Math.PI / 4;
  const bowR = bowL.clone();
  bowR.position.x = 0.12;
  bowR.rotation.y = -Math.PI / 4;
  group.add(bowL, bowR);

  return group;
}

export function createIcePatchModel(radius: number): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radius, radius * 1.04, 0.045, 18);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xa5e6ff,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.18,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.05;
  mesh.receiveShadow = true;
  return mesh;
}

export function createHearthModel(
  shadowTex: THREE.Texture,
  isSoftwareGl: boolean
): { group: THREE.Group; flameMesh: THREE.Mesh; light: THREE.PointLight | null } {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7c8599, roughness: 0.88 });
  const logMat = new THREE.MeshStandardMaterial({ color: 0x6d4c3d, roughness: 0.9 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff7b29,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.9),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.36,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
    rock.position.set(Math.cos(a) * 0.62, 0.16, Math.sin(a) * 0.62);
    rock.castShadow = true;
    group.add(rock);
  }

  const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.8, 7), logMat);
  log1.rotation.z = Math.PI / 2;
  log1.rotation.y = 0.4;
  log1.position.y = 0.16;
  const log2 = log1.clone();
  log2.rotation.y = -0.7;
  group.add(log1, log2);

  const flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.82, 8), flameMat);
  flameMesh.position.y = 0.56;
  group.add(flameMesh);

  const light: THREE.PointLight | null = null;
  void isSoftwareGl;

  return { group, flameMesh, light };
}

export interface CompanionRefs {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
}

export function createSnowmanCompanionModel(
  style: SnowmanStyle,
  scarfColorKey: AccessoryColor,
  shadowTex: THREE.Texture
): CompanionRefs {
  const group = new THREE.Group();
  const scarfHex = ACCESSORY_PALETTE[scarfColorKey]?.hex ?? 0xf48b82;

  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.78 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: scarfHex, roughness: 0.75 });
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf5924c, roughness: 0.6 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.85,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.34,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const bot = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), snowMat);
  bot.position.y = 0.28;
  bot.castShadow = true;

  const mid = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), snowMat);
  mid.position.y = 0.68;
  mid.castShadow = true;
  bodyGroup.add(bot, mid);

  // Scarf + trailing tail
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.048, 8, 14), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.86;
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.04), scarfMat);
  scarfTail.position.set(0.14, 0.76, 0.14);
  scarfTail.rotation.z = -0.35;
  bodyGroup.add(scarf, scarfTail);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.04;
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), snowMat);
  head.castShadow = true;
  headGroup.add(head);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 8), carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.01, 0.21);
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), coalMat);
  eyeL.position.set(-0.06, 0.05, 0.17);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.06;
  headGroup.add(nose, eyeL, eyeR);

  // Style-specific hats & accessories
  if (style === 'classic') {
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.038, 8, 14), scarfMat);
    brim.rotation.x = Math.PI / 2;
    brim.position.y = 0.12;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      scarfMat
    );
    dome.position.y = 0.12;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), snowMat);
    pom.position.y = 0.3;
    headGroup.add(brim, dome, pom);
  } else if (style === 'cocoa_chef') {
    const chefBand = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.11, 12), snowMat);
    chefBand.position.y = 0.17;
    const chefPuff = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), snowMat);
    chefPuff.position.y = 0.3;
    const mugMat = new THREE.MeshStandardMaterial({ color: 0x7fd1b9, roughness: 0.35 });
    const miniMug = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.11, 10), mugMat);
    miniMug.position.set(0.24, 0.66, 0.12);
    bodyGroup.add(miniMug);
    headGroup.add(chefBand, chefPuff);
  } else if (style === 'aurora_wizard') {
    const wizMat = new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      roughness: 0.45,
      emissive: 0x4338ca,
      emissiveIntensity: 0.25,
    });
    const wizBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 14), wizMat);
    wizBrim.position.y = 0.14;
    const wizCone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.38, 12), wizMat);
    wizCone.position.y = 0.33;
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.2,
    });
    const starOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), starMat);
    starOrb.position.set(0, 0.54, 0);
    headGroup.add(wizBrim, wizCone, starOrb);
  } else {
    // royal_frost
    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.12, 8), goldMat);
    crownBase.position.y = 0.19;
    const jewelMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.85,
      roughness: 0.15,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), jewelMat);
    gem.position.set(0, 0.2, 0.16);
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.06), scarfMat);
    cape.position.set(0, 0.58, -0.22);
    cape.rotation.x = 0.22;
    bodyGroup.add(cape);
    headGroup.add(crownBase, gem);
  }

  return { group, bodyGroup, headGroup };
}

export interface CozyPetRefs {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wingOrEarL: THREE.Object3D;
  wingOrEarR: THREE.Object3D;
  tailGroup: THREE.Object3D;
}

export function createCozyPetModel(
  kind: Exclude<PetKind, 'none'>,
  accessoryColor: AccessoryColor,
  shadowTex: THREE.Texture
): CozyPetRefs {
  const group = new THREE.Group();
  const collarHex = ACCESSORY_PALETTE[accessoryColor]?.hex ?? 0x6ec3b2;
  const collarMat = new THREE.MeshStandardMaterial({ color: collarHex, roughness: 0.5 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.34,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const tailGroup = new THREE.Group();
  let wingOrEarL: THREE.Object3D = new THREE.Group();
  let wingOrEarR: THREE.Object3D = new THREE.Group();

  if (kind === 'penguin') {
    const navyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), navyMat);
    body.scale.set(0.95, 1.25, 0.9);
    body.position.y = 0.34;
    body.castShadow = true;

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), whiteMat);
    belly.scale.set(0.85, 1.1, 0.65);
    belly.position.set(0, 0.32, 0.11);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), navyMat);
    head.position.set(0, 0.65, 0.02);
    head.castShadow = true;

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.63, 0.21);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), darkMat);
    eyeL.position.set(-0.07, 0.68, 0.17);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.07;

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 12), collarMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.52, 0.02);

    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.14), beakMat);
    footL.position.set(-0.09, 0.05, 0.06);
    const footR = footL.clone();
    footR.position.x = 0.09;

    wingOrEarL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.12), navyMat);
    wingOrEarL.position.set(-0.24, 0.36, 0);
    wingOrEarR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.12), navyMat);
    wingOrEarR.position.set(0.24, 0.36, 0);

    bodyGroup.add(body, belly, head, beak, eyeL, eyeR, scarf, footL, footR, wingOrEarL, wingOrEarR);
  } else {
    const coatHex =
      kind === 'husky' ? 0x64748b : kind === 'fox' ? 0xf5926b : 0xf1f5f9;
    const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.72 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.48), coatMat);
    torso.position.set(0, 0.26, 0);
    torso.castShadow = true;

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.24), whiteMat);
    chest.position.set(0, 0.24, 0.16);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.24), coatMat);
    head.position.set(0, 0.44, 0.22);
    head.castShadow = true;

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.12), whiteMat);
    snout.position.set(0, 0.39, 0.36);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), darkMat);
    nose.position.set(0, 0.42, 0.43);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), darkMat);
    eyeL.position.set(-0.07, 0.48, 0.34);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.07;

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 8, 12), collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.34, 0.18);

    // 4 cute paws
    const pawGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.16, 8);
    [
      [-0.1, 0.16],
      [0.1, 0.16],
      [-0.1, -0.16],
      [0.1, -0.16],
    ].forEach(([px, pz]) => {
      const paw = new THREE.Mesh(pawGeo, whiteMat);
      paw.position.set(px, 0.1, pz);
      bodyGroup.add(paw);
    });

    if (kind === 'polar_cub') {
      wingOrEarL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), coatMat);
      wingOrEarL.position.set(-0.11, 0.56, 0.2);
      wingOrEarR = wingOrEarL.clone();
      wingOrEarR.position.x = 0.11;
    } else {
      wingOrEarL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 4), coatMat);
      wingOrEarL.position.set(-0.09, 0.6, 0.2);
      wingOrEarR = wingOrEarL.clone();
      wingOrEarR.position.x = 0.09;
    }

    tailGroup.position.set(0, 0.32, -0.24);
    const tailMesh = new THREE.Mesh(
      new THREE.ConeGeometry(kind === 'polar_cub' ? 0.07 : 0.085, kind === 'polar_cub' ? 0.12 : 0.3, 8),
      kind === 'fox' ? whiteMat : coatMat
    );
    tailMesh.rotation.x = -Math.PI / 3;
    tailMesh.position.set(0, 0.06, -0.1);
    tailGroup.add(tailMesh);

    bodyGroup.add(
      torso,
      chest,
      head,
      snout,
      nose,
      eyeL,
      eyeR,
      collar,
      wingOrEarL,
      wingOrEarR,
      tailGroup
    );
  }

  return { group, bodyGroup, wingOrEarL, wingOrEarR, tailGroup };
}

export function createGhostTruckModel(shadowTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const ghostMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const ghostAccentMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0xbae6fd,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 3.0),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.16,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 2.05), ghostMat);
  chassis.position.set(0, 0.56, 0);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 1.02), ghostAccentMat);
  cab.position.set(0, 1.06, -0.02);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.16), ghostMat);
  blade.position.set(0, 0.38, 1.32);

  group.add(chassis, cab, blade);
  return group;
}

export interface WildlifeRefs {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
}

export function createWinterWildlifeModel(
  kind: 'rabbit' | 'deer',
  shadowTex: THREE.Texture
): WildlifeRefs {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  group.add(bodyGroup);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(kind === 'deer' ? 1.45 : 0.8, kind === 'deer' ? 1.45 : 0.8),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.3,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 });

  if (kind === 'rabbit') {
    const furMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.55 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), furMat);
    body.scale.set(0.9, 0.85, 1.25);
    body.position.set(0, 0.2, 0);
    body.castShadow = true;

    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), furMat);
    tail.position.set(0, 0.22, -0.25);

    headGroup.position.set(0, 0.36, 0.22);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), furMat);
    head.castShadow = true;
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.26, 7), furMat);
    earL.position.set(-0.055, 0.2, -0.02);
    earL.rotation.z = 0.14;
    const earR = earL.clone();
    earR.position.x = 0.055;
    earR.rotation.z = -0.14;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), noseMat);
    nose.position.set(0, 0, 0.14);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), eyeMat);
    eyeL.position.set(-0.06, 0.04, 0.11);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.06;

    headGroup.add(head, earL, earR, nose, eyeL, eyeR);
    bodyGroup.add(body, tail, headGroup);
  } else {
    const coatMat = new THREE.MeshStandardMaterial({ color: 0xc28a62, roughness: 0.78 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xf5ebe0, roughness: 0.8 });
    const antlerMat = new THREE.MeshStandardMaterial({ color: 0x7c5840, roughness: 0.7 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.78), coatMat);
    torso.position.set(0, 0.56, 0);
    torso.castShadow = true;

    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bellyMat);
    tail.position.set(0, 0.66, -0.4);

    const legGeo = new THREE.CylinderGeometry(0.05, 0.04, 0.44, 7);
    [
      [-0.14, 0.26],
      [0.14, 0.26],
      [-0.14, -0.26],
      [0.14, -0.26],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, coatMat);
      leg.position.set(lx, 0.24, lz);
      leg.castShadow = true;
      bodyGroup.add(leg);
    });

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.42, 8), coatMat);
    neck.position.set(0, 0.84, 0.3);
    neck.rotation.x = 0.28;

    headGroup.position.set(0, 1.06, 0.44);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.34), coatMat);
    head.castShadow = true;
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), bellyMat);
    muzzle.position.set(0, -0.04, 0.2);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeMat);
    nose.position.set(0, -0.02, 0.29);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), eyeMat);
    eyeL.position.set(-0.1, 0.04, 0.1);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;

    // Antlers
    const antL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.34, 6), antlerMat);
    antL.position.set(-0.09, 0.24, -0.02);
    antL.rotation.z = 0.32;
    const antR = antL.clone();
    antR.position.x = 0.09;
    antR.rotation.z = -0.32;

    headGroup.add(head, muzzle, nose, eyeL, eyeR, antL, antR);
    bodyGroup.add(torso, tail, neck, headGroup);
  }

  return { group, bodyGroup, headGroup };
}



