import { GameState, Land, LandModifier, PowerEffect, SpiritState } from './types';
import { FEAR_VALUE, INVADER_HEALTH, BLIGHT_REFILL_PER_PLAYER } from './constants';
import { addLog } from './setup';
import { landThreat } from './board';
import { addInvaderPiece } from './setup';

export function gainFear(state: GameState, amount: number, reason?: string): void {
  if (amount <= 0) return;
  state.fear += amount;
  state.fearPoolTotal += amount;
  state.stats.fearGenerated += amount;
  if (reason) addLog(state, `${reason} (+${amount} Fear)`, 'fear');
}

export interface Destroyed {
  explorer: number;
  town: number;
  city: number;
}

const emptyDestroyed = (): Destroyed => ({ explorer: 0, town: 0, city: 0 });

/**
 * Allocates damage optimally (maximising fear + invaders removed) among the
 * invaders present. Returns the invaders destroyed and any wasted damage.
 */
export function allocateDamage(land: Land, damage: number): { destroyed: Destroyed; wasted: number } {
  const counts = { ...land.invaders };
  const destroyed = emptyDestroyed();
  let remaining = damage;
  const order: ('city' | 'town' | 'explorer')[] = ['city', 'town', 'explorer'];
  while (remaining > 0) {
    const target = order.find((kind) => counts[kind] > 0 && INVADER_HEALTH[kind] <= remaining);
    if (!target) return { destroyed, wasted: remaining };
    counts[target] -= 1;
    destroyed[target] += 1;
    remaining -= INVADER_HEALTH[target];
  }
  return { destroyed, wasted: 0 };
}

export function applyDestroyedToLand(state: GameState, land: Land, destroyed: Destroyed, spiritId?: string): number {
  const totalTownCity = destroyed.town + destroyed.city;
  land.invaders.explorer -= destroyed.explorer;
  land.invaders.town -= destroyed.town;
  land.invaders.city -= destroyed.city;
  land.invaders.explorer = Math.max(0, land.invaders.explorer);
  land.invaders.town = Math.max(0, land.invaders.town);
  land.invaders.city = Math.max(0, land.invaders.city);
  state.invadersRemaining.explorer += destroyed.explorer;
  state.invadersRemaining.town += destroyed.town;
  state.invadersRemaining.city += destroyed.city;
  state.stats.invadersDestroyed += totalTownCity + destroyed.explorer;
  let fear = destroyed.town * FEAR_VALUE.town + destroyed.city * FEAR_VALUE.city;
  if (spiritId) {
    const spirit = state.spirits.find((s) => s.id === spiritId);
    if (spirit && spirit.spiritId === 'nightveil' && totalTownCity > 0) fear += 1;
  }
  if (fear > 0) gainFear(state, fear);
  return fear;
}

export function damageLand(
  state: GameState,
  landId: number,
  amount: number,
  spiritId?: string,
  mode: 'invaders' | 'towns-cities' | 'explorers' = 'invaders',
): void {
  const land = state.lands[landId];
  if (amount <= 0) return;
  let effective = amount;
  if (mode === 'towns-cities') {
    // Only towns and cities can absorb the damage.
    const saved = { ...land.invaders };
    land.invaders.explorer = 0;
    const { destroyed, wasted } = allocateDamage(land, effective);
    land.invaders = { ...saved };
    applyDestroyedToLand(state, land, destroyed, spiritId);
    effective = wasted;
    void effective;
    return;
  }
  if (mode === 'explorers') {
    const saved = { ...land.invaders };
    land.invaders.town = 0;
    land.invaders.city = 0;
    const { destroyed } = allocateDamage(land, effective);
    land.invaders = { ...saved };
    applyDestroyedToLand(state, land, destroyed, spiritId);
    return;
  }
  const { destroyed } = allocateDamage(land, effective);
  applyDestroyedToLand(state, land, destroyed, spiritId);
}

export function addBlight(state: GameState, landId: number, amount: number, depth = 0): boolean {
  let overflow = false;
  for (let i = 0; i < amount; i++) {
    if (state.blightPool <= 0) return true; // the island cannot take more blight -> defeat
    const land = state.lands[landId];
    const hadBlight = land.blight > 0;
    land.blight += 1;
    state.blight += 1;
    state.blightPool -= 1;
    state.stats.blightAdded += 1;
    if (hadBlight && depth < 1) {
      const neighbour = land.adjacent
        .map((id) => state.lands[id])
        .sort((a, b) => a.blight - b.blight || a.id - b.id)[0];
      if (neighbour) {
        addLog(state, `Blight cascades from land ${land.number} into land ${neighbour.number}.`, 'danger');
        overflow = addBlight(state, neighbour.id, 1, depth + 1) || overflow;
      }
    }
    if (state.blight >= state.blightThreshold && !state.blightCardRevealed) {
      revealBlightCard(state);
    }
  }
  return overflow;
}

export function revealBlightCard(state: GameState): void {
  state.blightCardRevealed = true;
  // The blighted side of the card holds a fresh stock of blight tokens.
  state.blightPool += BLIGHT_REFILL_PER_PLAYER * Math.max(1, state.spirits.length);
  addLog(state, 'The island is Blighted. Its wounds change the land itself.', 'danger');
}

export function removeBlight(state: GameState, landId: number, amount: number): void {
  const land = state.lands[landId];
  const removed = Math.min(land.blight, amount);
  land.blight -= removed;
  state.blight = Math.max(0, state.blight - removed);
  state.blightPool += removed;
  if (removed > 0) addLog(state, `Blight fades from land ${land.number}.`, 'good');
}

export function addModifier(land: Land, kind: LandModifier['kind'], amount: number): void {
  const existing = land.modifiers.find((m) => m.kind === kind);
  if (existing) existing.amount += amount;
  else land.modifiers.push({ kind, amount });
}

export function hasModifier(land: Land, kind: LandModifier['kind']): boolean {
  return land.modifiers.some((m) => m.kind === kind && m.amount > 0);
}

/** Moves invaders out of a land to the least threatening adjacent land. */
export function pushInvaders(
  state: GameState,
  landId: number,
  what: 'explorers' | 'towns' | 'invaders',
  count: number,
  hops: number,
): number {
  const land = state.lands[landId];
  let moved = 0;
  const kinds: ('explorer' | 'town' | 'city')[] =
    what === 'explorers' ? ['explorer'] : what === 'towns' ? ['town'] : ['explorer', 'town', 'city'];
  for (let i = 0; i < count; i++) {
    const kind = kinds.find((k) => land.invaders[k] > 0);
    if (!kind) break;
    const dest = pickDestination(state, land, hops, 'lowest');
    if (!dest) break;
    land.invaders[kind] -= 1;
    dest.invaders[kind] += 1;
    moved++;
  }
  if (moved > 0) {
    addLog(state, `Pushed ${moved} invader${moved > 1 ? 's' : ''} out of land ${land.number}.`, 'good');
  }
  return moved;
}

export function gatherInvaders(
  state: GameState,
  landId: number,
  what: 'explorers' | 'towns' | 'invaders' | 'dahan',
  count: number,
  hops: number,
): number {
  const target = state.lands[landId];
  let moved = 0;
  for (let i = 0; i < count; i++) {
    const reachable = landsWithin(state, landId, hops).filter((l) => l.id !== landId);
    const source = reachable
      .filter((l) => (what === 'dahan' ? l.dahan > 0 : invaderAmount(l, what) > 0))
      .sort((a, b) => (what === 'dahan' ? b.dahan - a.dahan : landThreat(b) - landThreat(a)))[0];
    if (!source) break;
    if (what === 'dahan') {
      source.dahan -= 1;
      target.dahan += 1;
    } else {
      const kind =
        what === 'explorers' ? 'explorer' : what === 'towns' ? 'town' : source.invaders.city > 0 ? 'city' : source.invaders.town > 0 ? 'town' : 'explorer';
      source.invaders[kind] -= 1;
      target.invaders[kind] += 1;
    }
    moved++;
  }
  if (moved > 0) addLog(state, `Gathered ${moved} toward land ${target.number}.`, 'good');
  return moved;
}

function invaderAmount(land: Land, what: 'explorers' | 'towns' | 'invaders'): number {
  if (what === 'explorers') return land.invaders.explorer;
  if (what === 'towns') return land.invaders.town;
  return land.invaders.explorer + land.invaders.town + land.invaders.city;
}

export function landsWithin(state: GameState, landId: number, hops: number): Land[] {
  const seen = new Set<number>([landId]);
  let frontier = [landId];
  for (let i = 0; i < hops; i++) {
    const next: number[] = [];
    for (const id of frontier) {
      for (const nb of state.lands[id].adjacent) {
        if (!seen.has(nb)) {
          seen.add(nb);
          next.push(nb);
        }
      }
    }
    frontier = next;
  }
  return [...seen].map((id) => state.lands[id]).filter((l) => l.id !== landId);
}

function pickDestination(state: GameState, land: Land, hops: number, mode: 'lowest' | 'highest'): Land | null {
  const options = landsWithin(state, land.id, hops).filter((l) => !hasModifier(l, 'isolated'));
  if (options.length === 0) return null;
  options.sort((a, b) => (mode === 'lowest' ? landThreat(a) - landThreat(b) : landThreat(b) - landThreat(a)));
  return options[0];
}

export function addDefense(state: GameState, landId: number, amount: number, spiritId?: string): void {
  const land = state.lands[landId];
  let value = amount;
  if (spiritId) {
    const spirit = state.spirits.find((s) => s.id === spiritId);
    if (spirit && spirit.spiritId === 'stoneheart') value += 1;
  }
  land.defense += value;
  if (spiritId) {
    land.defenseSource = [...(land.defenseSource ?? []), spiritId];
  }
  addLog(state, `Defend ${value} in land ${land.number}.`, 'good');
}

export function addPresence(state: GameState, spirit: SpiritState, landId: number, amount = 1): void {
  const land = state.lands[landId];
  for (let i = 0; i < amount; i++) {
    if (spirit.presenceSupply <= 0) break;
    if (land.presence.includes(spirit.id)) break;
    land.presence.push(spirit.id);
    spirit.presenceSupply -= 1;
    if (spirit.spiritId === 'greenroot' && land.dahan === 0) land.dahan += 1;
  }
}

export function healDahan(state: GameState, landId: number, amount = 1): void {
  const land = state.lands[landId];
  if (land.presence.length === 0 && land.dahan === 0) return;
  land.dahan += amount;
  addLog(state, `Dahan gather in land ${land.number}.`, 'good');
}

export function applyEffects(
  state: GameState,
  spirit: SpiritState | null,
  landId: number,
  effects: PowerEffect[],
  sourceLabel: string,
): void {
  const land = state.lands[landId];
  for (const effect of effects) {
    switch (effect.kind) {
      case 'damage': {
        damageLand(state, landId, effect.amount, spirit?.id, effect.targets);
        addLog(state, `${sourceLabel}: ${effect.amount} Damage in land ${land.number}.`, 'good');
        break;
      }
      case 'damage-per': {
        let amount = 0;
        if (effect.per === 'towns') amount = land.invaders.town * effect.amount;
        if (effect.per === 'cities') amount = land.invaders.city * effect.amount;
        if (effect.per === 'explorers') amount = land.invaders.explorer * effect.amount;
        if (effect.per === 'dahan-in-land') amount = land.dahan * effect.amount;
        if (amount > 0) {
          damageLand(state, landId, amount, spirit?.id, 'invaders');
          addLog(state, `${sourceLabel}: ${amount} Damage in land ${land.number}.`, 'good');
        }
        break;
      }
      case 'defend': {
        addDefense(state, landId, effect.amount, spirit?.id);
        break;
      }
      case 'push': {
        const moved = pushInvaders(state, landId, effect.what, effect.count, effect.distance);
        if (moved > 0 && spirit && spirit.spiritId === 'riverwhisper') {
          gainFear(state, 1, 'The current carries fear downstream');
        }
        break;
      }
      case 'gather': {
        gatherInvaders(state, landId, effect.what, effect.count, effect.distance);
        break;
      }
      case 'destroy': {
        const destroyed = emptyDestroyed();
        const available = { explorer: land.invaders.explorer, town: land.invaders.town, city: land.invaders.city };
        if (effect.what === 'invaders') {
          const order: ('city' | 'town' | 'explorer')[] = ['city', 'town', 'explorer'];
          let remaining = effect.count;
          while (remaining > 0) {
            const kind = order.find((k) => available[k] > 0);
            if (!kind) break;
            available[kind] -= 1;
            destroyed[kind] += 1;
            remaining -= 1;
          }
        } else {
          const kind = effect.what === 'explorers' ? 'explorer' : effect.what === 'towns' ? 'town' : 'city';
          destroyed[kind] = Math.min(effect.count, available[kind]);
        }
        applyDestroyedToLand(state, land, destroyed, spirit?.id);
        const total = destroyed.explorer + destroyed.town + destroyed.city;
        if (total > 0) addLog(state, `${sourceLabel}: destroyed ${total} invader${total > 1 ? 's' : ''} in land ${land.number}.`, 'good');
        break;
      }
      case 'fear':
        gainFear(state, effect.amount);
        break;
      case 'energy':
        if (spirit) {
          spirit.energy += effect.amount;
          addLog(state, `${sourceLabel}: gained ${effect.amount} Energy.`, 'good');
        }
        break;
      case 'gain-power-card':
        if (spirit) {
          state.turnFlags[`gainCard:${spirit.id}`] = true;
        }
        break;
      case 'add-presence':
        if (spirit) addPresence(state, spirit, landId, effect.count);
        break;
      case 'remove-blight':
        removeBlight(state, landId, effect.amount);
        break;
      case 'add-blight':
        addBlight(state, landId, effect.amount);
        break;
      case 'protect-dahan':
        state.turnFlags[`protectDahan:${landId}`] = true;
        addLog(state, `Dahan in land ${land.number} are protected from Ravage.`, 'good');
        break;
      case 'skip-ravage':
        state.turnFlags[`skipRavage:${landId}`] = true;
        addLog(state, `Land ${land.number} will not be Ravaged this turn.`, 'good');
        break;
      case 'skip-build':
        state.turnFlags[`skipBuild:${landId}`] = true;
        addLog(state, `Land ${land.number} will not be Built in this turn.`, 'good');
        break;
      case 'isolate':
        addModifier(land, 'isolated', 1);
        addLog(state, `Land ${land.number} is isolated.`, 'good');
        break;
      case 'add-token':
        addModifier(land, effect.token, effect.count);
        addLog(state, `${effect.count} ${effect.token} token in land ${land.number}.`, 'good');
        break;
      case 'heal-dahan':
        healDahan(state, landId, 1);
        break;
      case 'repeat': {
        for (let i = 0; i < effect.times; i++) applyEffects(state, spirit, landId, effect.effects, sourceLabel);
        break;
      }
      case 'conditional': {
        const cond = effect.condition;
        let pass = false;
        if (cond.kind === 'land-has') {
          pass =
            (cond.what === 'towns' && land.invaders.town > 0) ||
            (cond.what === 'cities' && land.invaders.city > 0) ||
            (cond.what === 'dahan' && land.dahan > 0) ||
            (cond.what === 'blight' && land.blight > 0);
        } else if (cond.kind === 'land-type') {
          pass = land.type === cond.type;
        } else {
          pass = land.coastal === cond.coastal;
        }
        if (pass) applyEffects(state, spirit, landId, effect.effects, sourceLabel);
        break;
      }
      default:
        break;
    }
  }
}

/** Adds an explorer/town/city respecting the remaining components. */
export function addInvader(state: GameState, land: Land, kind: 'explorer' | 'town' | 'city'): boolean {
  if (!addInvaderPiece(state, kind)) return false;
  land.invaders[kind] += 1;
  return true;
}
