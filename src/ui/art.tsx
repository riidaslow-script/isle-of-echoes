import React from 'react';
import { Element, LandType } from '../engine/types';

/**
 * Every illustration in the game is generated here as original vector art:
 * spirit sigils, land portraits, invader silhouettes and token glyphs.
 */

export function Sigil({
  kind,
  palette,
  size = 72,
  glow = true,
}: {
  kind: 'flame' | 'wave' | 'eye' | 'stone' | 'spear' | 'leaf';
  palette: [string, string, string];
  size?: number;
  glow?: boolean;
}) {
  const [light, mid, dark] = palette;
  const gid = React.useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`${kind} sigil`}>
      <defs>
        <radialGradient id={`glow-${gid}`} cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor={light} stopOpacity="0.95" />
          <stop offset="55%" stopColor={mid} stopOpacity="0.45" />
          <stop offset="100%" stopColor={dark} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={light} />
          <stop offset="100%" stopColor={mid} />
        </linearGradient>
      </defs>
      {glow && <circle cx="50" cy="50" r="48" fill={`url(#glow-${gid})`} />}
      <g fill={`url(#fill-${gid})`} stroke={light} strokeWidth="1.1" strokeOpacity="0.65">
        {kind === 'flame' && (
          <>
            <path d="M50 12c9 14 5 20 12 27 6 6 11 12 11 22 0 12-10 22-23 22S27 73 27 61c0-11 8-17 12-24 4-8 3-14 11-25Z" />
            <path d="M50 45c4 7 8 9 8 15 0 6-4 11-8 11s-8-5-8-11c0-5 3-8 8-15Z" fill={dark} fillOpacity="0.55" stroke="none" />
          </>
        )}
        {kind === 'wave' && (
          <>
            <path d="M14 40c10-12 20-12 30 0s20 12 30 0 16-6 20 0v12c-6-6-10-6-20 6s-20 12-30 0-20-12-30 0Z" />
            <path d="M14 62c10-12 20-12 30 0s20 12 30 0 16-6 20 0v12c-6-6-10-6-20 6s-20 12-30 0-20-12-30 0Z" opacity="0.75" />
            <circle cx="72" cy="26" r="7" opacity="0.85" />
          </>
        )}
        {kind === 'eye' && (
          <>
            <path d="M12 50c14-18 24-24 38-24s24 6 38 24c-14 18-24 24-38 24S26 68 12 50Z" />
            <circle cx="50" cy="50" r="13" fill={dark} fillOpacity="0.8" stroke="none" />
            <circle cx="50" cy="50" r="6" fill={light} stroke="none" />
          </>
        )}
        {kind === 'stone' && (
          <>
            <path d="M50 14 78 32 86 64 62 86 34 82 16 58 22 30Z" />
            <path d="M50 14 50 50 22 30Z" fill={light} fillOpacity="0.5" stroke="none" />
            <path d="M50 50 86 64 62 86Z" fill={dark} fillOpacity="0.5" stroke="none" />
          </>
        )}
        {kind === 'spear' && (
          <>
            <path d="M50 8 58 34 50 44 42 34Z" />
            <path d="M47 42h6v50h-6Z" />
            <path d="M20 46c10 2 18 8 24 16-10 0-18-4-24-16ZM80 46c-10 2-18 8-24 16 10 0 18-4 24-16Z" opacity="0.8" />
          </>
        )}
        {kind === 'leaf' && (
          <>
            <path d="M50 12c26 8 36 30 30 52-22 10-44 2-54-16C20 30 32 18 50 12Z" />
            <path d="M50 16v62M50 36 34 30M50 48 30 44M50 60 34 60M50 36 66 30M50 48 70 44M50 60 66 62" stroke={dark} strokeWidth="2" fill="none" strokeOpacity="0.6" />
          </>
        )}
      </g>
    </svg>
  );
}

export function LandArt({ type }: { type: LandType }) {
  const gid = React.useId().replace(/:/g, '');
  if (type === 'mountain') {
    return (
      <g>
        <defs>
          <linearGradient id={`m-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cfc8bd" />
            <stop offset="100%" stopColor="#5c564e" />
          </linearGradient>
        </defs>
        <path d="M4 78 34 26l18 30 12-18 26 40Z" fill={`url(#m-${gid})`} opacity="0.95" />
        <path d="M34 26l10 16-6 2 6 8-10 4-8-14Z" fill="#f2efe9" opacity="0.85" />
        <path d="M64 38l8 13-5 1 4 6-7 3-6-11Z" fill="#f2efe9" opacity="0.6" />
      </g>
    );
  }
  if (type === 'wetland') {
    return (
      <g strokeLinecap="round">
        <path d="M2 70c14-6 24 6 38 0s26 6 38 0 18 4 22 0v12H2Z" fill="#2f5a52" opacity="0.9" />
        <path d="M2 56c14-6 24 6 38 0s26 6 38 0 18 4 22 0v10c-6 4-10 0-22 0s-24 6-38 0-24 6-38 0Z" fill="#3f7466" opacity="0.55" />
        <g stroke="#7fb49f" strokeWidth="1.6" opacity="0.85">
          <path d="M22 66V44M26 66V50M18 66V52" />
          <path d="M58 64V38M62 64V46M54 64V48" />
          <path d="M78 66V50M82 66V54" />
        </g>
        <ellipse cx="40" cy="38" rx="4" ry="2" fill="#a8d8c4" opacity="0.5" />
      </g>
    );
  }
  if (type === 'sands') {
    return (
      <g>
        <path d="M0 74c18-12 30 4 48-4s34 6 52-2v12H0Z" fill="#c9ac70" />
        <path d="M0 62c20-10 32 6 48-2s32 6 52-4v10c-20 8-32-4-52 2S16 78 0 72Z" fill="#e0c98d" opacity="0.85" />
        <path d="M52 50c8-6 18-4 22 2-6-1-14 0-22-2Z" fill="#f0e0b0" opacity="0.7" />
        <circle cx="72" cy="26" r="9" fill="#f6dfa0" opacity="0.75" />
      </g>
    );
  }
  return (
    <g>
      <path d="M4 76c14-10 28 2 46-4s30 4 46-2v10H4Z" fill="#274b26" opacity="0.9" />
      <g fill="#3f7a3d">
        <path d="M28 70V44" stroke="#4e8a49" strokeWidth="3" />
        <path d="M28 44c-10-2-16-10-16-18 10 0 16 6 16 18Z" />
        <path d="M28 52c10-2 16-10 16-18-10 0-16 6-16 18Z" opacity="0.8" />
        <path d="M66 74V54" stroke="#4e8a49" strokeWidth="3" />
        <path d="M66 56c-8-2-14-8-14-16 9 0 14 6 14 16Z" />
        <path d="M66 62c8-2 14-8 14-16-9 0-14 6-14 16Z" opacity="0.8" />
      </g>
      <path d="M12 66c8-6 16 0 22-2" stroke="#6fa869" strokeWidth="1.4" fill="none" opacity="0.7" />
    </g>
  );
}

export function ExplorerIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="explorer">
      <path d="M12 3 5 20h14L12 3Z" fill="#e8e2d6" opacity="0.9" />
      <path d="M12 9 9 20h6L12 9Z" fill="#b9b0a1" />
    </svg>
  );
}

export function TownIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="town">
      <path d="M3 20V11l5-4 5 4v9H3Z" fill="#efe7d8" />
      <path d="M13 20V9l4-3 4 3v11h-8Z" fill="#cfc4b2" />
      <rect x="6" y="14" width="3" height="6" fill="#5a5348" />
      <rect x="16" y="13" width="3" height="7" fill="#5a5348" />
    </svg>
  );
}

export function CityIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="city">
      <path d="M2 21V9l4-3 4 3v12H2Z" fill="#f3ecdd" />
      <path d="M10 21V5l5-3 5 3v16H10Z" fill="#d8cdb9" />
      <path d="M16 2v4" stroke="#8c8375" strokeWidth="1.4" />
      <g fill="#4f483d">
        <rect x="12" y="8" width="2" height="3" />
        <rect x="16" y="8" width="2" height="3" />
        <rect x="12" y="13" width="2" height="3" />
        <rect x="16" y="13" width="2" height="3" />
        <rect x="4" y="12" width="2" height="3" />
        <rect x="4" y="17" width="2" height="2" />
      </g>
    </svg>
  );
}

export function DahanIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="dahan">
      <circle cx="12" cy="6" r="3.2" fill="#f0d9a8" />
      <path d="M12 9c3 0 4 3 4 6v7h-3v-6h-2v6H8v-7c0-3 1-6 4-6Z" fill="#d9b26f" />
      <path d="M17 21 15 10" stroke="#8a6b3c" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function BlightIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="blight">
      <path d="M12 2c3 2 2 5 5 6s5 3 4 7-4 5-6 6-5 2-8 0-5-4-4-8 4-4 5-7 1-4 4-4Z" fill="#3b1d33" />
      <path d="M12 6 9 12l3 2-2 6" stroke="#a3517f" strokeWidth="1.6" fill="none" />
      <circle cx="16" cy="9" r="1.4" fill="#c978a3" />
      <circle cx="8" cy="16" r="1.1" fill="#c978a3" />
    </svg>
  );
}

export function FearIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="fear">
      <path d="M12 3c5 0 8 4 8 8s-3 9-8 9-8-4-8-9 3-8 8-8Z" fill="none" stroke="#c9a6ff" strokeWidth="1.6" />
      <path d="M15 12c0-2-1.4-3.4-3-3.4S9 10 9 12s1.4 3.6 3 3.6 3-1.4 3-3.6Z" fill="#a781e8" opacity="0.7" />
      <circle cx="12" cy="12" r="1.4" fill="#f0e6ff" />
    </svg>
  );
}

export function EnergyIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="energy">
      <path d="M12 2 20 9l-8 13L4 9Z" fill="#9fe3c0" opacity="0.9" />
      <path d="M12 2v20L4 9Z" fill="#5fc79a" opacity="0.8" />
    </svg>
  );
}

export function PresenceIcon({ color, size = 14 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="presence">
      <circle cx="12" cy="12" r="7" fill={color} opacity="0.9" />
      <circle cx="12" cy="12" r="9" fill="none" stroke={color} strokeWidth="1.4" opacity="0.7" />
      <circle cx="12" cy="12" r="3" fill="#0d1117" opacity="0.5" />
    </svg>
  );
}

const ELEMENT_PATHS: Record<Element, string> = {
  sun: 'M12 5v3M12 16v3M5 12h3M16 12h3M7 7l2 2M15 15l2 2M17 7l-2 2M9 15l-2 2M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  moon: 'M14 4a8 8 0 1 0 0 16 7 7 0 0 1 0-16Z',
  fire: 'M12 3c3 4 2 6 4 8s3 4 3 6-2 4-7 4-7-2-7-4 1-4 3-6 1-4 4-8Z',
  air: 'M4 9h9a3 3 0 1 0-3-3M4 14h13a3 3 0 1 1-3 3',
  water: 'M4 9c3-3 5-3 8 0s5 3 8 0M4 15c3-3 5-3 8 0s5 3 8 0',
  earth: 'M12 4 5 11l3 8h8l3-8Z',
  plant: 'M12 20V8M12 12C8 12 6 9 6 6c4 0 6 2 6 6ZM12 16c4 0 6-3 6-6-4 0-6 2-6 6Z',
  animal: 'M6 10a3 3 0 1 1 3-3M18 10a3 3 0 1 0-3-3M5 14c0 4 3 6 7 6s7-2 7-6',
};

export function ElementGlyph({ element, size = 14 }: { element: Element; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`element element-${element}`} aria-label={element}>
      <path d={ELEMENT_PATHS[element]} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SpiritAura({ palette }: { palette: [string, string, string] }) {
  return (
    <div
      className="spirit-aura"
      style={{
        background: `radial-gradient(120% 80% at 50% 0%, ${palette[0]}55, transparent 70%), radial-gradient(80% 60% at 80% 100%, ${palette[1]}33, transparent 70%)`,
      }}
    />
  );
}
