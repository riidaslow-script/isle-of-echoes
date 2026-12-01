import { GameState, LandType, PlayerSetup, SpiritState, SpiritDef, GameConfig } from './types';
import { buildIsland, landDistance } from './board';
import { hashSeed, shuffle } from './rng';
import { SPIRIT_BY_ID } from './data/spirits';
import { INVADER_CARDS, FEAR_CARDS, BLIGHT_CARDS } from './data/fear';
import { MINOR_POWERS, MAJOR_POWERS } from './data/powers';
import { getAdversary } from './data/adversaries';
import { BLIGHT_PER_PLAYER, FEAR_PER_PLAYER, PRESENCE_PER_SPIRIT, GREENROOT_PRESENCE, GAME_VERSION } from './constants';

export function createGame(config: GameConfig): GameState {
  const playerCount = Math.max(1, Math.min(4, config.players.length));
  let rng = hashSeed(config.seed);

  const island = buildIsland(playerCount, config.seed);
  const lands = island.lands;
  rng = island.rng;

  let cardInstanceCounter = 0;
  const cardInstances: GameState['cardInstances'] = {};
  const makeInstance = (defId: string, ownerId?: string) => {
    const id = `ci-${++cardInstanceCounter}`;
    cardInstances[id] = { id, defId, ownerId };
    return id;
  };

  const spirits: SpiritState[] = config.players.map((p, index) => {
    const def = SPIRIT_BY_ID[p.spiritId] ?? SPIRIT_BY_ID.emberstep;
    const hand = def.uniquePowers.map((cardId) => makeInstance(cardId, `${p.spiritId}-${index}`));
    return {
      id: `${p.spiritId}-${index}`,
      spiritId: def.id,
      playerIndex: index,
      isAi: p.isAi,
      name: p.name || def.name,
      energy: def.energyStart,
      presenceSupply: def.id === 'greenroot' ? GREENROOT_PRESENCE : PRESENCE_PER_SPIRIT,
      energyTrackProgress: 1,
      cardTrackProgress: 1,
      hand,
      played: [],
      discard: [],
      forgotten: [],
      growthChoice: null,
      growthPending: 0,
      tempElements: [],
      defeated: false,
      turnsTaken: 0,
    };
  });

  // --- Setup presence -------------------------------------------------------
  const centerLand = Math.floor(lands.length / 2);

  const taken = new Set<number>();
  for (const spirit of spirits) {
    const def = SPIRIT_BY_ID[spirit.spiritId];
    const slots: { type?: LandType; coastal?: boolean }[] = [];
    for (const group of def.startingPresence) {
      for (let i = 0; i < group.count; i++) slots.push({ type: group.type, coastal: group.coastal });
    }
    let placed = 0;
    for (const slot of slots) {
      if (spirit.presenceSupply <= 0) break;
      const candidates = lands
        .filter((l) => !l.presence.includes(spirit.id))
        .filter((l) => (slot.type ? l.type === slot.type : true))
        .filter((l) => (slot.coastal ? l.coastal : true))
        .sort((a, b) => {
          const dA = landDistance(lands, [centerLand], a.id) + (taken.has(a.id) ? 2 : 0);
          const dB = landDistance(lands, [centerLand], b.id) + (taken.has(b.id) ? 2 : 0);
          return dA - dB || a.id - b.id;
        });
      const target = candidates.find((l) => !taken.has(l.id)) ?? candidates[0];
      if (!target) break;
      target.presence.push(spirit.id);
      spirit.presenceSupply--;
      taken.add(target.id);
      placed++;
    }
    void placed;
  }

  // --- Decks ---------------------------------------------------------------
  const minor = shuffle(MINOR_POWERS.map((c) => c.id), rng);
  rng = minor.state;
  const major = shuffle(MAJOR_POWERS.map((c) => c.id), rng);
  rng = major.state;

  const stages: Record<number, string[]> = { 1: [], 2: [], 3: [] };
  for (const card of INVADER_CARDS) stages[card.stage].push(card.id);
  const invaderDeck: string[] = [];
  for (const stage of [1, 2, 3]) {
    const s = shuffle(stages[stage], rng);
    rng = s.state;
    invaderDeck.push(...s.items);
  }

  const fearShuffle = shuffle(FEAR_CARDS.map((c) => c.id), rng);
  rng = fearShuffle.state;
  // Fifteen fear cards: five for each terror level, in order.
  const fearDeck = fearShuffle.items.slice();

  const adversary = getAdversary(config.adversaryId ?? 'none');
  const adversaryLevel = Math.max(0, Math.min(6, config.adversaryLevel ?? 0));
  const adversaryEffects = adversary.levels.find((l) => l.level === adversaryLevel)?.effects ?? {};

  // The healthy blight card holds 2 blight per player; flipping it refills 5 per player.
  const difficultyBlight = (config.difficulty === 'beginner' ? 3 : config.difficulty === 'normal' ? 1 : 0) * playerCount;
  const blightThreshold = Math.max(1, BLIGHT_PER_PLAYER * playerCount + (adversaryEffects.blightThresholdModifier ?? 0));
  const blightPool = BLIGHT_PER_PLAYER * playerCount + difficultyBlight;

  const state: GameState = {
    version: GAME_VERSION,
    config: { ...config, players: config.players.slice(0, playerCount) },
    rng,
    turn: 1,
    phase: 'spirit',
    subPhase: 'none',
    lands,
    spirits,
    activeSpiritIndex: 0,
    minorDeck: minor.items,
    majorDeck: major.items,
    minorDiscard: [],
    majorDiscard: [],
    cardInstances,
    fear: 0,
    fearNeeded: FEAR_PER_PLAYER * playerCount,
    terrorLevel: 1,
    blight: 0,
    blightPool,
    blightCardId: BLIGHT_CARDS[Math.abs(hashSeed(config.seed)) % BLIGHT_CARDS.length].id,
    blightCardRevealed: false,
    blightThreshold,
    invadersRemaining: { explorer: 20 + playerCount * 5, town: 10 + playerCount * 3, city: 8 + playerCount * 2 },
    invaderDeck,
    invaderDiscard: [],
    invaderRavageSlot: null,
    invaderBuildSlot: null,
    invaderExploreSlot: null,
    fearDeck,
    fearDiscard: [],
    fearCardsEarned: 0,
    log: [],
    logCounter: 0,
    pendingChoices: [],
    winner: null,
    cardsPlayedThisTurn: Object.fromEntries(spirits.map((s) => [s.id, [] as string[]])),
    turnFlags: {},
    stats: {
      ravagesSurvived: 0,
      blightAdded: 0,
      fearGenerated: 0,
      invadersDestroyed: 0,
      dahanLost: 0,
      powersPlayed: 0,
    },
    fearPoolTotal: 0,
  };

  extraStartingBlight(state, adversaryEffects.extraStartingBlight ?? 0);
  placeStartingInvaders(state, config.difficulty === 'beginner');
  addLog(state, `The island wakes. ${spirits.map((s) => s.name).join(', ')} rise to defend it.`, 'info');
  if (adversaryLevel > 0) {
    addLog(state, `${adversary.name} (Level ${adversaryLevel}) brings new cruelty.`, 'danger');
  }
  return state;
}

export function addLog(state: GameState, text: string, tone: 'info' | 'danger' | 'good' | 'fear' = 'info'): void {
  state.logCounter += 1;
  state.log.push({ id: state.logCounter, turn: state.turn, phase: state.phase, text, tone });
  if (state.log.length > 400) state.log.splice(0, state.log.length - 400);
}

export function addInvaderPiece(state: GameState, kind: 'explorer' | 'town' | 'city'): boolean {
  if (state.invadersRemaining[kind] <= 0) return false;
  state.invadersRemaining[kind] -= 1;
  return true;
}

export function extraStartingBlight(state: GameState, amount: number): void {
  for (let i = 0; i < amount; i++) {
    const candidates = state.lands.filter((l) => l.blight === 0).sort((a, b) => a.id - b.id);
    if (candidates.length === 0) break;
    candidates[0].blight += 1;
    state.blightPool = Math.max(0, state.blightPool - 1);
    state.blight += 1;
    state.stats.blightAdded += 1;
  }
}

/**
 * Starting invaders, one cluster per spirit board, following the printed board
 * setup: 1 City, 1 Town, 6 Dahan and 1 Blight per board (no Explorers).
 */
export function placeStartingInvaders(state: GameState, gentleStart = false): void {
  const spiritLands = state.lands.filter((l) => l.presence.length > 0);
  const pool = spiritLands.length > 0 ? spiritLands : state.lands;
  const ordered = [...pool].sort((a, b) => a.id - b.id);
  const used = new Set<number>();
  const pickLand = (index: number, type?: LandType) => {
    const preferred = ordered.filter((l) => !used.has(l.id) && (type ? l.type === type : true));
    const land = preferred[0] ?? ordered.filter((l) => !used.has(l.id))[index] ?? ordered[index % ordered.length];
    if (land) used.add(land.id);
    return land;
  };

  for (let board = 0; board < state.spirits.length; board++) {
    const cityLand = pickLand(board * 4, 'jungle');
    const townLand = pickLand(board * 4 + 1, 'mountain');
    const dahanLand = pickLand(board * 4 + 2, 'sands');
    const blightLand = pickLand(board * 4 + 3, 'wetland');
    if (cityLand && !gentleStart) {
      addInvaderPiece(state, 'city');
      cityLand.invaders.city += 1;
    }
    if (townLand) {
      addInvaderPiece(state, 'town');
      townLand.invaders.town += 1;
    }
    if (dahanLand) {
      // The printed boards place Dahan in clusters near the starting invaders.
      dahanLand.dahan += 2;
      if (cityLand) cityLand.dahan += 1;
      let remainingDahan = 6 - 3;
      for (const land of ordered) {
        if (remainingDahan <= 0) break;
        land.dahan += 1;
        remainingDahan -= 1;
      }
    }
    if (blightLand) {
      blightLand.blight += 1;
      state.blight += 1;
      state.blightPool = Math.max(0, state.blightPool - 1);
      state.stats.blightAdded += 1;
    }
  }
  if (state.blight >= state.blightThreshold) state.blightCardRevealed = true;
}

export function defaultPlayers(count: number, spiritIds?: string[]): PlayerSetup[] {
  const defaults = ['emberstep', 'riverwhisper', 'nightveil', 'greenroot'];
  const ids = spiritIds ?? defaults;
  return Array.from({ length: count }, (_, i) => ({
    spiritId: ids[i % ids.length],
    isAi: i > 0,
    name: SPIRIT_BY_ID[ids[i % ids.length]]?.name ?? 'Spirit',
  }));
}

export function spiritDef(state: GameState, spirit: SpiritState): SpiritDef {
  return SPIRIT_BY_ID[spirit.spiritId];
}
