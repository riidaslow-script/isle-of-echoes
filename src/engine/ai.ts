import { GameState, PowerCardDef, SpiritState, GrowthOption } from './types';
import { GameAction } from './actions';
import { cardTargetLands, growthRangeFor } from './actions';
import { activeSpirit, cardDefOf, cardsPlayable, defOfSpirit, energyIncome, elementsInPlay, getPower, growthOptionsFor, innatesFor, meetsThreshold, targetableLands } from './selectors';
import { landThreat } from './board';
import { invaderCardById } from './invader';
import { INVADER_DAMAGE } from './constants';

/** Ranks a land by how much danger it represents. */
function threatOf(state: GameState, landId: number): number {
  const land = state.lands[landId];
  return landThreat(land) + ravagePressure(state, land) * 1.4;
}

/** Damage the land would take from the card currently sitting in the Ravage slot. */
function ravagePressure(state: GameState, land: import('./types').Land): number {
  const card = invaderCardById(state.invaderRavageSlot);
  if (!card) return 0;
  if (!card.terrains.includes(land.type)) return 0;
  if (card.coastalOnly && !land.coastal) return 0;
  if (land.modifiers.some((m) => m.kind === 'isolated')) return 0;
  const attack = land.invaders.explorer + land.invaders.town * 2 + land.invaders.city * 3;
  return Math.max(0, attack - land.defense);
}

function bestLandFor(state: GameState, spirit: SpiritState, card: PowerCardDef): number | null {
  const legal = cardTargetLands(state, spirit, card.id);
  if (legal.length === 0) return null;
  const scored = legal.map((id) => ({ id, score: evaluatePlay(state, spirit, card, id) }));
  scored.sort((a, b) => b.score - a.score);
  return scored[0].score > 0 ? scored[0].id : legal[0];
}

/**
 * Scores a (card, land) pair for a cooperative spirit: preventing blight from a
 * pending Ravage is worth far more than an opportunistic kill.
 */
export function evaluatePlay(state: GameState, spirit: SpiritState, card: PowerCardDef, landId: number): number {
  const land = state.lands[landId];
  const attack = land.invaders.explorer + land.invaders.town * 2 + land.invaders.city * 3;
  const pressure = ravagePressure(state, land);
  const health = land.invaders.explorer + land.invaders.town * 2 + land.invaders.city * 3;
  const fearPerDestroy = land.invaders.city * 1.6 + land.invaders.town * 0.7;
  let score = 0;
  for (const effect of card.effects) {
    switch (effect.kind) {
      case 'damage':
      case 'damage-per': {
        let amount = effect.kind === 'damage' ? effect.amount : 0;
        if (effect.kind === 'damage-per') {
          if (effect.per === 'towns') amount = land.invaders.town * effect.amount;
          if (effect.per === 'cities') amount = land.invaders.city * effect.amount;
          if (effect.per === 'explorers') amount = land.invaders.explorer * effect.amount;
          if (effect.per === 'dahan-in-land') amount = land.dahan * effect.amount;
        }
        const effective = Math.min(amount, health);
        score += effective * 2.2 + fearPerDestroy * 0.6;
        // Damage that removes ravaging invaders also protects the land.
        if (pressure > 0) score += Math.min(effective, pressure) * 1.6;
        break;
      }
      case 'destroy': {
        const target =
          effect.what === 'cities'
            ? land.invaders.city
            : effect.what === 'towns'
              ? land.invaders.town
              : effect.what === 'explorers'
                ? land.invaders.explorer
                : land.invaders.town + land.invaders.city + land.invaders.explorer;
        const destroyed = Math.min(effect.count, target);
        score += destroyed * (effect.what === 'towns' ? 7 : effect.what === 'cities' ? 10 : 2.5) + destroyed * fearPerDestroy * 0.4;
        break;
      }
      case 'defend': {
        const prevented = Math.min(effect.amount, pressure);
        score += prevented * 5 + (pressure >= 2 && effect.amount >= pressure ? 8 : 0);
        break;
      }
      case 'fear':
        score += effect.amount * 2.4;
        break;
      case 'push':
      case 'gather':
        score += Math.min(effect.count, attack) * 1.5 + (pressure > 0 ? 2 : 0);
        break;
      case 'remove-blight':
        score += land.blight * 6 + 2;
        break;
      case 'add-blight':
        score -= land.blight > 0 ? 14 : 6;
        break;
      case 'protect-dahan':
        score += land.dahan * 5 + (pressure > 0 ? 3 : 0);
        break;
      case 'heal-dahan':
        score += 3 + land.dahan * 0.5;
        break;
      case 'add-presence':
        score += land.presence.includes(spirit.id) ? 0 : 8;
        break;
      case 'skip-build':
      case 'skip-ravage':
      case 'isolate':
        score += pressure * 2 + 3;
        break;
      case 'add-token':
        score += 3;
        break;
      case 'energy':
        score += effect.amount * 1.5;
        break;
      case 'conditional':
        score += evaluateConditional(state, spirit, effect, landId);
        break;
      default:
        score += 1;
        break;
    }
  }
  if (land.presence.includes(spirit.id)) score += 1;
  return score - card.cost * 1.1;
}

function evaluateConditional(
  state: GameState,
  spirit: SpiritState,
  effect: import('./types').PowerEffect & { kind: 'conditional' },
  landId: number,
): number {
  const land = state.lands[landId];
  const passes =
    (effect.condition.kind === 'land-has' &&
      ((effect.condition.what === 'towns' && land.invaders.town > 0) ||
        (effect.condition.what === 'cities' && land.invaders.city > 0) ||
        (effect.condition.what === 'dahan' && land.dahan > 0) ||
        (effect.condition.what === 'blight' && land.blight > 0))) ||
    (effect.condition.kind === 'land-type' && land.type === effect.condition.type) ||
    (effect.condition.kind === 'land-is' && land.coastal === effect.condition.coastal);
  if (!passes) return 0;
  const fake: PowerCardDef = { ...({} as PowerCardDef), effects: effect.effects, cost: 0, elements: [] };
  void state;
  void spirit;
  void landId;
  return effect.effects.reduce((sum, inner) => {
    if (inner.kind === 'damage') return sum + inner.amount * 2.2;
    if (inner.kind === 'fear') return sum + inner.amount * 2;
    if (inner.kind === 'defend') return sum + inner.amount * 3;
    return sum;
  }, 0) + (fake ? 0 : 0);
}

function growthScore(state: GameState, spirit: SpiritState, option: GrowthOption): number {
  let score = 0;
  const income = energyIncome(spirit);
  const plays = cardsPlayable(spirit);
  const presenceOnIsland = state.lands.filter((l) => l.presence.includes(spirit.id)).length;
  const handSize = spirit.hand.length;
  const affordableCards = spirit.hand.filter((id) => {
    const card = cardDefOf(state, id);
    return card && card.cost <= spirit.energy + income + 2;
  }).length;
  for (const effect of option.effects) {
    switch (effect.kind) {
      case 'gain-energy':
        score += effect.amount * 1.6 + (spirit.energy < 2 ? 3 : 0);
        break;
      case 'place-presence':
        if (spirit.presenceSupply <= 0) break;
        score += effect.count * (presenceOnIsland < 4 ? 8 : presenceOnIsland < 6 ? 5 : 2.5);
        break;
      case 'gain-power-card':
        score += affordableCards < plays ? 5 : 3;
        break;
      case 'reclaim-all':
        score += spirit.discard.length * (handSize <= 1 ? 7 : 2.4);
        break;
      case 'reclaim-one':
        score += spirit.discard.length > 0 ? (handSize <= 1 ? 4.5 : 2) : 0;
        break;
      case 'fear':
        score += effect.amount * 1.2;
        break;
      case 'push-dahan':
        score += 2;
        break;
      case 'damage':
        score += effect.amount * 2;
        break;
      case 'defend':
        score += 1.5;
        break;
      case 'remove-blight':
        score += state.blight > 0 ? 3 : 0;
        break;
      default:
        break;
    }
  }
  return score;
}

function chooseGrowth(state: GameState, spirit: SpiritState): GameAction | null {
  const options = growthOptionsFor(spirit).filter((o) => {
    if (o.effects.some((e) => e.kind === 'place-presence')) {
      return spirit.presenceSupply > 0 && targetableLands(state, spirit, growthRangeFor({ ...spirit, growthChoice: o.id })).length > 0;
    }
    return true;
  });
  if (options.length === 0) return null;
  const scored = options.map((o) => ({ o, score: growthScore(state, spirit, o) }));
  scored.sort((a, b) => b.score - a.score);
  return { type: 'choose-growth', optionId: scored[0].o.id };
}

function choosePresenceLand(state: GameState, spirit: SpiritState): GameAction | null {
  const range = growthRangeFor(spirit);
  const legal = targetableLands(state, spirit, range === 0 ? 1 : range).filter(
    (id) => !state.lands[id].presence.includes(spirit.id),
  );
  if (legal.length === 0) return null;
  const scored = legal.map((id) => {
    const land = state.lands[id];
    let score = threatOf(state, id) * 0.6 + (land.coastal ? 1 : 0) + (land.presence.length ? -1.5 : 1);
    if (land.type === 'mountain' || land.type === 'jungle') score += 0.5;
    return { id, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const track = spirit.energyTrackProgress <= spirit.cardTrackProgress ? 'energy' : 'card';
  const def = defOfSpirit(spirit);
  const useEnergy = spirit.energyTrackProgress < def.tracks.energy.length;
  const useCard = spirit.cardTrackProgress < def.tracks.cardPlay.length;
  return {
    type: 'place-presence',
    landId: scored[0].id,
    track: useEnergy && (!useCard || track === 'energy') ? 'energy' : 'card',
  };
}

function chooseCard(state: GameState, spirit: SpiritState): GameAction | null {
  const played = state.cardsPlayedThisTurn[spirit.id]?.length ?? 0;
  if (played >= cardsPlayable(spirit)) return null;
  const phaseSpeed = state.phase === 'fast-powers' ? 'fast' : 'slow';
  const candidates = spirit.hand
    .map((id) => ({ id, card: cardDefOf(state, id) }))
    .filter((c) => c.card && c.card.speed === phaseSpeed && c.card.cost <= spirit.energy);
  if (candidates.length === 0) return null;
  const scored = candidates
    .map(({ id, card }) => {
      const def = card as PowerCardDef;
      const legal = cardTargetLands(state, spirit, def.id);
      const best = legal.reduce(
        (acc, landId) => {
          const score = evaluatePlay(state, spirit, def, landId);
          return score > acc.score ? { landId, score } : acc;
        },
        { landId: legal[0], score: -Infinity },
      );
      return { id, land: best.landId, value: best.score };
    })
    .sort((a, b) => b.value - a.value);
  const pick = scored[0];
  if (!pick || pick.value <= 0) return null;
  return { type: 'play-card', cardId: pick.id, landId: pick.land };
}

function chooseInnate(state: GameState, spirit: SpiritState): GameAction | null {
  const phaseSpeed = state.phase === 'fast-powers' ? 'fast' : 'slow';
  const counts = elementsInPlay(state, spirit);
  for (const innate of innatesFor(spirit)) {
    if (innate.speed !== phaseSpeed) continue;
    if (state.turnFlags[`innate:${spirit.id}:${innate.id}`]) continue;
    const met = innate.levels.filter((lvl) => meetsThreshold(counts, lvl.elements));
    if (met.length === 0) continue;
    const legal = targetableLands(state, spirit, innate.range);
    if (legal.length === 0) continue;
    const best = legal.map((id) => ({ id, s: threatOf(state, id) })).sort((a, b) => b.s - a.s)[0];
    return { type: 'trigger-innate', innateId: innate.id, landId: best.id };
  }
  return null;
}

function choosePendingChoice(state: GameState): GameAction | null {
  const choice = state.pendingChoices[0];
  if (!choice) return null;
  const spirit = state.spirits.find((s) => s.id === choice.spiritId);
  if (!spirit) return null;
  if (choice.kind === 'gain-power-card') {
    const scored = choice.options
      .map((defId) => {
        const def = getPower(defId);
        if (!def) return { defId, score: -100 };
        let score = 6 - def.cost;
        const dmg = def.effects.reduce((sum, e) => (e.kind === 'damage' ? sum + e.amount : e.kind === 'damage-per' ? sum + e.amount * 2 : sum), 0);
        score += dmg * 1.2;
        score += def.effects.filter((e) => e.kind === 'fear').length * 2;
        score += def.effects.filter((e) => e.kind === 'defend').length * 1.5;
        if (def.cost > spirit.energy + energyIncome(spirit)) score -= 3;
        return { defId, score };
      })
      .sort((a, b) => b.score - a.score);
    return { type: 'resolve-choice', optionId: scored[0].defId };
  }
  if (choice.kind === 'forget-power') {
    const scored = choice.options
      .map((id) => {
        const card = cardDefOf(state, id);
        const cost = card?.cost ?? 0;
        const score = 10 - cost;
        return { id, score };
      })
      .sort((a, b) => b.score - a.score);
    return { type: 'resolve-choice', optionId: scored[0].id };
  }
  return { type: 'resolve-choice', optionId: choice.options[0] };
}

/** Computes the next action an AI spirit would take, or null when it is the human's turn. */
export function nextAiAction(state: GameState): GameAction | null {
  if (state.winner) return null;
  if (state.pendingChoices.length > 0) {
    const choice = state.pendingChoices[0];
    const owner = state.spirits.find((s) => s.id === choice.spiritId);
    if (owner?.isAi) return choosePendingChoice(state);
    return null;
  }
  const spirit = activeSpirit(state);
  if (!spirit) return null;
  if (!spirit.isAi) return null;

  if (state.phase === 'spirit') {
    if (!spirit.growthChoice) return chooseGrowth(state, spirit) ?? { type: 'advance' };
    if (spirit.growthPending > 0) return choosePresenceLand(state, spirit) ?? { type: 'advance' };
    return { type: 'advance' };
  }
  if (state.phase === 'fast-powers' || state.phase === 'slow-powers') {
    const innate = chooseInnate(state, spirit);
    if (innate) return innate;
    const card = chooseCard(state, spirit);
    if (card) return card;
    return { type: 'end-power-phase' };
  }
  return { type: 'advance' };
}

/** True when the game is waiting on a human decision. */
export function requiresHumanInput(state: GameState): boolean {
  if (state.winner) return false;
  if (state.pendingChoices.length > 0) {
    const choice = state.pendingChoices[0];
    const owner = state.spirits.find((s) => s.id === choice.spiritId);
    return !owner?.isAi;
  }
  const spirit = activeSpirit(state);
  if (!spirit) return false;
  return !spirit.isAi;
}

export { INVADER_DAMAGE };
