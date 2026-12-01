import { Element, LandType } from './types';

export const GAME_VERSION = 2;

export const ELEMENT_SYMBOLS: Record<Element, string> = {
  sun: 'S', moon: 'M', fire: 'F', air: 'A', water: 'W', earth: 'E', plant: 'P', animal: 'B',
};

export const ELEMENT_LABELS: Record<Element, string> = {
  sun: 'Sun',
  moon: 'Moon',
  fire: 'Fire',
  air: 'Air',
  water: 'Water',
  earth: 'Earth',
  plant: 'Plant',
  animal: 'Animal',
};

export const LAND_TYPE_LABELS: Record<LandType, string> = {
  mountain: 'Mountain',
  wetland: 'Wetland',
  sands: 'Sands',
  jungle: 'Jungle',
};

export const LAND_TYPE_COLORS: Record<LandType, { base: string; accent: string }> = {
  mountain: { base: '#6f6a63', accent: '#a9a29a' },
  wetland: { base: '#3d6b5f', accent: '#79a89a' },
  sands: { base: '#b39a62', accent: '#e0cd9a' },
  jungle: { base: '#3f6b3a', accent: '#84b178' },
};

export const INVADER_HEALTH = { explorer: 1, town: 2, city: 3 } as const;
export const INVADER_DAMAGE = { explorer: 1, town: 2, city: 3 } as const;
export const FEAR_VALUE = { explorer: 0, town: 1, city: 2 } as const;

/** Each Dahan can absorb 2 damage before being destroyed, and strikes for 2. */
export const DAHAN_HEALTH = 2;
export const DAHAN_ATTACK = 2;
/** A land that takes 2 or more damage from a Ravage gains 1 Blight. */
export const BLIGHT_DAMAGE_THRESHOLD = 2;

/** Fear needed for one Fear card = 4 x players (constant, per the base rules). */
export const FEAR_PER_PLAYER = 4;
/** Healthy Blight card holds 2 Blight per player before the island turns Blighted. */
export const BLIGHT_PER_PLAYER = 2;
/** Blighted island card holds 5 Blight per player before the island is lost. */
export const BLIGHT_REFILL_PER_PLAYER = 5;
/** Fear cards per terror level in the 15-card base fear deck. */
export const FEAR_CARDS_PER_LEVEL = 5;
export const PRESENCE_PER_SPIRIT = 12;
export const GREENROOT_PRESENCE = 14;
