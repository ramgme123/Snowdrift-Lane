import React from 'react';
import { WORLD_THEMES, WorldTheme } from '../types/game';

interface MascotProps {
  className?: string;
  mood?: 'happy' | 'excited' | 'chill';
}

export const YukiAvatar: React.FC<MascotProps> = ({ className = 'w-14 h-14', mood = 'happy' }) => {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="Navigator Yuki anime character portrait"
    >
      <defs>
        <linearGradient id="yukiBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#FBCFE8" />
        </linearGradient>
        <linearGradient id="yukiHair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#yukiBg)" stroke="#FFFFFF" strokeWidth="4" />
      {/* Parka hood & shoulders */}
      <path d="M22 108 C24 80, 96 80, 98 108 Z" fill="#F43F5E" stroke="#1E293B" strokeWidth="2.5" />
      <ellipse cx="60" cy="86" rx="26" ry="10" fill="#FFFDF9" stroke="#1E293B" strokeWidth="2" />
      {/* Back hair */}
      <path d="M28 52 C26 78, 34 86, 40 84 L80 84 C86 86, 94 78, 92 52 Z" fill="url(#yukiHair)" stroke="#1E293B" strokeWidth="2.5" />
      {/* Anime face */}
      <path d="M36 48 C36 30, 84 30, 84 48 C84 68, 72 78, 60 78 C48 78, 36 68, 36 48 Z" fill="#FFE7D6" stroke="#1E293B" strokeWidth="2.5" />
      {/* Blush */}
      <ellipse cx="44" cy="61" rx="5" ry="2.8" fill="#FB7185" opacity="0.55" />
      <ellipse cx="76" cy="61" rx="5" ry="2.8" fill="#FB7185" opacity="0.55" />
      {/* Expressive anime starlight eyes */}
      <ellipse cx="48" cy="54" rx="5.2" ry="6.4" fill="#1E293B" />
      <ellipse cx="72" cy="54" rx="5.2" ry="6.4" fill="#1E293B" />
      <circle cx="46.5" cy="51.5" r="2.2" fill="#FFFFFF" />
      <circle cx="70.5" cy="51.5" r="2.2" fill="#FFFFFF" />
      <circle cx="49.5" cy="56.5" r="1.3" fill="#38BDF8" />
      <circle cx="73.5" cy="56.5" r="1.3" fill="#38BDF8" />
      {mood === 'excited' ? (
        <path d="M54 65 Q60 73 66 65 Z" fill="#FB7185" stroke="#1E293B" strokeWidth="1.8" />
      ) : (
        <path d="M55 65 Q60 70 65 65" fill="none" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {/* Bangs */}
      <path
        d="M33 48 C35 24, 85 24, 87 48 C81 40, 74 37, 68 46 C64 36, 56 36, 52 46 C46 37, 39 40, 33 48 Z"
        fill="url(#yukiHair)"
        stroke="#1E293B"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Cozy winter pom-pom beanie */}
      <path d="M33 37 C36 16, 84 16, 87 37 Z" fill="#FB7185" stroke="#1E293B" strokeWidth="2.5" />
      <rect x="31" y="33" width="58" height="9" rx="4.5" fill="#FFFDF9" stroke="#1E293B" strokeWidth="2.2" />
      <circle cx="60" cy="15" r="7.5" fill="#FFFDF9" stroke="#1E293B" strokeWidth="2.2" />
      {/* Tiny sparkle star */}
      <path d="M96 24 L98 29 L103 31 L98 33 L96 38 L94 33 L89 31 L94 29 Z" fill="#FDE047" stroke="#1E293B" strokeWidth="1" />
    </svg>
  );
};

export const RenMechanicAvatar: React.FC<MascotProps> = ({ className = 'w-14 h-14' }) => {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="Mechanic Ren anime character portrait"
    >
      <defs>
        <linearGradient id="renBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#6EE7B7" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#renBg)" stroke="#FFFFFF" strokeWidth="4" />
      {/* Jacket */}
      <path d="M22 108 C25 80, 95 80, 98 108 Z" fill="#0F766E" stroke="#1E293B" strokeWidth="2.5" />
      <path d="M48 82 L60 98 L72 82 Z" fill="#FDE047" stroke="#1E293B" strokeWidth="2" />
      {/* Face */}
      <path d="M37 50 C37 32, 83 32, 83 50 C83 68, 71 78, 60 78 C49 78, 37 68, 37 50 Z" fill="#FFE3CC" stroke="#1E293B" strokeWidth="2.5" />
      {/* Spiky anime hair */}
      <path
        d="M32 48 L36 28 L47 34 L58 20 L69 32 L82 25 L88 48 C80 39, 70 38, 62 44 C54 38, 42 39, 32 48 Z"
        fill="#334155"
        stroke="#1E293B"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Snow goggles on forehead */}
      <rect x="38" y="30" width="20" height="11" rx="5" fill="#38BDF8" stroke="#1E293B" strokeWidth="2" />
      <rect x="62" y="30" width="20" height="11" rx="5" fill="#38BDF8" stroke="#1E293B" strokeWidth="2" />
      <line x1="58" y1="35" x2="62" y2="35" stroke="#1E293B" strokeWidth="2.5" />
      {/* Eyes & grin */}
      <ellipse cx="48" cy="55" rx="4.5" ry="5.5" fill="#1E293B" />
      <ellipse cx="72" cy="55" rx="4.5" ry="5.5" fill="#1E293B" />
      <circle cx="46.8" cy="53" r="1.9" fill="#FFFFFF" />
      <circle cx="70.8" cy="53" r="1.9" fill="#FFFFFF" />
      <path d="M52 65 Q60 72 68 65" fill="none" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
};

export const SoraCaptainAvatar: React.FC<MascotProps> = ({ className = 'w-14 h-14' }) => {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="Captain Sora anime character portrait"
    >
      <defs>
        <linearGradient id="soraBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DDD6FE" />
          <stop offset="100%" stopColor="#93C5FD" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#soraBg)" stroke="#FFFFFF" strokeWidth="4" />
      <path d="M22 108 C25 80, 95 80, 98 108 Z" fill="#6366F1" stroke="#1E293B" strokeWidth="2.5" />
      <path d="M36 49 C36 30, 84 30, 84 49 C84 68, 72 78, 60 78 C48 78, 36 68, 36 49 Z" fill="#FFE6D5" stroke="#1E293B" strokeWidth="2.5" />
      {/* Blonde anime hair + headphones */}
      <path
        d="M34 49 C34 23, 86 23, 86 49 C78 39, 68 38, 60 45 C52 38, 42 39, 34 49 Z"
        fill="#FBBF24"
        stroke="#1E293B"
        strokeWidth="2.5"
      />
      <rect x="27" y="45" width="9" height="22" rx="4.5" fill="#EC4899" stroke="#1E293B" strokeWidth="2" />
      <rect x="84" y="45" width="9" height="22" rx="4.5" fill="#EC4899" stroke="#1E293B" strokeWidth="2" />
      <path d="M31 46 C33 18, 87 18, 89 46" fill="none" stroke="#EC4899" strokeWidth="4" strokeLinecap="round" />
      {/* Eyes */}
      <ellipse cx="48" cy="55" rx="4.8" ry="5.8" fill="#312E81" />
      <ellipse cx="72" cy="55" rx="4.8" ry="5.8" fill="#312E81" />
      <circle cx="46.5" cy="52.5" r="2" fill="#FFFFFF" />
      <circle cx="70.5" cy="52.5" r="2" fill="#FFFFFF" />
      <ellipse cx="43" cy="62" rx="4.2" ry="2.2" fill="#F472B6" opacity="0.5" />
      <ellipse cx="77" cy="62" rx="4.2" ry="2.2" fill="#F472B6" opacity="0.5" />
      <path d="M55 66 Q60 70 65 66" fill="none" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
};

export const ThemeWorldBadge: React.FC<{ theme: WorldTheme; size?: 'sm' | 'md' }> = ({
  theme,
  size = 'sm',
}) => {
  const def = WORLD_THEMES[theme] || WORLD_THEMES.winter;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-bold border border-white/60 shadow-sm ${
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-xs'
      }`}
      style={{ backgroundColor: `${def.accentCss}22`, color: def.accentCss }}
    >
      <span>{def.badge}</span>
      <span>{def.label}</span>
    </span>
  );
};
