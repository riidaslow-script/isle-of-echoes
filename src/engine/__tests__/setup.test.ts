import { describe, expect, it } from 'vitest';
import { createGame, defaultPlayers } from '../setup';
import { buildIsland, landDistance, landsWithinRange } from '../board';
import { newGame } from './helpers';

describe('island generation', () => {
  it('creates the expected number of lands per spirit count', () => {
    expect(buildIsland(1, 'a').lands).toHaveLength(8);
    expect(buildIsland(2, 'a').lands).toHaveLength(16);
    expect(buildIsland(3, 'a').lands).toHaveLength(20);
    expect(buildIsland(4, 'a').lands).toHaveLength(32);
  });

  it('keeps adjacency symmetric and never self-referential', () => {
    const { lands } = buildIsland(4, 'symmetry');
    for (const land of lands) {
      expect(land.adjacent).not.toContain(land.id);
      for (const nb of land.adjacent) {
        expect(lands[nb].adjacent).toContain(land.id);
      }
    }
  });

  it('gives every land a type and connects the whole island', () => {
    const { lands } = buildIsland(3, 'connect');
    const types = new Set(lands.map((l) => l.type));
    expect(types.size).toBe(4);
    const reachable = landsWithinRange(lands, [0], Infinity);
    expect(reachable).toHaveLength(lands.length);
  });

  it('marks boundary lands as coastal and interior lands as inland', () => {
    const { lands } = buildIsland(2, 'coast');
    const coastal = lands.filter((l) => l.coastal);
    const inland = lands.filter((l) => !l.coastal);
    expect(coastal.length).toBeGreaterThan(0);
    expect(inland.length).toBeGreaterThan(0);
    for (const land of inland) expect(land.adjacent).toHaveLength(4);
  });

  it('computes distance between lands', () => {
    const { lands } = buildIsland(2, 'dist');
    expect(landDistance(lands, [0], 0)).toBe(0);
    expect(landDistance(lands, [0], lands[0].adjacent[0])).toBe(1);
  });

  it('is deterministic for the same seed and varies across seeds', () => {
    const a = buildIsland(2, 'seed-a').lands.map((l) => l.type).join('');
    const b = buildIsland(2, 'seed-a').lands.map((l) => l.type).join('');
    const c = buildIsland(2, 'seed-b').lands.map((l) => l.type).join('');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});

describe('game setup', () => {
  it('initialises decks, tracks and spirit state', () => {
    const game = newGame(1);
    expect(game.spirits).toHaveLength(1);
    expect(game.invaderDeck).toHaveLength(15);
    expect(game.fearDeck).toHaveLength(15);
    expect(game.minorDeck.length).toBeGreaterThan(10);
    expect(game.majorDeck.length).toBeGreaterThan(5);
    const spirit = game.spirits[0];
    expect(spirit.hand).toHaveLength(4);
    expect(spirit.energyTrackProgress).toBe(1);
    expect(spirit.presenceSupply).toBeLessThan(12);
    expect(game.lands.some((l) => l.presence.length > 0)).toBe(true);
    expect(game.phase).toBe('spirit');
    expect(game.turn).toBe(1);
  });

  it('places the printed starting invaders for each board', () => {
    const game = newGame(2, 'setup-tokens');
    const cities = game.lands.reduce((sum, l) => sum + l.invaders.city, 0);
    const towns = game.lands.reduce((sum, l) => sum + l.invaders.town, 0);
    const dahan = game.lands.reduce((sum, l) => sum + l.dahan, 0);
    expect(cities).toBe(2);
    expect(towns).toBe(2);
    expect(dahan).toBeGreaterThanOrEqual(12);    expect(game.blight).toBe(2);
  });

  it('scales blight and fear pools with player count', () => {
    const one = newGame(1);
    const three = newGame(3);
    expect(three.blightThreshold).toBeGreaterThan(one.blightThreshold);
    expect(three.fearNeeded).toBe(one.fearNeeded * 3);
    expect(three.invadersRemaining.explorer).toBeGreaterThan(one.invadersRemaining.explorer);
    expect(one.blightThreshold).toBe(2);
  });

  it('deals unique powers and never duplicates card instances', () => {
    const game = newGame(2);
    const ids = game.spirits.flatMap((s) => s.hand);
    expect(new Set(ids).size).toBe(ids.length);
    for (const spirit of game.spirits) {
      expect(spirit.hand.every((id) => game.cardInstances[id])).toBe(true);
    }
  });

  it('applies adversary setup effects', () => {
    const easy = newGame(1, 'adv', { adversaryId: 'deepwater', adversaryLevel: 0 });
    const hard = newGame(1, 'adv', { adversaryId: 'deepwater', adversaryLevel: 3 });
    expect(hard.blightThreshold).toBeLessThan(easy.blightThreshold);
    expect(hard.blight).toBeGreaterThan(0);
  });

  it('supports every spirit', () => {
    const spirits = ['emberstep', 'riverwhisper', 'nightveil', 'stoneheart', 'skyspeaker', 'greenroot'];
    for (const spiritId of spirits) {
      const game = createGame({
        seed: `s-${spiritId}`,
        players: [{ spiritId, isAi: false, name: spiritId }],
        adversaryId: 'none',
        adversaryLevel: 0,
        difficulty: 'normal',
      });
      expect(game.spirits[0].hand).toHaveLength(4);
      expect(game.lands.some((l) => l.presence.includes(game.spirits[0].id))).toBe(true);
    }
    const four = newGame(4, 'four');
    expect(four.spirits).toHaveLength(4);
    expect(new Set(four.spirits.map((s) => s.id)).size).toBe(4);
  });

  it('gives each spirit powers from its own unique set', () => {
    const game = createGame({
      seed: 'players2',
      players: defaultPlayers(2, ['emberstep', 'riverwhisper']),
      adversaryId: 'none',
      adversaryLevel: 0,
      difficulty: 'normal',
    });
    const defs = game.spirits.map((s) => s.hand.map((id) => game.cardInstances[id].defId));
    expect(defs[0].every((d) => d.startsWith('ember'))).toBe(true);
    expect(defs[1].every((d) => d.startsWith('river'))).toBe(true);
  });
});
