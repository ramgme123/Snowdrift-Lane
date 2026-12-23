import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Sparkles, Trophy } from 'lucide-react';

export interface AchievementToastData {
  id: string;
  title: string;
  subtitle: string;
  kind: 'level' | 'flakes' | 'unlock';
}

interface AchievementToastProps {
  toast: AchievementToastData | null;
  isDark: boolean;
  onDismiss: () => void;
}

export const AchievementToast: React.FC<AchievementToastProps> = ({
  toast,
  isDark,
  onDismiss,
}) => {
  return (
    <div className="fixed top-2 right-2 sm:right-3.5 z-30 pointer-events-none w-[min(90vw,290px)]">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -42, scale: 0.88 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -28, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
            onClick={onDismiss}
            className={`pointer-events-auto cursor-pointer px-4 py-3 rounded-2xl border-2 border-b-4 shadow-2xl flex items-center gap-3 ${
              toast.kind === 'level'
                ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 border-amber-700 text-amber-950'
                : isDark
                ? 'bg-[#1f284a]/95 border-sky-400 text-sky-100'
                : 'bg-[#fffdf8]/95 border-amber-400 text-slate-900'
            }`}
          >
            <motion.div
              animate={{ rotate: [0, -14, 14, -8, 0], scale: [1, 1.18, 1] }}
              transition={{ duration: 0.7 }}
              className="w-10 h-10 rounded-xl bg-black/10 flex items-center justify-center shrink-0"
            >
              {toast.kind === 'level' ? (
                <Trophy className="w-5 h-5 text-amber-800" />
              ) : toast.kind === 'flakes' ? (
                <Sparkles className="w-5 h-5 text-sky-500" />
              ) : (
                <Award className="w-5 h-5 text-emerald-500" />
              )}
            </motion.div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold text-sm leading-tight truncate">
                {toast.title}
              </div>
              <div className="text-[11px] font-semibold opacity-85 truncate">
                {toast.subtitle}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface CelebrationParticlesProps {
  burstKey: number;
  label?: string;
}

const PARTICLE_COLORS = ['#FBBF24', '#FB7185', '#38BDF8', '#34D399', '#A78BFA', '#FDE047'];

export const CelebrationParticles: React.FC<CelebrationParticlesProps> = ({
  burstKey,
  label,
}) => {
  if (burstKey <= 0) return null;
  return (
    <div
      key={burstKey}
      className="fixed inset-0 z-30 pointer-events-none flex items-start justify-end pr-3 pt-12 overflow-hidden"
    >
      {Array.from({ length: 16 }).map((_, i) => {
        const angle = (i / 16) * Math.PI * 2;
        const dist = 40 + (i % 4) * 14;
        const dx = Math.cos(angle) * dist - 28;
        const dy = Math.sin(angle) * dist + 14;
        return (
          <motion.div
            key={i}
            initial={{ opacity: 1, x: -28, y: 12, scale: 0.4, rotate: 0 }}
            animate={{
              opacity: [1, 1, 0],
              x: dx,
              y: dy,
              scale: [0.5, 1.15, 0.3],
              rotate: i % 2 === 0 ? 180 : -180,
            }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="absolute w-2.5 h-2.5 rounded-sm shadow"
            style={{ backgroundColor: PARTICLE_COLORS[i % PARTICLE_COLORS.length] }}
          />
        );
      })}
      {label && (
        <motion.div
          initial={{ opacity: 0, scale: 0.7, y: -10 }}
          animate={{ opacity: [0, 1, 1, 0], scale: [0.8, 1.04, 1], y: 0 }}
          transition={{ duration: 1.2 }}
          className="px-3 py-1 rounded-full bg-amber-400 text-amber-950 border-2 border-amber-700 font-display font-bold text-xs shadow-xl max-w-[65vw] truncate"
        >
          {label}
        </motion.div>
      )}
    </div>
  );
};

interface HolidayFireworksOverlayProps {
  triggerKey: number;
  festivalName?: string | null;
}

export const HolidayFireworksOverlay: React.FC<HolidayFireworksOverlayProps> = ({
  triggerKey,
  festivalName,
}) => {
  if (triggerKey <= 0) return null;
  const bursts = [
    { cx: '12%', cy: '14%' },
    { cx: '88%', cy: '14%' },
    { cx: '86%', cy: '24%' },
  ];
  return (
    <div key={triggerKey} className="fixed inset-0 z-30 pointer-events-none overflow-hidden">
      {bursts.map((b, bIdx) => (
        <div
          key={bIdx}
          className="absolute"
          style={{ left: b.cx, top: b.cy }}
        >
          {Array.from({ length: 12 }).map((_, i) => {
            const ang = (i / 12) * Math.PI * 2;
            const r = 34 + (i % 3) * 14;
            return (
              <motion.span
                key={i}
                initial={{ opacity: 0, x: 0, y: 0, scale: 0.3 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  x: Math.cos(ang) * r,
                  y: Math.sin(ang) * r + 10,
                  scale: [0.4, 1.15, 0.2],
                }}
                transition={{ duration: 1.0, delay: bIdx * 0.12, ease: 'easeOut' }}
                className="absolute w-2 h-2 rounded-full shadow-md"
                style={{
                  backgroundColor: PARTICLE_COLORS[(i + bIdx * 2) % PARTICLE_COLORS.length],
                }}
              />
            );
          })}
        </div>
      ))}
      {festivalName && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: [0, 1, 1, 0], y: 0 }}
          transition={{ duration: 1.4 }}
          className="absolute top-2 right-2 px-3 py-1 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 text-white font-display font-bold text-xs shadow-lg max-w-[65vw] truncate"
        >
          🎆 {festivalName}
        </motion.div>
      )}
    </div>
  );
};
