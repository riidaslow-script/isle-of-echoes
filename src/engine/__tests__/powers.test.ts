import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions';
import { activeSpirit, cardsPlayable, energyIncome, townCount } from '../selectors';
import { GameState } from '../types';
import { cardIdByName, clone, newGame, passGrowth } from './helpers';

describe('growth phase', () => {
  it('resolves energy and presence placement from a growth option', () => {
    const game = newGame(1);
    const before = activeSpirit(game)!;
    const energyBefore = before.energy;
    const after = applyAction(game, { type: 'choose-growth', optionId: 'ember-g1' });
    const spirit = activeSpirit(after)!;
    expect(spirit.growthChoice).toBe('ember-g1');
    expect(spirit.energy).toBe(energyBefore + 1);
    expect(spirit.growthPending).toBe(1);
    const target = after.lands.find((l) => !l.presence.includes(spirit.id))!;
    const placed = applyAction(after, { type: 'place-presence', landId: target.id, track: 'energy' });
    const placedSpirit = activeSpirit(placed)!;
    expect(placed.lands[target.id].presence).toContain(placedSpirit.id);
    expect(placedSpirit.growthPending).toBe(0);
    expect(placedSpirit.energyTrackProgress).toBe(2);
    expect(placed.phase).toBe('fast-powers');
  });

  it('advances the card-play track when requested', () => {
    const game = newGame(1);
    const after = applyAction(game, { type: 'choose-growth', optionId: 'ember-g1' });
    const spirit = activeSpirit(after)!;
    const target = after.lands.find((l) => !l.presence.includes(spirit.id))!;
    const placed = applyAction(after, { type: 'place-presence', landId: target.id, track: 'card' });
    expect(activeSpirit(placed)!.cardTrackProgress).toBe(2);
  });

  it('refuses to place presence in a land already holding that spirit', () => {
    const game = newGame(1);
    const after = applyAction(game, { type: 'choose-growth', optionId: 'ember-g1' });
    const spirit = activeSpirit(after)!;
    const own = after.lands.find((l) => l.presence.includes(spirit.id))!;
    const placed = applyAction(after, { type: 'place-presence', landId: own.id, track: 'energy' });
    expect(activeSpirit(placed)!.growthPending).toBe(1);
  });

  it('opens a card choice when a growth option grants a power', () => {
    const game = newGame(1);
    const after = applyAction(game, { type: 'choose-growth', optionId: 'ember-g3' });
    expect(after.pendingChoices.length).toBe(1);
    expect(after.pendingChoices[0].kind).toBe('gain-power-card');
    const handBefore = activeSpirit(after)!.hand.length;
    const chosen = applyAction(after, { type: 'resolve-choice', optionId: after.pendingChoices[0].options[0] });
    expect(activeSpirit(chosen)!.hand.length).toBe(handBefore + 1);
  });
});

describe('energy income and card limits', () => {
  it('reports starting income and play limits from tracks', () => {
    const game = newGame(1);
    const spirit = game.spirits[0];
    expect(energyIncome(spirit)).toBeGreaterThan(0);
    expect(cardsPlayable(spirit)).toBe(1);
    const upgraded = clone(spirit);
    upgraded.energyTrackProgress = 6;
    upgraded.cardTrackProgress = 6;
    expect(energyIncome(upgraded)).toBeGreaterThan(energyIncome(spirit));
    expect(cardsPlayable(upgraded)).toBeGreaterThan(1);
  });

  it('grants track income at the start of each new turn', () => {
    let game = newGame(1);
    const income = energyIncome(game.spirits[0]);
    game = passGrowth(game);
    for (let i = 0; i < 14 && game.phase !== 'spirit'; i++) {
      game = applyAction(game, { type: 'advance' });
    }
    expect(game.turn).toBe(2);
    expect(game.phase).toBe('spirit');
    expect(game.spirits[0].energy).toBeGreaterThanOrEqual(income);
  });
});

describe('playing cards', () => {
  it('applies damage, pays energy and marks the card as played', () => {
    const game = passGrowth(newGame(1));
    const spirit = activeSpirit(game)!;
    const targetLand = game.lands.find((l) => l.presence.includes(spirit.id) && l.adjacent.length > 0)!;
    game.lands[targetLand.id].invaders.explorer = 2;
    const cardId = cardIdByName(game, spirit.id, 'ember-spark-garden')!;
    const before = spirit.energy;
    const after = applyAction(game, { type: 'play-card', cardId, landId: targetLand.id });
    const played = activeSpirit(after)!;
    expect(played.played).toContain(cardId);
    expect(played.energy).toBe(before);
    expect(after.lands[targetLand.id].invaders.explorer).toBeLessThan(2);
    expect(after.stats.powersPlayed).toBe(1);
    expect(after.fear).toBeGreaterThan(0);
  });

  it('discounts the first power each turn for Emberstep', () => {
    const game = passGrowth(newGame(1));
    const spirit = activeSpirit(game)!;
    const targetLand = game.lands.find((l) => l.presence.includes(spirit.id))!;
    game.lands[targetLand.id].invaders.explorer = 3;
    const cardId = cardIdByName(game, spirit.id, 'ember-cinder-dance')!;
    const before = spirit.energy;
    const after = applyAction(game, { type: 'play-card', cardId, landId: targetLand.id });
    expect(after.stats.powersPlayed).toBe(1);
    expect(activeSpirit(after)!.energy).toBe(before);
  });

  it('charges the full cost for spirits without a discount', () => {
    const game = passGrowth(
      newGame(1, 'stone-cost', { players: [{ spiritId: 'stoneheart', isAi: false, name: 'Stoneheart' }] }),
    );
    const spirit = activeSpirit(game)!;
    const targetLand = game.lands.find((l) => l.presence.includes(spirit.id))!;
    const cardId = cardIdByName(game, spirit.id, 'stone-granite-bulwark')!;
    const before = spirit.energy;
    const after = applyAction(game, { type: 'play-card', cardId, landId: targetLand.id });
    expect(activeSpirit(after)!.energy).toBe(before - 1);
  });

  it('removes a town from the island with damage', () => {
    const game = passGrowth(newGame(1));
    const spirit = activeSpirit(game)!;
    const targetLand = game.lands.find((l) => l.presence.includes(spirit.id))!;
    game.lands[targetLand.id].invaders.town = 1;
    game.spirits[0].energy = 5;
    const cardId = cardIdByName(game, spirit.id, 'ember-cinder-dance')!;
    const after = applyAction(game, { type: 'play-card', cardId, landId: targetLand.id });
    expect(after.lands[targetLand.id].invaders.town).toBe(0);
    expect(townCount(after)).toBe(townCount(game) - 1);
  });

  it('enforces the card-play limit', () => {
    const game = passGrowth(newGame(1));
    const spirit = activeSpirit(game)!;
    const land = game.lands.find((l) => l.presence.includes(spirit.id))!;
    game.lands[land.id].invaders.explorer = 4;
    const cheap = spirit.hand.find((id) => game.cardInstances[id].defId === 'ember-spark-garden')!;
    let next = applyAction(game, { type: 'play-card', cardId: cheap, landId: land.id });
    const second = activeSpirit(next)!.hand.find((id) => next.cardInstances[id].defId === 'ember-veil')!;
    next = applyAction(next, { type: 'play-card', cardId: second, landId: land.id });
    expect(next.stats.powersPlayed).toBe(1);
  });

  it('rejects cards whose target is out of range', () => {
    const game = passGrowth(newGame(1));
    const spirit = activeSpirit(game)!;
    const cardId = cardIdByName(game, spirit.id, 'ember-spark-garden')!;
    const near = new Set<number>();
    for (const land of game.lands) {
      if (land.presence.includes(spirit.id)) {
        near.add(land.id);
        land.adjacent.forEach((id) => near.add(id));
      }
    }
    const far = game.lands.find((l) => !near.has(l.id))!;
    const after = applyAction(game, { type: 'play-card', cardId, landId: far.id });
    expect(after.stats.powersPlayed).toBe(0);
  });

  it('triggers card thresholds when the elements are met', () => {
    const game = passGrowth(newGame(1));
    const spirit = activeSpirit(game)!;
    game.spirits[0].energy = 10;
    game.spirits[0].cardTrackProgress = 4;
    const land = game.lands.find((l) => l.presence.includes(spirit.id))!;
    game.lands[land.id].invaders.town = 2;
    game.lands[land.id].invaders.explorer = 2;
    const fireCard = cardIdByName(game, spirit.id, 'ember-cinder-dance')!;
    let next = applyAction(game, { type: 'play-card', cardId: fireCard, landId: land.id });
    const veil = cardIdByName(next, spirit.id, 'ember-veil')!;
    const before = next.lands[land.id].invaders.town + next.lands[land.id].invaders.explorer;
    next = applyAction(next, { type: 'play-card', cardId: veil, landId: land.id });
    expect(next.stats.powersPlayed).toBe(2);
    expect(next.lands[land.id].invaders.town + next.lands[land.id].invaders.explorer).toBeLessThan(before);
    expect(next.lands[land.id].defense).toBeGreaterThan(0);
  });
});

describe('innate powers', () => {
  it('auto-triggers an innate at the end of a power phase when elements are met', () => {
    const game = passGrowth(newGame(1));
    game.spirits[0].energy = 10;
    const spirit = activeSpirit(game)!;
    const land = game.lands.find((l) => l.presence.includes(spirit.id))!;
    game.lands[land.id].invaders.explorer = 3;
    const cinder = cardIdByName(game, spirit.id, 'ember-cinder-dance')!;
    let next = applyAction(game, { type: 'play-card', cardId: cinder, landId: land.id });
    next = applyAction(next, { type: 'end-power-phase' });
    expect(next.turnFlags[`innate:${spirit.id}:innate-kindled-fury`]).toBe(true);
  });
});

describe('defense', () => {
  it('stacks defense on the target land', () => {
    const game = passGrowth(newGame(1));
    const spirit = activeSpirit(game)!;
    const land = game.lands.find((l) => l.presence.includes(spirit.id))!;
    const cardId = cardIdByName(game, spirit.id, 'ember-veil')!;
    const next = applyAction(game, { type: 'play-card', cardId, landId: land.id });
    expect(next.lands[land.id].defense).toBe(3);
  });

  it('adds +1 defense for Stoneheart', () => {
    const game = newGame(1, 'stone', {
      players: [{ spiritId: 'stoneheart', isAi: false, name: 'Stoneheart' }],
    }) as GameState;
    const state = passGrowth(game);
    const spirit = activeSpirit(state)!;
    const land = state.lands.find((l) => l.presence.includes(spirit.id))!;
    const cardId = cardIdByName(state, spirit.id, 'stone-granite-bulwark')!;
    const next = applyAction(state, { type: 'play-card', cardId, landId: land.id });
    expect(next.lands[land.id].defense).toBe(7);
  });
});
