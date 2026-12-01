import { GameState, Land, LandType } from './types';
import { INVADER_CARDS, FEAR_CARDS, BLIGHT_CARDS } from './data/fear';
import { getAdversary } from './data/adversaries';
import { addLog, addInvaderPiece } from './setup';
import { addBlight, addInvader, damageLand, gainFear, hasModifier, pushInvaders } from './effects';
import { BLIGHT_DAMAGE_THRESHOLD, DAHAN_ATTACK, DAHAN_HEALTH, INVADER_DAMAGE } from './constants';
import { terrorLevelFor } from './selectors';

export function invaderCardById(id: string | null) {
  if (!id) return null;
  return INVADER_CARDS.find((c) => c.id === id) ?? null;
}

export function adversaryEffects(state: GameState) {
  const adversary = getAdversary(state.config.adversaryId ?? 'none');
  return adversary.levels.find((l) => l.level === state.config.adversaryLevel)?.effects ?? {};
}

/** Matches a land against an invader card's terrain and coastal requirements. */
export function landMatches(land: Land, terrains: LandType[], coastalOnly?: boolean): boolean {
  if (!terrains.includes(land.type)) return false;
  if (coastalOnly && !land.coastal) return false;
  return true;
}

/**
 * The invader board resolves Ravage first, then Build, then Explore; afterwards
 * the cards slide down (Build becomes Ravage, Explore becomes Build).
 */
export function slideInvaderSlots(state: GameState): void {
  state.invaderRavageSlot = state.invaderBuildSlot;
  state.invaderBuildSlot = state.invaderExploreSlot;
  state.invaderExploreSlot = null;
}

export function resolveRavage(state: GameState): void {
  const card = invaderCardById(state.invaderRavageSlot);
  const ravaged = state.invaderRavageSlot;
  if (!card) {
    addLog(state, 'No land is ravaged this round.', 'info');
    return;
  }
  const effects = adversaryEffects(state);
  for (const land of state.lands) {
    if (!landMatches(land, card.terrains, card.coastalOnly)) continue;
    if (hasModifier(land, 'isolated')) continue;
    if (state.turnFlags[`skipRavage:${land.id}`]) {
      addLog(state, `Ravage is skipped in land ${land.number}.`, 'good');
      continue;
    }
    const inv = land.invaders;
    if (inv.explorer + inv.town + inv.city === 0) continue;
    let attack =
      inv.explorer * INVADER_DAMAGE.explorer + inv.town * INVADER_DAMAGE.town + inv.city * INVADER_DAMAGE.city;
    if (land.blight > 0) attack += effects.ravageExtraDamage ?? 0;
    const defense = land.defense;
    const damage = Math.max(0, attack - defense);
    const protectedDahan = Boolean(state.turnFlags[`protectDahan:${land.id}`]);
    let dahanLost = 0;
    let landDamage = 0;
    if (damage > 0) {
      if (!protectedDahan) {
        // Damage spills onto the Dahan first: each absorbs 2 damage before falling.
        const absorbable = Math.floor(damage / DAHAN_HEALTH);
        dahanLost = Math.min(land.dahan, absorbable);
        land.dahan -= dahanLost;
        state.stats.dahanLost += dahanLost;
        landDamage = damage - dahanLost * DAHAN_HEALTH;
      } else {
        landDamage = damage;
      }
      if (landDamage >= BLIGHT_DAMAGE_THRESHOLD) {
        const overflow = addBlight(state, land.id, 1);
        if (overflow) {
          state.winner = { victory: false, reason: 'The blight pool is spent — the island cannot take any more.' };
        }
      }
    }
    if (land.dahan > 0) {
      const beasts = land.modifiers.filter((m) => m.kind === 'beast').reduce((s, m) => s + m.amount, 0);
      const counter = land.dahan * DAHAN_ATTACK + beasts * 2;
      damageLand(state, land.id, counter, undefined, 'invaders');
      addLog(state, `Dahan strike back in land ${land.number} for ${counter} damage.`, 'good');
    }
    state.stats.ravagesSurvived += 1;
    addLog(
      state,
      `Ravage in land ${land.number}: ${attack} attack${defense ? ` vs Defend ${defense}` : ''} → ${damage} damage, ${dahanLost} Dahan lost, ${landDamage >= BLIGHT_DAMAGE_THRESHOLD ? 1 : 0} Blight.`,
      'danger',
    );
  }
  // The ravaged card leaves play after it resolves.
  if (ravaged) state.invaderDiscard.push(ravaged);
  state.invaderRavageSlot = null;
}

export function resolveBuild(state: GameState): void {
  const card = invaderCardById(state.invaderBuildSlot);
  if (!card) {
    addLog(state, 'No invader card is building this round.', 'info');
    return;
  }
  const effects = adversaryEffects(state);
  let builtTowns = 0;
  let builtCities = 0;
  for (const land of state.lands) {
    if (!landMatches(land, card.terrains, card.coastalOnly)) continue;
    if (hasModifier(land, 'isolated')) continue;
    if (state.turnFlags[`skipBuild:${land.id}`]) {
      addLog(state, `Build is skipped in land ${land.number}.`, 'good');
      continue;
    }
    const disease = land.modifiers.find((m) => m.kind === 'disease' && m.amount > 0);
    if (disease) {
      disease.amount -= 1;
      addLog(state, `Disease stops the build in land ${land.number}.`, 'good');
      continue;
    }
    const invaders = land.invaders;
    if (invaders.explorer + invaders.town + invaders.city === 0) continue;
    if (invaders.town + invaders.city === 0) {
      if (addInvader(state, land, 'town')) builtTowns++;
      for (let i = 0; i < (effects.extraTownOnBuild ?? 0); i++) {
        if (addInvader(state, land, 'town')) builtTowns++;
      }
    } else {
      if (invaders.city > 0) continue;
      if (addInvader(state, land, 'city')) builtCities++;
      for (let i = 0; i < (effects.extraCityOnBuild ?? 0); i++) {
        if (addInvader(state, land, 'city')) builtCities++;
      }
    }
  }
  addLog(
    state,
    `Invaders build ${builtTowns} town${builtTowns === 1 ? '' : 's'} and ${builtCities} city${builtCities === 1 ? '' : 's'}.`,
    'danger',
  );
}

export function resolveExplore(state: GameState): void {
  if (state.invaderDeck.length === 0) {
    addLog(state, 'The invader deck is empty and a new card is required. The island is overrun.', 'danger');
    state.winner = { victory: false, reason: 'The invader deck ran out.' };
    return;
  }
  const cardId = state.invaderDeck.shift() as string;
  state.invaderExploreSlot = cardId;
  const card = invaderCardById(cardId);
  if (!card) return;
  const effects = adversaryEffects(state);
  let added = 0;
  const targets: Land[] = [];
  for (const land of state.lands) {
    if (!landMatches(land, card.terrains, card.coastalOnly)) continue;
    if (hasModifier(land, 'isolated')) continue;
    const wilds = land.modifiers.find((m) => m.kind === 'wilds' && m.amount > 0);
    if (wilds) {
      addLog(state, `Wilds keep the invaders out of land ${land.number}.`, 'good');
      continue;
    }
    const adjacentBuilding = land.adjacent.some(
      (id) => state.lands[id].invaders.town + state.lands[id].invaders.city > 0,
    );
    // Invaders arrive by sea (coastal) or along roads from a Town/City.
    if (land.coastal || adjacentBuilding) targets.push(land);
  }
  const extra = (effects.extraExplorersOnExplore ?? 0) + (state.config.difficulty === 'nightmare' ? 1 : 0);
  for (const land of targets) {
    for (let i = 0; i < 1 + extra; i++) {
      if (addInvader(state, land, 'explorer')) added++;
    }
  }
  addLog(
    state,
    `Invaders explore the ${card.terrains.join(' and ')}${card.coastalOnly ? ' coast' : ''}: ${added} explorer${added === 1 ? '' : 's'} land${targets.length === 1 ? 's' : ''}.`,
    'danger',
  );
  state.turnFlags.lastExploredCard = cardId;
  slideInvaderSlots(state);
}

export function resolveEscalate(state: GameState): void {
  const card = invaderCardById(state.turnFlags.lastExploredCard ? String(state.turnFlags.lastExploredCard) : null);
  const effects = adversaryEffects(state);
  if (card?.escalate) addLog(state, `Escalation: ${card.escalate}`, 'danger');
  if (effects.escalation === 'add-town') {
    const target = state.lands
      .filter((l) => l.invaders.explorer + l.invaders.town + l.invaders.city > 0)
      .sort((a, b) => b.invaders.explorer - a.invaders.explorer)[0];
    if (target) {
      addInvader(state, target, 'town');
      addLog(state, `The adversary establishes a Town in land ${target.number}.`, 'danger');
    }
  } else if (effects.escalation === 'add-explorer') {
    for (const land of state.lands.filter((l) => l.invaders.explorer + l.invaders.town + l.invaders.city > 0)) {
      addInvader(state, land, 'explorer');
    }
    addLog(state, 'The adversary floods every occupied land with Explorers.', 'danger');
  } else if (effects.escalation === 'add-blight') {
    const target = state.lands
      .filter((l) => l.invaders.town + l.invaders.city > 0)
      .sort((a, b) => a.blight - b.blight)[0];
    if (target) {
      addBlight(state, target.id, 1);
      addLog(state, `The adversary poisons land ${target.number}.`, 'danger');
    }
  }
}

/** Ongoing effect of a revealed blight card, applied each Invader Phase. */
export function applyBlightCardUpkeep(state: GameState): void {
  if (!state.blightCardRevealed) return;
  const card = BLIGHT_CARDS.find((c) => c.id === state.blightCardId);
  if (!card) return;
  if (card.id === 'blight-1') {
    for (const spirit of state.spirits) {
      const land = state.lands.find((l) => l.presence.includes(spirit.id));
      if (land) {
        land.presence = land.presence.filter((id) => id !== spirit.id);
        spirit.presenceSupply += 1;
        addLog(state, `Downward Spiral: ${spirit.name} loses presence in land ${land.number}.`, 'danger');
      }
    }
  } else if (card.id === 'blight-2') {
    for (const spirit of state.spirits) {
      if (spirit.hand.length > 0) {
        const forgotten = spirit.hand.pop() as string;
        spirit.forgotten.push(forgotten);
        addLog(state, `Memory Fades: ${spirit.name} forgets a power.`, 'danger');
      }
    }
  } else if (card.id === 'blight-3') {
    const target = state.lands.filter((l) => l.presence.length > 0)[0];
    if (target) {
      addInvader(state, target, 'explorer');
      addLog(state, `An explorer wanders into land ${target.number}.`, 'danger');
    }
  }
}

export function resolveFearStep(state: GameState): void {
  const needed = state.fearNeeded;
  if (state.fear < needed) {
    addLog(state, `Fear ${state.fear}/${needed} — the invaders are still confident.`, 'info');
    return;
  }
  state.fear -= needed;
  state.fearCardsEarned += 1;
  state.terrorLevel = terrorLevelFor(state);
  const cardId = state.fearDeck.shift();
  if (!cardId) {
    addLog(state, 'No fear cards remain in the deck.', 'info');
    return;
  }
  state.fearDiscard.push(cardId);
  const card = FEAR_CARDS.find((c) => c.id === cardId);
  if (!card) return;
  addLog(state, `Terror takes hold: ${card.name} (Terror Level ${state.terrorLevel}).`, 'fear');
  for (const tier of card.tiers) {
    if (tier.terrorLevel > state.terrorLevel) continue;
    addLog(state, `${card.name}: ${tier.text}`, 'fear');
    for (const effect of tier.effects) applyFearEffect(state, effect);
  }
  if (state.fearDeck.length === 0) {
    state.winner = {
      victory: true,
      reason: 'Every fear card has been resolved — the invaders flee the island in terror.',
      terrorLevel: 4,
    };
    addLog(state, 'Fear Victory! The invaders abandon the island.', 'good');
  }
}

function scopeLands(state: GameState, scope: string): Land[] {
  switch (scope) {
    case 'presence':
      return state.lands.filter((l) => l.presence.length > 0);
    case 'dahan-lands':
      return state.lands.filter((l) => l.dahan > 0);
    case 'invader-lands':
      return state.lands.filter((l) => l.invaders.explorer + l.invaders.town + l.invaders.city > 0);
    default:
      return state.lands;
  }
}

function applyFearEffect(state: GameState, effect: import('./data/fear').FearEffect): void {
  if (effect.kind === 'energy') {
    for (const spirit of state.spirits) spirit.energy += effect.amount;
    return;
  }
  if (effect.kind === 'fear') {
    gainFear(state, effect.amount);
    return;
  }
  for (const land of scopeLands(state, effect.scope)) {
    switch (effect.kind) {
      case 'push': {
        pushInvaders(state, land.id, effect.what, effect.count, 1);
        break;
      }
      case 'skip-build':
        state.turnFlags[`skipBuild:${land.id}`] = true;
        break;
      case 'destroy': {
        const kind = effect.what === 'explorers' ? 'explorer' : 'town';
        const amount = Math.min(effect.count, land.invaders[kind]);
        if (amount > 0) {
          land.invaders[kind] -= amount;
          state.invadersRemaining[kind] += amount;
          state.stats.invadersDestroyed += amount;
          if (kind === 'town') gainFear(state, amount);
        }
        break;
      }
      case 'defend':
        land.defense += effect.amount;
        break;
      case 'remove-blight':
        if (land.blight > 0) {
          land.blight -= 1;
          state.blight = Math.max(0, state.blight - 1);
          state.blightPool += 1;
        }
        break;
      case 'damage':
        damageLand(state, land.id, effect.amount, undefined, 'invaders');
        break;
      default:
        break;
    }
  }
}

export { addInvaderPiece };
