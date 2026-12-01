import { Land, LandType, LAND_TYPES } from './types';
import { RngState, hashSeed, shuffle } from './rng';

/**
 * Island shapes per player count. `X` is land, `.` is open ocean.
 * Land counts match the "one board per spirit" feel of the source game:
 * 8 lands for 1 spirit, 16 for 2, 24 for 3, 32 for 4.
 */
export const ISLAND_SHAPES: Record<number, string[]> = {
  1: ['▲ ▲ ▲', '▲ · ▲', '▲ ▲ ▲'],
  2: ['· ▲ ▲ ▲ ·', '▲ ▲ ▲ ▲ ▲', '▲ ▲ ▲ ▲ ▲', '· ▲ ▲ ▲ ·'],
  3: ['· ▲ ▲ ▲ ▲ ·', '▲ ▲ ▲ ▲ ▲ ▲', '▲ ▲ ▲ ▲ ▲ ▲', '· ▲ ▲ ▲ ▲ ·'],
  4: ['· · ▲ ▲ ▲ ▲ · ·', '▲ ▲ ▲ ▲ ▲ ▲ ▲ ▲', '▲ ▲ ▲ ▲ ▲ ▲ ▲ ▲', '▲ ▲ ▲ ▲ ▲ ▲ ▲ ▲', '· · ▲ ▲ ▲ ▲ · ·'],
};

export function shapeCells(playerCount: number): { r: number; c: number }[] {
  const shape = ISLAND_SHAPES[playerCount] ?? ISLAND_SHAPES[1];
  const cells: { r: number; c: number }[] = [];
  shape.forEach((row, r) => {
    row.split(' ').forEach((ch, c) => {
      if (ch === '▲') cells.push({ r, c });
    });
  });
  return cells;
}

export function buildIsland(playerCount: number, seed: string): { lands: Land[]; rng: RngState } {
  const cells = shapeCells(playerCount);
  const keyOf = (r: number, c: number) => `${r},${c}`;
  const index = new Map<string, number>();
  cells.forEach((cell, i) => index.set(keyOf(cell.r, cell.c), i));

  let rng = hashSeed(`${seed}:island`);
  const typeOrder: LandType[] = [];
  const base = Math.floor(cells.length / 4);
  const remainder = cells.length - base * 4;
  LAND_TYPES.forEach((t, i) => {
    for (let k = 0; k < base + (i < remainder ? 1 : 0); k++) typeOrder.push(t);
  });
  const shuffled = shuffle(typeOrder, rng);
  rng = shuffled.state;

  const dirs = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];

  const lands: Land[] = cells.map((cell, i) => {
    const adjacent: number[] = [];
    for (const [dr, dc] of dirs) {
      const nb = index.get(keyOf(cell.r + dr, cell.c + dc));
      if (nb !== undefined) adjacent.push(nb);
    }
    const coastal = adjacent.length < 4;
    return {
      id: i,
      number: i + 1,
      type: shuffled.items[i],
      coastal,
      adjacent,
      invaders: { explorer: 0, town: 0, city: 0 },
      dahan: 0,
      blight: 0,
      presence: [],
      defense: 0,
      modifiers: [],
    };
  });

  return { lands, rng };
}

/** Breadth-first distance between lands (unused land = 1 step). */
export function landDistance(lands: Land[], from: number[], to: number): number {
  if (from.includes(to)) return 0;
  const dist = new Map<number, number>();
  const queue: number[] = [];
  for (const f of from) {
    dist.set(f, 0);
    queue.push(f);
  }
  while (queue.length) {
    const cur = queue.shift() as number;
    const d = dist.get(cur) as number;
    if (cur === to) return d;
    for (const nb of lands[cur].adjacent) {
      if (!dist.has(nb)) {
        dist.set(nb, d + 1);
        queue.push(nb);
      }
    }
  }
  return Infinity;
}

export function landsWithinRange(lands: Land[], from: number[], range: number): number[] {
  if (range === Infinity) return lands.map((l) => l.id);
  const out: number[] = [];
  for (const land of lands) {
    if (landDistance(lands, from, land.id) <= range) out.push(land.id);
  }
  return out;
}

export function landsOfType(lands: Land[], type: LandType): Land[] {
  return lands.filter((l) => l.type === type);
}

export function coastalLands(lands: Land[]): Land[] {
  return lands.filter((l) => l.coastal);
}

export function invaderCount(land: Land): number {
  return land.invaders.explorer + land.invaders.town + land.invaders.city;
}

export function landThreat(land: Land): number {
  // Used by the AI to rank dangerous lands.
  const dmg = land.invaders.explorer + land.invaders.town * 2 + land.invaders.city * 3;
  return dmg * 2 + (land.blight > 0 ? 3 : 0) + (land.dahan > 0 ? -1 : 0) - land.defense;
}
