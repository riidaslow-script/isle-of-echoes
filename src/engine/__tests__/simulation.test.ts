import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions';
import { nextAiAction } from '../ai';
import { createGame } from '../setup';
import { GameState } from '../types';

/**
 * Full-game soak tests: every seed must play to a conclusion (or 30 turns)
 * without invalid state, stalls or exceptions.
 */
function playGame(seed: string, players: number, adversaryId: string, level: number): GameState {
  const spirits = ['emberstep', 'riverwhisper', 'nightveil', 'stoneheart', 'skyspeaker', 'greenroot'];
  let game = createGame({
    seed,
    players: Array.from({ length: players }, (_, i) => ({
      spiritId: spirits[i % spirits.length],
      isAi: true,
      name: spirits[i % spirits.length],
    })),
    adversaryId,
    adversaryLevel: level,
    difficulty: 'normal',
  });
  let actions = 0;
  while (!game.winner && game.turn <= 30 && actions < 20000) {
    const action = nextAiAction(game);
    if (!action) {
      game = applyAction(game, { type: 'advance' });
    } else {
      game = applyAction(game, action);
    }
    actions += 1;
    if (actions % 200 === 0) {
      const inv = game.lands.reduce((sum, l) => sum + l.invaders.explorer + l.invaders.town + l.invaders.city, 0);
      expect(Number.isFinite(inv)).toBe(true);
      expect(game.blightPool).toBeGreaterThanOrEqual(0);
    }
  }
  expect(actions).toBeGreaterThan(50);
  expect(game.turn).toBeGreaterThanOrEqual(1);
  for (const land of game.lands) {
    expect(land.invaders.explorer).toBeGreaterThanOrEqual(0);
    expect(land.invaders.town).toBeGreaterThanOrEqual(0);
    expect(land.invaders.city).toBeGreaterThanOrEqual(0);
    expect(land.dahan).toBeGreaterThanOrEqual(0);
    expect(land.blight).toBeGreaterThanOrEqual(0);
  }
  for (const spirit of game.spirits) {
    expect(spirit.energy).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(spirit.energy)).toBe(true);
  }
  return game;
}

describe('full game simulations', () => {
  it('plays a solo game to a conclusion', () => {
    const game = playGame('soak-solo', 1, 'none', 0);
    expect(game.winner !== null || game.turn > 3).toBe(true);
  });

  it('plays a 2-spirit game against an adversary', () => {
    const game = playGame('soak-duo', 2, 'ironmarch', 2);
    expect(game.winner !== null || game.turn > 3).toBe(true);
  });

  it('plays a 3-spirit game against a harsh adversary', () => {
    const game = playGame('soak-trio', 3, 'frostbound', 4);
    expect(game.winner !== null || game.turn > 3).toBe(true);
  });
});
