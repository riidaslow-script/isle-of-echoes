import React from 'react';
import { GameState, Land } from '../../engine/types';
import { shapeCells } from '../../engine/board';
import { LAND_TYPE_COLORS, LAND_TYPE_LABELS } from '../../engine/constants';
import { SPIRIT_BY_ID } from '../../engine/data/spirits';
import { BlightIcon, CityIcon, DahanIcon, ExplorerIcon, LandArt, TownIcon } from '../art';

const TILE = 100;
const GAP = 14;

export function IslandMap({
  state,
  highlight,
  onSelect,
  onHover,
  selectedLand,
  targeting,
}: {
  state: GameState;
  highlight: number[];
  onSelect: (landId: number) => void;
  onHover?: (landId: number | null) => void;
  selectedLand?: number | null;
  targeting?: boolean;
}) {
  const players = state.spirits.length;
  const cells = shapeCells(players);
  const cols = Math.max(...cells.map((c) => c.c + 1));
  const rows = Math.max(...cells.map((c) => c.r + 1));
  const width = cols * (TILE + GAP) + GAP;
  const height = rows * (TILE + GAP) + GAP;
  const highlightSet = new Set(highlight);

  return (
    <div className={`island-map ${targeting ? 'is-targeting' : ''}`}>
      <svg viewBox={`0 0 ${width} ${height}`} className="island-svg" role="group" aria-label="Island map">
        <defs>
          <radialGradient id="ocean" cx="50%" cy="40%" r="75%">
            <stop offset="0%" stopColor="#123049" />
            <stop offset="70%" stopColor="#0b1e2e" />
            <stop offset="100%" stopColor="#07131d" />
          </radialGradient>
          <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
        <rect x="0" y="0" width={width} height={height} rx="26" fill="url(#ocean)" />
        {[...Array(9)].map((_, i) => (
          <path
            key={i}
            d={`M${20 + i * 40} ${height - 8} q 18 -${6 + (i % 3) * 4} 36 0`}
            stroke="#2b5f7d"
            strokeWidth="1.5"
            fill="none"
            opacity="0.35"
          />
        ))}
        {state.lands.map((land) => {
          const cell = cells[land.id];
          if (!cell) return null;
          const x = GAP + cell.c * (TILE + GAP);
          const y = GAP + cell.r * (TILE + GAP);
          return (
            <LandTile
              key={land.id}
              state={state}
              land={land}
              x={x}
              y={y}
              isTarget={highlightSet.has(land.id)}
              isSelected={selectedLand === land.id}
              onSelect={onSelect}
              onHover={onHover}
            />
          );
        })}
      </svg>
      <div className="map-legend">
        <span>
          <ExplorerIcon size={13} /> Explorer
        </span>
        <span>
          <TownIcon size={13} /> Town
        </span>
        <span>
          <CityIcon size={13} /> City
        </span>
        <span>
          <DahanIcon size={13} /> Dahan
        </span>
        <span>
          <BlightIcon size={13} /> Blight
        </span>
      </div>
    </div>
  );
}

function LandTile({
  state,
  land,
  x,
  y,
  isTarget,
  isSelected,
  onSelect,
  onHover,
}: {
  state: GameState;
  land: Land;
  x: number;
  y: number;
  isTarget: boolean;
  isSelected: boolean;
  onSelect: (id: number) => void;
  onHover?: (id: number | null) => void;
}) {
  const colors = LAND_TYPE_COLORS[land.type];
  const gid = `land-${land.id}`;
  const invaderTotal = land.invaders.explorer + land.invaders.town + land.invaders.city;
  const tokenBadges = land.modifiers.filter((m) => m.amount > 0 && m.kind !== 'isolated');
  const isolated = land.modifiers.some((m) => m.kind === 'isolated' && m.amount > 0);
  return (
    <g
      className={`land-tile ${isTarget ? 'is-target' : ''} ${isSelected ? 'is-selected' : ''} ${invaderTotal > 0 ? 'has-invaders' : ''}`}
      onClick={() => onSelect(land.id)}
      onMouseEnter={() => onHover?.(land.id)}
      onMouseLeave={() => onHover?.(null)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onSelect(land.id);
      }}
      aria-label={`${LAND_TYPE_LABELS[land.type]} land ${land.number}`}
    >
      <defs>
        <linearGradient id={`bg-${gid}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor={colors.accent} />
          <stop offset="55%" stopColor={colors.base} />
          <stop offset="100%" stopColor={colors.base} stopOpacity="0.85" />
        </linearGradient>
        <clipPath id={`clip-${gid}`}>
          <rect x={x} y={y} width={TILE} height={TILE} rx="18" />
        </clipPath>
      </defs>
      <rect x={x} y={y} width={TILE} height={TILE} rx="18" fill={`url(#bg-${gid})`} stroke={isSelected ? '#ffe9a8' : 'rgba(255,255,255,0.14)'} strokeWidth={isSelected ? 2.5 : 1.2} />
      <g clipPath={`url(#clip-${gid})`} opacity="0.95">
        <g transform={`translate(${x} ${y})`}>
          <LandArt type={land.type} />
        </g>
      </g>
      {land.blight > 0 && (
        <rect x={x} y={y} width={TILE} height={TILE} rx="18" fill="#2a0f22" opacity={Math.min(0.55, 0.22 * land.blight)} />
      )}
      {isTarget && (
        <rect x={x - 3} y={y - 3} width={TILE + 6} height={TILE + 6} rx="20" fill="none" stroke="#ffd166" strokeWidth="2.5" strokeDasharray="7 5" className="target-ring" />
      )}
      <circle cx={x + 19} cy={y + 19} r="12" fill="rgba(8,12,18,0.72)" stroke="rgba(255,255,255,0.25)" />
      <text x={x + 19} y={y + 23} textAnchor="middle" fontSize="12" fill="#f4f1e8" fontWeight="700">
        {land.number}
      </text>
      {land.coastal && (
        <text x={x + TILE - 12} y={y + 22} textAnchor="end" fontSize="10" fill="rgba(190,225,245,0.85)">
          coastal
        </text>
      )}
      {isolated && (
        <text x={x + TILE - 12} y={y + 36} textAnchor="end" fontSize="10" fill="#b7a6ff">
          isolated
        </text>
      )}
      {/* Invaders */}
      <g transform={`translate(${x + 8} ${y + TILE - 30})`}>
        {land.invaders.explorer > 0 && (
          <g>
            <ExplorerIcon size={14} />
            <text x="12" y="11" fontSize="10" fill="#fff" fontWeight="700">
              {land.invaders.explorer}
            </text>
          </g>
        )}
        {land.invaders.town > 0 && (
          <g transform="translate(26 0)">
            <TownIcon size={15} />
            <text x="13" y="11" fontSize="10" fill="#fff" fontWeight="700">
              {land.invaders.town}
            </text>
          </g>
        )}
        {land.invaders.city > 0 && (
          <g transform="translate(54 0)">
            <CityIcon size={17} />
            <text x="15" y="11" fontSize="10" fill="#fff" fontWeight="700">
              {land.invaders.city}
            </text>
          </g>
        )}
      </g>
      {/* Dahan */}
      {land.dahan > 0 && (
        <g transform={`translate(${x + TILE - 34} ${y + TILE - 30})`}>
          <DahanIcon size={17} />
          <text x="14" y="12" fontSize="11" fill="#ffe6b0" fontWeight="700">
            {land.dahan}
          </text>
        </g>
      )}
      {/* Blight */}
      {land.blight > 0 && (
        <g transform={`translate(${x + TILE - 22} ${y + 30})`}>
          <BlightIcon size={16} />
          <text x="0" y="26" fontSize="10" fill="#e7a6cd" fontWeight="700" textAnchor="middle">
            {land.blight}
          </text>
        </g>
      )}
      {/* Defense */}
      {land.defense > 0 && (
        <g transform={`translate(${x + 6} ${y + 34})`}>
          <rect x="0" y="0" width="46" height="15" rx="7" fill="rgba(96,196,150,0.85)" />
          <text x="23" y="11.5" textAnchor="middle" fontSize="10" fill="#062018" fontWeight="800">
            DEF {land.defense}
          </text>
        </g>
      )}
      {/* Tokens */}
      {tokenBadges.length > 0 && (
        <g transform={`translate(${x + 8} ${y + 56})`}>
          {tokenBadges.map((m, i) => (
            <g key={`${m.kind}-${i}`} transform={`translate(${i * 30} 0)`}>
              <rect width="27" height="14" rx="7" fill="rgba(10,16,22,0.65)" stroke="rgba(255,255,255,0.22)" />
              <text x="13.5" y="10.5" textAnchor="middle" fontSize="8.5" fill="#d9e6ef">
                {m.kind.slice(0, 4)} {m.amount}
              </text>
            </g>
          ))}
        </g>
      )}
      {/* Presence */}
      <g transform={`translate(${x + 8} ${y + TILE - 12})`}>
        {land.presence.map((spiritId, i) => {
          const spirit = state.spirits.find((s) => s.id === spiritId);
          const def = spirit ? SPIRIT_BY_ID[spirit.spiritId] : undefined;
          return (
            <circle
              key={spiritId}
              cx={6 + i * 13}
              cy={0}
              r={5}
              fill={def?.color ?? '#fff'}
              stroke="rgba(0,0,0,0.5)"
              strokeWidth="1"
            />
          );
        })}
      </g>
    </g>
  );
}
