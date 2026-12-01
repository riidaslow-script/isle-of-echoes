import { GameState, PowerCardDef, SpiritState, GrowthOption } from './types';
import { GameAction } from './actions';
import { cardTargetLands, growthRangeFor } from './actions';
import { activeSpirit, cardDefOf, cardsPlayable, defOfSpirit, energyIncome, elementsInPlay, getPower, growthOptionsFor, innatesFor, meetsThreshold, targetableLands } from './selectors';
import { landThreat } from './board';
import { INVADER_DAMAGE } from './constants';

/** Ranks a land by how much danger it represents. */
function threatOf(state: GameState, landId: number): number {
  return landThreat(state.lands[landId]);
}

function bestLandFor(state: GameState, spirit: SpiritState, card: PowerCardDef): number | null {
  const legal = cardTargetLands(state, spirit, card.id);
  if (legal.length === 0) return null;
  const scored = legal.map((id) => {
    const land = state.lands[id];
    let score = 0;
    for (const effect of card.effects) {
      switch (effect.kind) {
        case 'damage':
        case 'damage-per':
          score += (land.invaders.explorer + land.invaders.town * 2 + land.invaders.city * 3) * 2;
          break;
        case 'destroy':
          score += land.invaders.town * 6 + land.invaders.city * 8 + land.invaders.explorer * 2;
          break;
        case 'defend':
          score += (land.invaders.explorer + land.invaders.town * 2 + land.invaders.city * 3) * 1.5;
          break;
        case 'fear':
          score += 4;
          break;
        case 'push':
        case 'gather':
          score += (land.invaders.explorer + land.invaders.town * 2 + land.invaders.city * 3) * 0.8;
          break;
        case 'remove-blight':
          score += land.blight * 6;
          break;
        case 'add-blight':
          score -= land.blight > 0 ? 12 : 4;
          break;
        case 'protect-dahan':
          score += land.dahan * 4 + land.invaders.town * 4;
          break;
        case 'heal-dahan':
          score += land.dahan === 0 ? 2 : 0;
          break;
        case 'add-presence':
          score += land.presence.includes(spirit.id) ? 0 : 8;
          break;
        default:
          score += 1;
          break;
      }
    }
    if (land.presence.includes(spirit.id)) score += 2;
    if (land.blight > 0) score -= 3;
    return { id, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].score > 0 ? scored[0].id : legal[0];
}

function growthScore(state: GameState, spirit: SpiritState, option: GrowthOption): number {
  let score = 0;
  const income = energyIncome(spirit);
  const plays = cardsPlayable(spirit);
  const presenceOnIsland = state.lands.filter((l) => l.presence.includes(spirit.id)).length;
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
        score += effect.count * (presenceOnIsland < 4 ? 7 : 4.5);
        break;
      case 'gain-power-card':
        score += affordableCards < plays ? 5 : 3;
        break;
      case 'reclaim-all':
        score += spirit.discard.length * 2.2;
        break;
      case 'reclaim-one':
        score += spirit.discard.length > 0 ? 2.5 : 0;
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
  const scored = candidates.map(({ id, card }) => {
    const land = bestLandFor(state, spirit, card as PowerCardDef);
    const landScore = land !== null ? threatOf(state, land) : 0;
    const value = landScore - (card as PowerCardDef).cost * 1.2 + ((card as PowerCardDef).major ? 6 : 2);
    return { id, card: card as PowerCardDef, land, value };
  });
  scored.sort((a, b) => b.value - a.value);
  const best = scored[0];
  if (best.value <= 0) return null;
  return { type: 'play-card', cardId: best.id, landId: best.land ?? undefined };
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
