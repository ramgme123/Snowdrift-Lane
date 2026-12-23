import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Check, Lock, RotateCw, Snowflake, X } from 'lucide-react';
import { cozyAudio } from '../audio/cozyAudio';
import {
  applyTruckAppearance,
  applyTruckChassis,
  createSnowplowTruck,
  createSoftShadowTexture,
  TruckRefs,
} from '../game/models';
import {
  PlayerProgress,
  TRUCK_CHASSIS_CATALOG,
  TRUCK_PALETTE,
  TruckChassisId,
  TruckColor,
} from '../types/game';
import { hapticManager } from '../utils/haptics';

interface TruckShowroomModalProps {
  progress: PlayerProgress;
  onClose: () => void;
  onEquipChassis: (id: TruckChassisId) => void;
  onBuyChassis: (id: TruckChassisId, cost: number) => void;
  onSelectColor: (color: TruckColor) => void;
}

const PAINT_OPTIONS: TruckColor[] = [
  'coral',
  'mint',
  'lavender',
  'butter',
  'cocoa',
  'peppermint',
  'holly',
  'starlight',
];

export const TruckShowroomModal: React.FC<TruckShowroomModalProps> = ({
  progress,
  onClose,
  onEquipChassis,
  onBuyChassis,
  onSelectColor,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const truckRef = useRef<TruckRefs | null>(null);
  const yawRef = useRef<number>(0.65);
  const draggingRef = useRef<boolean>(false);
  const lastXRef = useRef<number>(0);

  const [previewId, setPreviewId] = useState<TruckChassisId>(progress.equippedChassis);
  const previewDef =
    TRUCK_CHASSIS_CATALOG.find((c) => c.id === previewId) || TRUCK_CHASSIS_CATALOG[0];
  const isUnlocked = progress.unlockedChassis.includes(previewId);
  const isEquipped = progress.equippedChassis === previewId;
  const canAfford = progress.snowflakes >= previewDef.cost;
  const isDark = progress.darkMode;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return;
    }
    const w = Math.max(240, el.clientWidth || 320);
    const h = Math.max(190, el.clientHeight || 220);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    camera.position.set(0, 2.55, 5.4);
    camera.lookAt(0, 0.85, 0);

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.35);
    const key = new THREE.DirectionalLight(0xfff5db, 2.1);
    key.position.set(4, 6, 5);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rim.position.set(-4, 3, -4);
    scene.add(hemi, key, rim);

    // Showroom turntable platform
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.32, 0.24, 36),
      new THREE.MeshStandardMaterial({
        color: isDark ? 0x1e293b : 0xdbeafe,
        roughness: 0.32,
        metalness: 0.45,
      })
    );
    plinth.position.y = -0.12;
    const plinthRing = new THREE.Mesh(
      new THREE.RingGeometry(2.05, 2.18, 40),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
      })
    );
    plinthRing.rotation.x = -Math.PI / 2;
    plinthRing.position.y = 0.015;
    scene.add(plinth, plinthRing);

    const shadowTex = createSoftShadowTexture();
    const truck = createSnowplowTruck(progress.truckColor, shadowTex, false);
    applyTruckAppearance(truck, progress.truckColor, progress.activeVariant);
    applyTruckChassis(truck, previewId);
    scene.add(truck.group);
    truckRef.current = truck;

    const ro = new ResizeObserver(() => {
      if (!el) return;
      const nw = Math.max(240, el.clientWidth || 320);
      const nh = Math.max(190, el.clientHeight || 220);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(el);

    let rafId = 0;
    let lastT = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (!draggingRef.current) {
        yawRef.current += dt * 0.65;
      }
      truck.group.rotation.y = yawRef.current;
      truck.wheelMeshes.forEach((wheel) => {
        wheel.rotation.x += dt * 0.9;
      });
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      shadowTex.dispose();
      renderer.dispose();
      truckRef.current = null;
      if (renderer.domElement.parentElement === el) {
        el.removeChild(renderer.domElement);
      }
    };
    // Mount once; appearance updates run in the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!truckRef.current) return;
    applyTruckAppearance(truckRef.current, progress.truckColor, progress.activeVariant);
    applyTruckChassis(truckRef.current, previewId);
  }, [previewId, progress.truckColor, progress.activeVariant]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/75"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-lg max-h-[92vh] overflow-y-auto cozy-scroll rounded-3xl border-2 border-b-4 shadow-2xl p-4 space-y-3 ${
          isDark
            ? 'bg-slate-950 border-sky-400/70 text-white'
            : 'bg-white border-sky-500 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xl">{previewDef.badge}</span>
            <div>
              <h2 className="font-display font-bold text-base leading-tight">
                3D Plow Showroom
              </h2>
              <div className="text-[11px] font-bold text-sky-400 flex items-center gap-1">
                <Snowflake className="w-3 h-3" />
                <span className="font-mono-nums">{progress.snowflakes.toLocaleString()}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`w-8 h-8 rounded-full border-2 flex items-center justify-center cursor-pointer ${
              isDark
                ? 'bg-slate-800 border-slate-600 text-slate-200'
                : 'bg-slate-100 border-slate-300 text-slate-700'
            }`}
            aria-label="Close showroom"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live 3D Turntable */}
        <div
          className={`relative w-full h-52 sm:h-60 rounded-2xl border-2 overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing ${
            isDark
              ? 'bg-gradient-to-b from-slate-900 via-sky-950 to-slate-950 border-sky-500/40'
              : 'bg-gradient-to-b from-sky-200 via-sky-100 to-blue-50 border-sky-300'
          }`}
          onPointerDown={(e) => {
            draggingRef.current = true;
            lastXRef.current = e.clientX;
            (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            const dx = e.clientX - lastXRef.current;
            lastXRef.current = e.clientX;
            yawRef.current += dx * 0.014;
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
        >
          <div ref={mountRef} className="w-full h-full" />
          <div className="pointer-events-none absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/65 text-sky-200 text-[10px] font-bold flex items-center gap-1">
            <RotateCw className="w-3 h-3" /> Drag
          </div>
          <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
            <div className="px-2.5 py-1 rounded-xl bg-slate-950/80 border border-white/20 text-white text-xs font-display font-bold">
              {previewDef.name}
            </div>
            <div
              className="px-2.5 py-1 rounded-xl bg-slate-950/80 border border-white/20 text-[11px] font-bold"
              style={{ color: previewDef.accentCss }}
            >
              {previewDef.perkShort}
            </div>
          </div>
        </div>

        {/* Stat Chips */}
        <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-bold">
          <div className={`rounded-xl py-1.5 border ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-sky-50 border-sky-200'}`}>
            <div className="opacity-65">Blade</div>
            <div className="font-mono-nums text-xs text-sky-400">
              {Math.round(previewDef.bladeMult * 100)}%
            </div>
          </div>
          <div className={`rounded-xl py-1.5 border ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-sky-50 border-sky-200'}`}>
            <div className="opacity-65">Speed</div>
            <div className="font-mono-nums text-xs text-emerald-400">
              {Math.round(previewDef.speedMult * 100)}%
            </div>
          </div>
          <div className={`rounded-xl py-1.5 border ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-sky-50 border-sky-200'}`}>
            <div className="opacity-65">Boost</div>
            <div className="font-mono-nums text-xs text-violet-400">
              {Math.round(previewDef.boostChargeMult * 100)}%
            </div>
          </div>
          <div className={`rounded-xl py-1.5 border ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-sky-50 border-sky-200'}`}>
            <div className="opacity-65">Boss</div>
            <div className="font-mono-nums text-xs text-amber-400">
              {previewDef.bossSmashMult.toFixed(1)}×
            </div>
          </div>
        </div>

        {/* Chassis Selector Strip */}
        <div className="grid grid-cols-5 gap-1.5">
          {TRUCK_CHASSIS_CATALOG.map((item) => {
            const owned = progress.unlockedChassis.includes(item.id);
            const selected = item.id === previewId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  cozyAudio.playUiClick();
                  setPreviewId(item.id);
                }}
                className={`relative rounded-xl p-1.5 border-2 flex flex-col items-center gap-0.5 cursor-pointer transition-transform active:scale-95 ${
                  selected
                    ? 'border-amber-400 bg-amber-400/15'
                    : isDark
                    ? 'border-slate-700 bg-slate-900'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <span className="text-lg">{item.badge}</span>
                <span className="text-[9px] font-bold truncate max-w-full">
                  {item.name.split(' ')[1] || item.name}
                </span>
                {!owned && (
                  <Lock className="w-2.5 h-2.5 absolute top-1 right-1 text-slate-400" />
                )}
                {progress.equippedChassis === item.id && (
                  <Check className="w-3 h-3 absolute top-1 right-1 text-emerald-400" />
                )}
              </button>
            );
          })}
        </div>

        {/* Paint Swatches */}
        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold opacity-75">Paint</span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {PAINT_OPTIONS.map((c) => {
              const pal = TRUCK_PALETTE[c];
              const active = progress.truckColor === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    cozyAudio.playUiClick();
                    onSelectColor(c);
                  }}
                  aria-label={c}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform active:scale-90 ${
                    active ? 'border-amber-400 scale-110 shadow-md' : 'border-white/60'
                  }`}
                  style={{ backgroundColor: pal.body }}
                />
              );
            })}
          </div>
        </div>

        {/* Action Button */}
        {isEquipped ? (
          <div className="w-full py-2.5 rounded-2xl bg-emerald-600/20 border-2 border-emerald-500 text-emerald-400 font-display font-bold text-sm text-center flex items-center justify-center gap-1.5">
            <Check className="w-4 h-4" /> Equipped
          </div>
        ) : isUnlocked ? (
          <button
            type="button"
            onClick={() => {
              cozyAudio.playUiClick();
              hapticManager.trigger('cratePickup', progress.hapticsEnabled);
              onEquipChassis(previewId);
            }}
            className="w-full py-2.5 rounded-2xl bg-gradient-to-b from-sky-400 to-sky-600 border-2 border-sky-700 text-white font-display font-bold text-sm shadow-lg cursor-pointer active:scale-[0.98]"
          >
            Equip {previewDef.name}
          </button>
        ) : (
          <button
            type="button"
            disabled={!canAfford}
            onClick={() => {
              if (!canAfford) return;
              cozyAudio.playBossShatter();
              hapticManager.trigger('trophyUnlock', progress.hapticsEnabled);
              onBuyChassis(previewId, previewDef.cost);
            }}
            className={`w-full py-2.5 rounded-2xl border-2 font-display font-bold text-sm flex items-center justify-center gap-1.5 ${
              canAfford
                ? 'bg-gradient-to-b from-amber-400 to-orange-500 border-orange-700 text-slate-950 shadow-lg cursor-pointer active:scale-[0.98]'
                : 'bg-slate-700/60 border-slate-600 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Snowflake className="w-4 h-4" />
            Unlock {previewDef.name} · {previewDef.cost.toLocaleString()}
          </button>
        )}
      </div>
    </div>
  );
};
