import { Element, GameState, Land, PowerCardDef, SpiritDef, SpiritState, GrowthOption } from './types';
import { SPIRIT_BY_ID, INNATE_POWERS, SPIRIT_POWERS } from './data/spirits';
import { MINOR_POWERS, MAJOR_POWERS } from './data/powers';
import { FEAR_CARDS_PER_LEVEL } from './constants';
import { landsWithinRange } from './board';

export const ALL_POWERS: PowerCardDef[] = [...MINOR_POWERS, ...MAJOR_POWERS];

export const SPIRIT_UNIQUE_POWERS: Record<string, PowerCardDef> = Object.fromEntries(
  SPIRIT_POWERS.map((p) => [p.id, p]),
);

const POWER_INDEX: Record<string, PowerCardDef> = Object.fromEntries(
  [...ALL_POWERS, ...SPIRIT_POWERS].map((p) => [p.id, p]),
);

export function getPower(cardDefId: string): PowerCardDef | undefined {
  return POWER_INDEX[cardDefId];
}

export function cardDefOf(state: GameState, instanceId: string): PowerCardDef | undefined {
  const inst = state.cardInstances[instanceId];
  if (!inst) return undefined;
  return getPower(inst.defId);
}

export function defOfSpirit(spirit: SpiritState): SpiritDef {
  return SPIRIT_BY_ID[spirit.spiritId];
}

export function presenceLands(state: GameState, spiritId: string): number[] {
  return state.lands.filter((l) => l.presence.includes(spiritId)).map((l) => l.id);
}

/** Lands the spirit can reach with a given range (0 = lands with presence). */
export function targetableLands(state: GameState, spirit: SpiritState, range: number | 'any'): number[] {
  const spiritId = spirit.id;
  if (range === 'any') return state.lands.map((l) => l.id);
  const from = presenceLands(state, spiritId);
  const def = defOfSpirit(spirit);
  let lands = from.length > 0 ? landsWithinRange(state.lands, from, range) : [];
  if (def.id === 'skyspeaker') {
    const dahanLands = state.lands.filter((l) => l.dahan > 0).map((l) => l.id);
    lands = [...new Set([...lands, ...landsWithinRange(state.lands, dahanLands, range)])];
  }
  return [...new Set(lands)].sort((a, b) => a - b);
}

export function canTarget(state: GameState, spirit: SpiritState, card: PowerCardDef): number[] {
  if (card.target === 'spirit') return presenceLands(state, spirit.id);
  return targetableLands(state, spirit, card.range);
}

export function energyIncome(spirit: SpiritState): number {
  const def = defOfSpirit(spirit);
  const unlocked = def.tracks.energy.slice(0, spirit.energyTrackProgress);
  return unlocked.reduce((max, slot) => Math.max(max, slot.energy ?? 0), 0);
}

export function energyTrackSlots(spirit: SpiritState): number {
  return spirit.energyTrackProgress;
}

export function cardsPlayable(spirit: SpiritState): number {
  const def = defOfSpirit(spirit);
  const unlocked = def.tracks.cardPlay.slice(0, spirit.cardTrackProgress);
  return unlocked.reduce((max, slot) => Math.max(max, slot.cardPlay ?? 1), 1);
}

export function trackElements(spirit: SpiritState): Element[] {
  const def = defOfSpirit(spirit);
  const els: Element[] = [];
  def.tracks.energy.slice(0, spirit.energyTrackProgress).forEach((s) => s.element && els.push(s.element));
  def.tracks.cardPlay.slice(0, spirit.cardTrackProgress).forEach((s) => s.element && els.push(s.element));
  return els;
}

export function elementsInPlay(state: GameState, spirit: SpiritState): Record<Element, number> {
  const counts: Record<string, number> = {};
  for (const instanceId of spirit.played) {
    const def = cardDefOf(state, instanceId);
    def?.elements.forEach((e) => (counts[e] = (counts[e] ?? 0) + 1));
  }
  for (const el of trackElements(spirit)) counts[el] = (counts[el] ?? 0) + 1;
  for (const el of spirit.tempElements) counts[el] = (counts[el] ?? 0) + 1;
  return counts as Record<Element, number>;
}

export function meetsThreshold(counts: Record<Element, number>, required: Partial<Record<Element, number>>): boolean {
  return Object.entries(required).every(([el, need]) => (counts[el as Element] ?? 0) >= (need ?? 0));
}

export function cardCostFor(spirit: SpiritState, card: PowerCardDef, cardIndexPlayed: number): number {
  let cost = card.cost;
  if (defOfSpirit(spirit).id === 'emberstep' && cardIndexPlayed === 0) cost = Math.max(0, cost - 1);
  return cost;
}

export function canPlayCard(state: GameState, spirit: SpiritState, instanceId: string): { ok: boolean; reason?: string } {
  const card = cardDefOf(state, instanceId);
  if (!card) return { ok: false, reason: 'Unknown card' };
  if (!spirit.hand.includes(instanceId)) return { ok: false, reason: 'Not in hand' };
  const playedCount = state.cardsPlayedThisTurn[spirit.id]?.length ?? 0;
  if (playedCount >= cardsPlayable(spirit)) return { ok: false, reason: 'Card play limit reached' };
  const cost = cardCostFor(spirit, card, playedCount);
  if (spirit.energy < cost) return { ok: false, reason: 'Not enough Energy' };
  const phase = state.phase;
  if (card.speed === 'fast' && phase !== 'fast-powers') return { ok: false, reason: 'Fast powers resolve in the Fast Power phase' };
  if (card.speed === 'slow' && phase !== 'slow-powers') return { ok: false, reason: 'Slow powers resolve in the Slow Power phase' };
  return { ok: true };
}

export function growthOptionsFor(spirit: SpiritState): GrowthOption[] {
  return defOfSpirit(spirit).growth;
}

export function innatesFor(spirit: SpiritState) {
  return INNATE_POWERS.filter((i) => i.spiritId === spirit.spiritId);
}

export function activeInnateLevels(state: GameState, spirit: SpiritState) {
  const counts = elementsInPlay(state, spirit);
  return innatesFor(spirit).map((innate) => {
    const met = innate.levels.filter((lvl) => meetsThreshold(counts, lvl.elements));
    return { innate, met };
  });
}

export function townCount(state: GameState): number {
  return state.lands.reduce((sum, l) => sum + l.invaders.town, 0);
}

export function cityCount(state: GameState): number {
  return state.lands.reduce((sum, l) => sum + l.invaders.city, 0);
}

export function invaderTotal(state: GameState): number {
  return state.lands.reduce((sum, l) => sum + l.invaders.explorer + l.invaders.town + l.invaders.city, 0);
}

export function fearCardsThreshold(state: GameState, level: number): number {
  return FEAR_CARDS_PER_LEVEL * level;
}

export function terrorLevelFor(state: GameState): number {
  const earned = state.fearCardsEarned;
  if (earned >= FEAR_CARDS_PER_LEVEL * 2) return 3;
  if (earned >= FEAR_CARDS_PER_LEVEL) return 2;
  return 1;
}

export function victoryConditionMet(state: GameState): string | null {
  const towns = townCount(state);
  const cities = cityCount(state);
  const total = invaderTotal(state);
  if (total === 0) return 'Every invader is gone from the island.';
  if (state.terrorLevel >= 2 && towns === 0 && cities === 0) return 'No Towns or Cities remain, and the invaders are terrified.';
  if (state.terrorLevel >= 3 && cities === 0) return 'The last City has fallen. The invaders abandon the island.';
  return null;
}

export function landLabel(state: GameState, land: Land): string {
  return `${land.type.charAt(0).toUpperCase()}${land.type.slice(1)} ${land.number}`;
}

export function spiritById(state: GameState, spiritId: string): SpiritState | undefined {
  return state.spirits.find((s) => s.id === spiritId);
}

export function activeSpirit(state: GameState): SpiritState | undefined {
  return state.spirits[state.activeSpiritIndex];
}
