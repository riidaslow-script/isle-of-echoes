import { describe, expect, it } from 'vitest';
import { applyAction, checkEndConditions } from '../actions';
import { nextAiAction, requiresHumanInput } from '../ai';
import { allocateDamage, addBlight, damageLand, gainFear } from '../effects';
import { terrorLevelFor, victoryConditionMet } from '../selectors';
import { GameState } from '../types';
import { newGame, passGrowth } from './helpers';

describe('damage allocation', () => {
  it('destroys the most valuable invaders first', () => {
    const game = newGame(1);
    const land = JSON.parse(JSON.stringify(game.lands[0]));
    land.invaders = { explorer: 2, town: 1, city: 1 };
    const { destroyed } = allocateDamage(land, 3);
    expect(destroyed.city).toBe(1);
    expect(destroyed.town).toBe(0);
  });

  it('spends damage on towns when cities are too tough', () => {
    const game = newGame(1);
    const land = JSON.parse(JSON.stringify(game.lands[0]));
    land.invaders = { explorer: 0, town: 2, city: 1 };
    const { destroyed } = allocateDamage(land, 2);
    expect(destroyed.town).toBe(1);
    expect(destroyed.city).toBe(0);
  });

  it('wastes damage when nothing can absorb it fully', () => {
    const game = newGame(1);
    const land = JSON.parse(JSON.stringify(game.lands[0]));
    land.invaders = { explorer: 1, town: 0, city: 0 };
    const { destroyed, wasted } = allocateDamage(land, 3);
    expect(destroyed.explorer).toBe(1);
    expect(wasted).toBe(2);
  });

  it('generates fear for destroyed towns and cities', () => {
    const game = newGame(1);
    const land = game.lands[0];
    land.invaders.town = 1;
    land.invaders.city = 1;
    damageLand(game, 0, 5);
    expect(game.fear).toBe(3);
    expect(game.stats.invadersDestroyed).toBe(2);
  });

  it('returns destroyed pieces to the supply', () => {
    const game = newGame(1);
    const before = game.invadersRemaining.town;
    game.lands[0].invaders.town = 2;
    damageLand(game, 0, 4);
    expect(game.invadersRemaining.town).toBe(before + 2);
  });
});

describe('blight', () => {
  it('cascades into an adjacent land when blight is already present', () => {
    const game = newGame(2);
    const land = game.lands.find((l) => l.adjacent.length > 0)!;
    land.blight = 1;
    game.blight = 1;
    addBlight(game, land.id, 1);
    const neighbours = land.adjacent.map((id) => game.lands[id]);
    expect(neighbours.some((n) => n.blight > 0)).toBe(true);
  });

  it('reveals the blight card at the threshold', () => {
    const game = newGame(1);
    expect(game.blightCardRevealed).toBe(false);
    for (let i = 0; i < game.blightThreshold; i++) addBlight(game, i % game.lands.length, 1);
    expect(game.blightCardRevealed).toBe(true);
  });
  it('loses the game when the blight pool runs dry', () => {
    const game = newGame(1);
    game.blightPool = 0;
    const overflow = addBlight(game, 0, 1);
    expect(overflow).toBe(true);
  });
});

describe('fear and terror levels', () => {
  it('raises the terror level as fear cards are earned', () => {
    const game = newGame(1);
    expect(game.terrorLevel).toBe(1);
    game.fearCardsEarned = 5;
    expect(terrorLevelFor(game)).toBe(2);
    game.fearCardsEarned = 10;
    expect(terrorLevelFor(game)).toBe(3);
  });

  it('accumulates fear and reports total generation', () => {
    const game = newGame(1);
    gainFear(game, 5, 'test');
    expect(game.fear).toBe(5);
    expect(game.stats.fearGenerated).toBe(5);
  });
});

describe('victory and defeat', () => {
  it('wins when the island is cleared of invaders', () => {
    const game = newGame(1);
    game.lands.forEach((l) => {
      l.invaders = { explorer: 0, town: 0, city: 0 };
    });
    checkEndConditions(game);
    expect(game.winner?.victory).toBe(true);
    expect(game.phase).toBe('game-over');
  });

  it('wins at terror level 3 with no cities', () => {
    const game = newGame(1);
    game.lands.forEach((l) => {
      l.invaders.city = 0;
    });
    game.terrorLevel = 3;
    game.lands[0].invaders.town = 1;
    expect(victoryConditionMet(game)).toContain('last City');
  });

  it('does not win at terror level 1 while towns remain', () => {
    const game = newGame(1);
    game.terrorLevel = 1;
    game.lands[0].invaders.town = 1;
    expect(victoryConditionMet(game)).toBeNull();
  });

  it('wins at terror level 2 when towns and cities are gone', () => {
    const game = newGame(1);
    game.lands.forEach((l) => {
      l.invaders.town = 0;
      l.invaders.city = 0;
    });
    game.terrorLevel = 2;
    game.lands[0].invaders.explorer = 2;
    expect(victoryConditionMet(game)).not.toBeNull();
  });

  it('marks the loss when a spirit loses all presence', () => {
    const game = newGame(1);
    const spirit = game.spirits[0];
    game.lands.forEach((l) => {
      l.presence = l.presence.filter((id) => id !== spirit.id);
    });
    spirit.presenceSupply = 0;
    checkEndConditions(game);
    expect(game.winner?.victory).toBe(false);
  });
});

describe('AI', () => {
  it('does not act for human spirits', () => {
    const game = newGame(1);
    expect(requiresHumanInput(game)).toBe(true);
    expect(nextAiAction(game)).toBeNull();
  });

  it('plays a complete all-AI game to a conclusion or many turns', () => {
    let game = newGame(2, 'ai-run', {
      players: [
        { spiritId: 'emberstep', isAi: true, name: 'AI Emberstep' },
        { spiritId: 'riverwhisper', isAi: true, name: 'AI Riverwhisper' },
      ],
      adversaryId: 'ironmarch',
      adversaryLevel: 2,
    });
    let actions = 0;
    while (!game.winner && actions < 4000) {
      const action = nextAiAction(game);
      if (!action) break;
      game = applyAction(game, action);
      actions++;
      const inv = game.lands.reduce((sum, l) => sum + l.invaders.explorer + l.invaders.town + l.invaders.city, 0);
      expect(Number.isFinite(inv)).toBe(true);
      expect(game.blightPool).toBeGreaterThanOrEqual(0);
    }
    expect(actions).toBeGreaterThan(20);
    expect(game.turn).toBeGreaterThan(2);
    for (const land of game.lands) {
      expect(land.invaders.explorer).toBeGreaterThanOrEqual(0);
      expect(land.invaders.town).toBeGreaterThanOrEqual(0);
      expect(land.invaders.city).toBeGreaterThanOrEqual(0);
      expect(land.dahan).toBeGreaterThanOrEqual(0);
      expect(land.blight).toBeGreaterThanOrEqual(0);
    }
  });

  it('keeps the game state serialisable throughout a game', () => {
    let game: GameState = passGrowth(newGame(2));
    for (let i = 0; i < 30; i++) {
      const action = nextAiAction(game);
      if (!action) break;
      game = applyAction(game, action);
      expect(() => JSON.stringify(game)).not.toThrow();
    }
  });
});
