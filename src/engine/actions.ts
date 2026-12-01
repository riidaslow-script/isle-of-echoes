import { GameState, SpiritState, PowerEffect, Land } from './types';
import { addLog } from './setup';
import {
  activeSpirit,
  canPlayCard,
  cardCostFor,
  cardDefOf,
  cardsPlayable,
  defOfSpirit,
  elementsInPlay,
  getPower,
  growthOptionsFor,
  meetsThreshold,
  targetableLands,
  terrorLevelFor,
  victoryConditionMet,
  innatesFor,
} from './selectors';
import { applyEffects, gainFear } from './effects';
import { applyBlightCardUpkeep, resolveBuild, resolveEscalate, resolveExplore, resolveFearStep, resolveRavage } from './invader';
import { landThreat } from './board';
import { hashSeed, shuffle } from './rng';

export type GameAction =
  | { type: 'choose-growth'; optionId: string }
  | { type: 'place-presence'; landId: number; track: 'energy' | 'card' }
  | { type: 'resolve-choice'; optionId: string }
  | { type: 'play-card'; cardId: string; landId?: number }
  | { type: 'trigger-innate'; innateId: string; landId: number }
  | { type: 'end-power-phase' }
  | { type: 'advance' };

export function clone(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

export function applyAction(state: GameState, action: GameAction): GameState {
  const s = clone(state);
  if (s.winner) return state;
  switch (action.type) {
    case 'choose-growth':
      doChooseGrowth(s, action.optionId);
      break;
    case 'place-presence':
      doPlacePresence(s, action.landId, action.track);
      break;
    case 'resolve-choice':
      doResolveChoice(s, action.optionId);
      break;
    case 'play-card':
      doPlayCard(s, action.cardId, action.landId);
      break;
    case 'trigger-innate':
      doTriggerInnate(s, action.innateId, action.landId);
      break;
    case 'end-power-phase':
      doEndPowerPhase(s);
      break;
    case 'advance':
      doAdvance(s);
      break;
    default:
      break;
  }
  checkEndConditions(s);
  return s;
}

// ---------------------------------------------------------------------------
// Growth
// ---------------------------------------------------------------------------

function doChooseGrowth(s: GameState, optionId: string): void {
  if (s.phase !== 'spirit') return;
  if (s.pendingChoices.length > 0) return;
  const spirit = activeSpirit(s);
  if (!spirit || spirit.growthChoice) return;
  const option = growthOptionsFor(spirit).find((o) => o.id === optionId);
  if (!option) return;
  spirit.growthChoice = option.id;
  applyGrowthEffects(s, spirit, option.effects);
  addLog(s, `${spirit.name} chooses growth: ${option.label}.`, 'info');
  settleGrowth(s, spirit);
  if (spirit.growthPending === 0) {
    advanceSpiritSelection(s);
  }
}

export function growthRangeFor(spirit: SpiritState): number | 'any' {
  const option = growthOptionsFor(spirit).find((o) => o.id === spirit.growthChoice);
  if (!option) return 0;
  let best: number | 'any' = 0;
  for (const effect of option.effects) {
    if (effect.kind === 'place-presence') {
      if (effect.range === 'any') return 'any';
      best = Math.max(best as number, effect.range);
    }
  }
  return best;
}

/** Lands where the spirit may still place presence during growth. */
export function legalPresenceLands(s: GameState, spirit: SpiritState): number[] {
  if (spirit.presenceSupply <= 0) return [];
  const range = growthRangeFor(spirit);
  return targetableLands(s, spirit, range === 0 ? 1 : range).filter(
    (id) => !s.lands[id].presence.includes(spirit.id),
  );
}

/** Clears pending placements when nothing can legally be placed, so turns never stall. */
function settleGrowth(s: GameState, spirit: SpiritState): void {
  if (spirit.growthPending <= 0) return;
  if (legalPresenceLands(s, spirit).length > 0) return;
  addLog(s, `${spirit.name} has no presence left to place.`, 'info');
  spirit.growthPending = 0;
  maybeFinishGrowth(s, spirit);
}

function applyGrowthEffects(s: GameState, spirit: SpiritState, effects: PowerEffect[] | import('./types').GrowthEffect[]): void {
  for (const effect of effects as import('./types').GrowthEffect[]) {
    switch (effect.kind) {
      case 'gain-energy':
        spirit.energy += effect.amount;
        addLog(s, `${spirit.name} gains ${effect.amount} Energy.`, 'good');
        break;
      case 'place-presence':
        spirit.growthPending += effect.count;
        break;
      case 'reclaim-all': {
        const cards = [...spirit.discard];
        spirit.hand.push(...cards);
        spirit.discard = [];
        if (cards.length) addLog(s, `${spirit.name} reclaims ${cards.length} card(s).`, 'good');
        break;
      }
      case 'reclaim-one':
        if (spirit.discard.length > 0) {
          s.pendingChoices.push({
            kind: 'reclaim',
            spiritId: spirit.id,
            options: [...spirit.discard],
            prompt: 'Choose a card to reclaim from your discard pile.',
            min: 1,
            max: 1,
          });
        }
        break;
      case 'gain-power-card':
        openCardGain(s, spirit, 'minor');
        break;
      case 'fear':
        gainFear(s, effect.amount, 'Growth stirs fear');
        break;
      case 'push-dahan':
        gatherDahanForGrowth(s, spirit, effect.count as number);
        break;
      case 'remove-blight': {
        const target = s.lands
          .filter((l) => l.presence.includes(spirit.id) && l.blight > 0)
          .sort((a, b) => b.blight - a.blight)[0];
        if (target) {
          target.blight -= 1;
          s.blight = Math.max(0, s.blight - 1);
          s.blightPool += 1;
          addLog(s, `${spirit.name} removes Blight from land ${target.number}.`, 'good');
        }
        break;
      }
      case 'damage': {
        const target = s.lands
          .filter((l) => l.presence.includes(spirit.id))
          .sort((a, b) => landThreat(b) - landThreat(a))[0];
        if (target) applyEffects(s, spirit, target.id, [{ kind: 'damage', amount: effect.amount, targets: effect.targets }], 'Growth');
        break;
      }
      case 'defend': {
        const target = s.lands
          .filter((l) => l.presence.includes(spirit.id))
          .sort((a, b) => landThreat(b) - landThreat(a))[0];
        if (target) applyEffects(s, spirit, target.id, [{ kind: 'defend', amount: effect.amount }], 'Growth');
        break;
      }
      default:
        break;
    }
  }
}

function gatherDahanForGrowth(s: GameState, spirit: SpiritState, count: number): void {
  const targets = s.lands.filter((l) => l.presence.includes(spirit.id)).sort((a, b) => landThreat(b) - landThreat(a));
  const target = targets[0];
  if (!target) return;
  let moved = 0;
  for (let i = 0; i < count; i++) {
    const source = s.lands.filter((l) => l.adjacent.includes(target.id) && l.dahan > 0).sort((a, b) => b.dahan - a.dahan)[0];
    if (!source) break;
    source.dahan -= 1;
    target.dahan += 1;
    moved++;
  }
  if (moved) addLog(s, `${spirit.name} gathers ${moved} Dahan to land ${target.number}.`, 'good');
}

function doPlacePresence(s: GameState, landId: number, track: 'energy' | 'card'): void {
  if (s.phase !== 'spirit') return;
  const spirit = activeSpirit(s);
  if (!spirit || spirit.growthPending <= 0) return;
  if (legalPresenceLands(s, spirit).length === 0) {
    settleGrowth(s, spirit);
    return;
  }
  const range = growthRangeFor(spirit);
  const allowed = targetableLands(s, spirit, range === 0 ? 1 : range);
  const land = s.lands[landId];
  if (!land) return;
  if (range !== 'any' && allowed.length > 0 && !allowed.includes(landId)) return;
  if (land.presence.includes(spirit.id)) return;
  if (spirit.presenceSupply <= 0) {
    settleGrowth(s, spirit);
    return;
  }
  const def = defOfSpirit(spirit);
  land.presence.push(spirit.id);
  spirit.presenceSupply -= 1;
  spirit.growthPending -= 1;
  if (def.id === 'greenroot' && land.dahan === 0) land.dahan += 1;
  if (track === 'energy' && spirit.energyTrackProgress < def.tracks.energy.length) {
    spirit.energyTrackProgress += 1;
  } else if (track === 'card' && spirit.cardTrackProgress < def.tracks.cardPlay.length) {
    spirit.cardTrackProgress += 1;
  }
  addLog(s, `${spirit.name} places Presence in land ${land.number} (${track} track).`, 'info');
  settleGrowth(s, spirit);
  if (spirit.growthPending === 0 && s.pendingChoices.length === 0) {
    advanceSpiritSelection(s);
  }
}

function openCardGain(s: GameState, spirit: SpiritState, deck: 'minor' | 'major'): void {
  const source = deck === 'minor' ? s.minorDeck : s.majorDeck;
  if (source.length === 0) {
    addLog(s, `The ${deck} power deck is empty.`, 'info');
    return;
  }
  const drawCount = Math.min(deck === 'minor' ? 4 : 2, source.length);
  const reveal = source.slice(0, drawCount);
  s.pendingChoices.push({
    kind: 'gain-power-card',
    spiritId: spirit.id,
    deck,
    options: reveal,
    prompt: `Choose a ${deck} power to gain.`,
    min: 1,
    max: 1,
    afterChoice: deck === 'major' ? 'forget' : undefined,
  });
}

function doResolveChoice(s: GameState, optionId: string): void {
  const choice = s.pendingChoices[0];
  if (!choice) return;
  const spirit = s.spirits.find((sp) => sp.id === choice.spiritId);
  if (!spirit) {
    s.pendingChoices.shift();
    return;
  }
  if (choice.kind === 'gain-power-card') {
    if (!choice.options.includes(optionId)) return;
    const deck = choice.deck === 'major' ? 'majorDeck' : 'minorDeck';
    const discard = choice.deck === 'major' ? 'majorDiscard' : 'minorDiscard';
    s[deck] = s[deck].filter((id) => id !== optionId);
    s[discard].push(...choice.options.filter((id) => id !== optionId));
    const instanceId = `ci-gain-${s.logCounter}-${optionId}-${s.turn}`;
    s.cardInstances[instanceId] = { id: instanceId, defId: optionId, ownerId: spirit.id };
    spirit.hand.push(instanceId);
    const def = getPower(optionId);
    addLog(s, `${spirit.name} gains the power ${def?.name ?? optionId}.`, 'good');
    s.pendingChoices.shift();
    if (choice.afterChoice === 'forget' && spirit.hand.length > 1) {
      s.pendingChoices.push({
        kind: 'forget-power',
        spiritId: spirit.id,
        options: spirit.hand.filter((id) => id !== instanceId),
        prompt: 'Major powers demand a sacrifice: forget one of your power cards.',
        min: 1,
        max: 1,
      });
    }
  } else if (choice.kind === 'forget-power') {
    if (!choice.options.includes(optionId)) return;
    spirit.hand = spirit.hand.filter((id) => id !== optionId);
    spirit.forgotten.push(optionId);
    addLog(s, `${spirit.name} forgets a power.`, 'info');
    s.pendingChoices.shift();
  } else if (choice.kind === 'reclaim') {
    if (!choice.options.includes(optionId)) return;
    spirit.discard = spirit.discard.filter((id) => id !== optionId);
    spirit.hand.push(optionId);
    addLog(s, `${spirit.name} reclaims a card from the discard pile.`, 'good');
    s.pendingChoices.shift();
  }
  maybeFinishGrowth(s, spirit);
}

function maybeFinishGrowth(s: GameState, spirit: SpiritState): void {
  if (s.phase !== 'spirit') return;
  if (!spirit.growthChoice) return;
  if (spirit.growthPending > 0) return;
  if (s.pendingChoices.some((c) => c.spiritId === spirit.id)) return;
  advanceSpiritSelection(s);
}

// ---------------------------------------------------------------------------
// Powers
// ---------------------------------------------------------------------------

function doPlayCard(s: GameState, instanceId: string, landId?: number): void {
  if (s.phase !== 'fast-powers' && s.phase !== 'slow-powers') return;
  if (s.pendingChoices.length > 0) return;
  const spirit = activeSpirit(s);
  if (!spirit) return;
  const check = canPlayCard(s, spirit, instanceId);
  if (!check.ok) {
    addLog(s, `${spirit.name} cannot play that card: ${check.reason}.`, 'info');
    return;
  }
  const card = cardDefOf(s, instanceId);
  if (!card) return;
  const played = s.cardsPlayedThisTurn[spirit.id] ?? [];
  const cost = cardCostFor(spirit, card, played.length);
  if (landId !== undefined) {
    const legal = cardTargetLands(s, spirit, card.id);
    if (!legal.includes(landId)) {
      addLog(s, `That land is out of range for ${card.name}.`, 'info');
      return;
    }
  } else if (card.target === 'land') {
    const legal = cardTargetLands(s, spirit, card.id);
    if (legal.length === 0) {
      addLog(s, `${card.name} has no valid target.`, 'info');
      return;
    }
    landId = legal[0];
  }
  spirit.energy -= cost;
  spirit.hand = spirit.hand.filter((id) => id !== instanceId);
  spirit.played.push(instanceId);
  s.cardsPlayedThisTurn[spirit.id] = [...played, instanceId];
  s.stats.powersPlayed += 1;
  const effects: PowerEffect[] = [...card.effects];
  const elements = elementsInPlay(s, spirit);
  let thresholdHit = false;
  if (card.threshold && meetsThreshold(elements, card.threshold.elements)) {
    effects.push(...card.threshold.effects);
    thresholdHit = true;
  }
  addLog(
    s,
    `${spirit.name} plays ${card.name}${landId !== undefined ? ` on land ${s.lands[landId].number}` : ''}${thresholdHit ? ' (threshold met!)' : ''}.`,
    'info',
  );
  if (landId !== undefined) {
    applyEffects(s, spirit, landId, effects, card.name);
  } else {
    for (const effect of effects) {
      if (effect.kind === 'energy') spirit.energy += effect.amount;
      if (effect.kind === 'fear') gainFear(s, effect.amount);
    }
  }
  if (card.text) addLog(s, `${card.name}: ${card.text}`, 'info');
}

export function cardTargetLands(s: GameState, spirit: SpiritState, defId: string): number[] {
  const card = getPower(defId);
  if (!card) return [];
  if (card.target === 'spirit') return s.lands.filter((l) => l.presence.includes(spirit.id)).map((l) => l.id);
  return targetableLands(s, spirit, card.range);
}

function doTriggerInnate(s: GameState, innateId: string, landId: number): void {
  if (s.phase !== 'fast-powers' && s.phase !== 'slow-powers') return;
  const spirit = activeSpirit(s);
  if (!spirit) return;
  const innate = innatesFor(spirit).find((i) => i.id === innateId);
  if (!innate) return;
  if (s.turnFlags[`innate:${spirit.id}:${innateId}`]) return;
  if (innate.speed === 'fast' && s.phase !== 'fast-powers') return;
  if (innate.speed === 'slow' && s.phase !== 'slow-powers') return;
  const counts = elementsInPlay(s, spirit);
  const met = innate.levels.filter((lvl) => meetsThreshold(counts, lvl.elements));
  if (met.length === 0) return;
  const allowed = targetableLands(s, spirit, innate.range);
  if (!allowed.includes(landId)) return;
  s.turnFlags[`innate:${spirit.id}:${innateId}`] = true;
  const top = met[met.length - 1];
  addLog(s, `${spirit.name} unleashes ${innate.name}: ${top.text}`, 'info');
  for (const lvl of met) applyEffects(s, spirit, landId, lvl.effects, innate.name);
}

function doEndPowerPhase(s: GameState): void {
  if (s.phase !== 'fast-powers' && s.phase !== 'slow-powers') return;
  if (s.pendingChoices.length > 0) return;
  const spirit = activeSpirit(s);
  if (!spirit) return;
  autoTriggerInnates(s, spirit);
  if (s.activeSpiritIndex < s.spirits.length - 1) {
    s.activeSpiritIndex += 1;
    if (s.spirits[s.activeSpiritIndex].defeated) doEndPowerPhase(s);
  } else {
    doAdvancePhase(s);
  }
}

function autoTriggerInnates(s: GameState, spirit: SpiritState): void {
  const counts = elementsInPlay(s, spirit);
  const phaseSpeed = s.phase === 'fast-powers' ? 'fast' : 'slow';
  for (const innate of innatesFor(spirit)) {
    if (s.turnFlags[`innate:${spirit.id}:${innate.id}`]) continue;
    if (innate.speed !== phaseSpeed) continue;
    const met = innate.levels.filter((lvl) => meetsThreshold(counts, lvl.elements));
    if (met.length === 0) continue;
    const targets = targetableLands(s, spirit, innate.range)
      .map((id) => s.lands[id])
      .sort((a, b) => landThreat(b) - landThreat(a));
    const target = targets[0];
    if (!target) continue;
    s.turnFlags[`innate:${spirit.id}:${innate.id}`] = true;
    addLog(s, `${spirit.name} awakens ${innate.name} in land ${target.number}.`, 'info');
    for (const lvl of met) applyEffects(s, spirit, target.id, lvl.effects, innate.name);
  }
}

// ---------------------------------------------------------------------------
// Phase machine
// ---------------------------------------------------------------------------

function advanceSpiritSelection(s: GameState): void {
  if (s.pendingChoices.length > 0) return;
  const next = s.spirits.findIndex((sp) => !sp.growthChoice && !sp.defeated);
  if (next === -1) {
    s.phase = 'fast-powers';
    s.activeSpiritIndex = 0;
    s.subPhase = 'none';
    addLog(s, '— Fast Power Phase —', 'info');
    skipDefeatedForward(s);
  } else {
    s.activeSpiritIndex = next;
  }
}

function skipDefeatedForward(s: GameState): void {
  while (s.activeSpiritIndex < s.spirits.length && s.spirits[s.activeSpiritIndex].defeated) {
    s.activeSpiritIndex += 1;
  }
  if (s.activeSpiritIndex >= s.spirits.length) doAdvancePhase(s);
}

function doAdvance(s: GameState): void {
  if (s.pendingChoices.length > 0) return;
  switch (s.phase) {
    case 'spirit': {
      for (const sp of s.spirits) {
        if (sp.growthChoice && sp.growthPending > 0) settleGrowth(s, sp);
      }
      const unresolved = s.spirits.find((sp) => !sp.growthChoice && !sp.defeated);
      if (unresolved) {
        s.activeSpiritIndex = s.spirits.indexOf(unresolved);
        return;
      }
      s.phase = 'fast-powers';
      s.activeSpiritIndex = 0;
      s.subPhase = 'none';
      addLog(s, '— Fast Power Phase —', 'info');
      skipDefeatedForward(s);
      return;
    }
    case 'fast-powers':
      doEndPowerPhase(s);
      return;
    case 'invader': {
      // The invader board resolves Ravage, then Build, then Explore.
      const order: import('./types').SubPhase[] = ['blighted-island', 'fear', 'ravage', 'build', 'explore', 'escalate'];
      const idx = order.indexOf(s.subPhase);
      const next = idx === -1 ? order[0] : order[idx + 1];
      if (!next) {
        s.phase = 'slow-powers';
        s.activeSpiritIndex = 0;
        s.subPhase = 'none';
        addLog(s, '— Slow Power Phase —', 'info');
        skipDefeatedForward(s);
        return;
      }
      s.subPhase = next;
      runInvaderStep(s, next);
      return;
    }
    case 'slow-powers':
      doEndPowerPhase(s);
      return;
    case 'time-passes':
      startNewTurn(s);
      return;
    default:
      return;
  }
}

function doAdvancePhase(s: GameState): void {
  if (s.phase === 'fast-powers') {
    s.phase = 'invader';
    s.subPhase = 'blighted-island';
    addLog(s, '— Invader Phase —', 'danger');
    runInvaderStep(s, 'blighted-island');
    return;
  }
  if (s.phase === 'slow-powers') {
    s.phase = 'time-passes';
    s.subPhase = 'none';
    endOfTurn(s);
    return;
  }
}

function runInvaderStep(s: GameState, step: import('./types').SubPhase): void {
  switch (step) {
    case 'blighted-island':
      applyBlightCardUpkeep(s);
      break;
    case 'fear':
      resolveFearStep(s);
      break;
    case 'ravage':
      resolveRavage(s);
      break;
    case 'build':
      resolveBuild(s);
      break;
    case 'explore':
      resolveExplore(s);
      break;
    case 'escalate':
      resolveEscalate(s);
      break;
    default:
      break;
  }
  s.terrorLevel = terrorLevelFor(s);
}

function endOfTurn(s: GameState): void {
  for (const spirit of s.spirits) {
    spirit.discard.push(...spirit.played);
    spirit.played = [];
    spirit.tempElements = [];
    spirit.turnsTaken += 1;
  }
  for (const land of s.lands) {
    land.defense = 0;
    land.defenseSource = [];
    land.modifiers = land.modifiers.filter((m) => m.kind !== 'isolated');
  }
  s.turnFlags = {};
  addLog(s, '— Time Passes — the spirits draw breath.', 'info');
}

function startNewTurn(s: GameState): void {
  s.turn += 1;
  s.phase = 'spirit';
  s.subPhase = 'none';
  s.activeSpiritIndex = 0;
  s.turnFlags = {};
  s.cardsPlayedThisTurn = Object.fromEntries(s.spirits.map((sp) => [sp.id, [] as string[]]));
  for (const spirit of s.spirits) {
    spirit.growthChoice = null;
    spirit.growthPending = 0;
    const income = trackIncome(spirit);
    spirit.energy += income;
    addLog(s, `${spirit.name} gains ${income} Energy from presence.`, 'info');
  }
  s.terrorLevel = terrorLevelFor(s);
  addLog(s, `— Turn ${s.turn} begins —`, 'info');
  const first = s.spirits.findIndex((sp) => !sp.defeated);
  s.activeSpiritIndex = first === -1 ? 0 : first;
}

function trackIncome(spirit: SpiritState): number {
  const def = defOfSpirit(spirit);
  const unlocked = def.tracks.energy.slice(0, spirit.energyTrackProgress);
  return unlocked.reduce((max, slot) => Math.max(max, slot.energy ?? 0), 0);
}

// ---------------------------------------------------------------------------
// End conditions
// ---------------------------------------------------------------------------

export function checkEndConditions(s: GameState): void {
  if (s.winner) return;
  for (const spirit of s.spirits) {
    const onIsland = s.lands.some((l) => l.presence.includes(spirit.id));
    if (!onIsland && spirit.presenceSupply <= 0) spirit.defeated = true;
  }
  if (s.spirits.every((sp) => sp.defeated)) {
    s.winner = { victory: false, reason: 'Every spirit has been driven from the island.' };
    s.phase = 'game-over';
    return;
  }
  const reason = victoryConditionMet(s);
  if (reason) {
    s.winner = { victory: true, reason, terrorLevel: s.terrorLevel };
    s.phase = 'game-over';
    addLog(s, `Victory! ${reason}`, 'good');
  }
}

// Deterministic shuffle helper used by the AI module.
export function shuffleWithSeed<T>(items: T[], seed: string): T[] {
  return shuffle(items, hashSeed(seed)).items;
}

export type { Land };
