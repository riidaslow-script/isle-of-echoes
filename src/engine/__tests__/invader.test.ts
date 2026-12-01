import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions';
import { resolveBuild, resolveExplore, resolveRavage, resolveFearStep, slideInvaderSlots } from '../invader';
import { cityCount, invaderTotal, townCount } from '../selectors';
import { GameState } from '../types';
import { newGame, passGrowth } from './helpers';

function prep(state: GameState): GameState {
  const next = JSON.parse(JSON.stringify(state)) as GameState;
  next.lands.forEach((l) => {
    l.invaders.explorer = 0;
    l.invaders.town = 0;
    l.invaders.city = 0;
    l.dahan = 0;
    l.blight = 0;
    l.presence = [];
    l.defense = 0;
    l.modifiers = [];
  });
  next.blight = 0;
  next.blightPool = 10;
  next.blightCardRevealed = false;
  next.turnFlags = {};
  return next;
}

describe('invader phase', () => {
  it('explores coastal lands of the card terrain', () => {
    const game = prep(newGame(1));
    game.invaderDeck = ['inv-j1'];
    resolveExplore(game);
    const jungleCoastal = game.lands.filter((l) => l.type === 'jungle' && l.coastal);
    expect(jungleCoastal.length).toBeGreaterThan(0);
    for (const land of jungleCoastal) expect(land.invaders.explorer).toBeGreaterThan(0);
    expect(game.invaderBuildSlot).toBe('inv-j1');
  });

  it('slides Build into Ravage and Explore into Build, and discards after ravaging', () => {
    const game = prep(newGame(1));
    game.invaderDeck = ['inv-m1', 'inv-w1', 'inv-j1'];
    resolveExplore(game);
    expect(game.invaderBuildSlot).toBe('inv-m1');
    resolveExplore(game);
    expect(game.invaderRavageSlot).toBe('inv-m1');
    expect(game.invaderBuildSlot).toBe('inv-w1');
    resolveRavage(game);
    expect(game.invaderRavageSlot).toBeNull();
    expect(game.invaderDiscard).toEqual(['inv-m1']);
  });

  it('builds a town then a city in lands that hold invaders', () => {
    const game = prep(newGame(1));
    const mountain = game.lands.find((l) => l.type === 'mountain')!;
    mountain.invaders.explorer = 1;
    game.invaderBuildSlot = 'inv-m1';
    resolveBuild(game);
    expect(mountain.invaders.town).toBe(1);
    resolveBuild(game);
    expect(mountain.invaders.city).toBe(1);
    resolveBuild(game);
    expect(mountain.invaders.city).toBe(1);
  });

  it('never builds in a land without invaders', () => {
    const game = prep(newGame(1));
    const mountain = game.lands.find((l) => l.type === 'mountain')!;
    game.invaderBuildSlot = 'inv-m1';
    resolveBuild(game);
    expect(mountain.invaders.town).toBe(0);
  });

  it('ravages with defense, dahan losses and blight', () => {
    const game = prep(newGame(1));
    const mountain = game.lands.find((l) => l.type === 'mountain')!;
    mountain.invaders.explorer = 4;
    mountain.invaders.town = 1;
    mountain.dahan = 1;
    mountain.defense = 2;
    game.invaderRavageSlot = 'inv-m1';
    resolveRavage(game);
    expect(mountain.blight).toBe(1);
    expect(mountain.dahan).toBe(0);
    expect(game.stats.dahanLost).toBeGreaterThan(0);
  });

  it('lets Dahan absorb a Ravage entirely so the land takes no Blight', () => {
    const game = prep(newGame(1));
    const mountain = game.lands.find((l) => l.type === 'mountain')!;
    mountain.invaders.town = 1;
    mountain.dahan = 3;
    game.invaderRavageSlot = 'inv-m1';
    resolveRavage(game);
    expect(mountain.blight).toBe(0);
    expect(mountain.dahan).toBe(2);
  });

  it('lets defense reduce ravage damage to nothing', () => {
    const game = prep(newGame(1));
    const mountain = game.lands.find((l) => l.type === 'mountain')!;
    mountain.invaders.town = 1;
    mountain.defense = 5;
    game.invaderRavageSlot = 'inv-m1';
    resolveRavage(game);
    expect(mountain.blight).toBe(0);
  });

  it('dahan counterattack destroys invaders and generates fear', () => {
    const game = prep(newGame(1));
    const mountain = game.lands.find((l) => l.type === 'mountain')!;
    mountain.invaders.town = 1;
    mountain.dahan = 2;
    game.invaderRavageSlot = 'inv-m1';
    const fearBefore = game.fear;
    resolveRavage(game);
    expect(mountain.invaders.town).toBe(0);
    expect(game.fear).toBeGreaterThan(fearBefore);
  });

  it('pulls a fear card when the fear pool fills', () => {
    const game = prep(newGame(1));
    game.fear = game.fearNeeded;
    const before = game.fearCardsEarned;
    resolveFearStep(game);
    expect(game.fearCardsEarned).toBe(before + 1);
    expect(game.fearDiscard.length).toBe(1);
    expect(game.fearNeeded).toBe(4);
    expect(game.fearDeck.length).toBe(14);
  });

  it('runs the whole invader phase through the action reducer', () => {
    let game = passGrowth(newGame(1));
    game = applyAction(game, { type: 'end-power-phase' });
    expect(game.phase).toBe('invader');
    const steps: string[] = [];
    for (let i = 0; i < 8 && game.phase === 'invader'; i++) {
      steps.push(game.subPhase);
      game = applyAction(game, { type: 'advance' });
    }
    expect(steps).toEqual(['blighted-island', 'fear', 'ravage', 'build', 'explore', 'escalate']);
    expect(game.phase).toBe('slow-powers');
    expect(invaderTotal(game)).toBeGreaterThan(0);
  });

  it('isolated lands are skipped by explore, build and ravage', () => {
    const game = prep(newGame(1));
    const mountain = game.lands.find((l) => l.type === 'mountain')!;
    mountain.modifiers.push({ kind: 'isolated', amount: 1 });
    mountain.invaders.explorer = 2;
    mountain.invaders.town = 1;
    game.invaderDeck = ['inv-m1'];
    resolveExplore(game);
    expect(mountain.invaders.explorer).toBe(2);
    game.invaderBuildSlot = 'inv-m1';
    resolveBuild(game);
    expect(mountain.invaders.town).toBe(1);
    game.invaderRavageSlot = 'inv-m1';
    resolveRavage(game);
    expect(mountain.blight).toBe(0);
  });

  it('wilds block exploration and disease blocks building', () => {
    const game = prep(newGame(1));
    for (const land of game.lands.filter((l) => l.type === 'jungle')) {
      land.modifiers.push({ kind: 'wilds', amount: 1 });
    }
    game.invaderDeck = ['inv-j1'];
    resolveExplore(game);
    expect(game.lands.filter((l) => l.type === 'jungle').every((l) => l.invaders.explorer === 0)).toBe(true);

    const mountain = game.lands.find((l) => l.type === 'mountain')!;
    mountain.invaders.explorer = 2;
    mountain.modifiers.push({ kind: 'disease', amount: 1 });
    game.invaderBuildSlot = 'inv-m1';
    resolveBuild(game);
    expect(mountain.invaders.town).toBe(0);
    expect(mountain.modifiers.find((m) => m.kind === 'disease')!.amount).toBe(0);
  });

  it('counts towns and cities from the board', () => {
    const game = prep(newGame(1));
    game.lands[0].invaders.town = 2;
    game.lands[1].invaders.city = 1;
    expect(townCount(game)).toBe(2);
    expect(cityCount(game)).toBe(1);
  });

  it('slideInvaderSlots shifts cards down the board', () => {
    const game = prep(newGame(1));
    game.invaderRavageSlot = null;
    game.invaderBuildSlot = 'inv-m1';
    game.invaderExploreSlot = 'inv-w1';
    slideInvaderSlots(game);
    expect(game.invaderRavageSlot).toBe('inv-m1');
    expect(game.invaderBuildSlot).toBe('inv-w1');
    expect(game.invaderExploreSlot).toBeNull();
  });

  it('loses the game when the invader deck runs out', () => {
    const game = prep(newGame(1));
    game.invaderDeck = [];
    resolveExplore(game);
    expect(game.winner?.victory).toBe(false);
  });
});
