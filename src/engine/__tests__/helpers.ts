import { applyAction } from '../actions';
import { activeSpirit, growthOptionsFor, presenceLands, targetableLands } from '../selectors';
import { growthRangeFor } from '../actions';
import { GameConfig, GameState, SpiritState } from '../types';
import { createGame, defaultPlayers } from '../setup';

export const config = (players = 1, seed = 'isle-test', overrides: Partial<GameConfig> = {}): GameConfig => ({
  seed,
  players: defaultPlayers(players),
  adversaryId: 'none',
  adversaryLevel: 0,
  difficulty: 'normal',
  ...overrides,
});

export const newGame = (players = 1, seed = 'isle-test', overrides: Partial<GameConfig> = {}) =>
  createGame(config(players, seed, overrides));

/** Plays through every growth choice so the game reaches the Fast Power phase. */
export function passGrowth(state: GameState): GameState {
  let current = state;
  let guard = 0;
  while (current.phase === 'spirit' && guard++ < 20) {
    const spirit = activeSpirit(current);
    if (!spirit) break;
    const option = growthOptionsFor(spirit)[0];
    current = applyAction(current, { type: 'choose-growth', optionId: option.id });
    let inner = 0;
    while (current.phase === 'spirit' && inner++ < 12) {
      if (current.pendingChoices.length > 0) {
        const choice = current.pendingChoices[0];
        current = applyAction(current, { type: 'resolve-choice', optionId: choice.options[0] });
        continue;
      }
      const sp = activeSpirit(current);
      if (!sp || sp.growthPending <= 0) break;
      const target = growthLand(current, sp);
      if (!target) break;
      current = applyAction(current, { type: 'place-presence', landId: target, track: 'energy' });
    }
    if (current.phase === 'spirit') current = applyAction(current, { type: 'advance' });
  }
  return current;
}

/** A legal land for the active spirit to place presence on during growth. */
export function growthLand(state: GameState, spirit: SpiritState): number | null {
  const range = growthRangeFor(spirit);
  const legal = targetableLands(state, spirit, range === 0 ? 1 : range).filter(
    (id) => !state.lands[id].presence.includes(spirit.id),
  );
  if (legal.length > 0) return legal[0];
  const anyFree = state.lands.find((l) => !l.presence.includes(spirit.id));
  return anyFree ? anyFree.id : null;
}

export const cardIdByName = (state: GameState, spiritId: string, defId: string): string | undefined =>
  state.spirits.find((s) => s.id === spiritId)?.hand.find((id) => state.cardInstances[id]?.defId === defId);

export const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
