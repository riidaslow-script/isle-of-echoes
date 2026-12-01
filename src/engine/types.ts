// Core domain types for Isle of Echoes (a cooperative spirit-defense game).
// The engine is pure and deterministic: every action produces a new GameState.

export type Element =
  | 'sun'
  | 'moon'
  | 'fire'
  | 'air'
  | 'water'
  | 'earth'
  | 'plant'
  | 'animal';

export const ELEMENTS: Element[] = [
  'sun',
  'moon',
  'fire',
  'air',
  'water',
  'earth',
  'plant',
  'animal',
];

export type LandType = 'mountain' | 'wetland' | 'sands' | 'jungle';

export const LAND_TYPES: LandType[] = ['mountain', 'wetland', 'sands', 'jungle'];

export type Speed = 'fast' | 'slow';

export type PowerTargetKind = 'land' | 'self' | 'spirit';

export interface Invaders {
  explorer: number;
  town: number;
  city: number;
}

export interface LandModifier {
  kind: 'isolated' | 'wilds' | 'disease' | 'beast' | 'strife';
  amount: number;
}

export interface Land {
  id: number;
  /** Display number used by invader cards. */
  number: number;
  type: LandType;
  coastal: boolean;
  adjacent: number[];
  invaders: Invaders;
  dahan: number;
  blight: number;
  /** Spirits that have presence in this land (each spirit has at most one). */
  presence: string[];
  /** Temporary defense granted to this land for the current turn. */
  defense: number;
  defenseSource?: string[];
  modifiers: LandModifier[];
}

export type GrowthEffect =
  | { kind: 'gain-energy'; amount: number }
  | { kind: 'gain-power-card' }
  | { kind: 'place-presence'; count: number; range: number | 'any' }
  | { kind: 'move-presence'; count: number; range: number | 'any' }
  | { kind: 'reclaim-all' }
  | { kind: 'reclaim-one' }
  | { kind: 'push-dahan'; count: number; range: number | 'any' }
  | { kind: 'damage'; amount: number; targets: 'invaders' | 'towns-cities' }
  | { kind: 'defend'; amount: number }
  | { kind: 'remove-blight'; amount: number }
  | { kind: 'fear'; amount: number };

export interface GrowthOption {
  id: string;
  label: string;
  description: string;
  effects: GrowthEffect[];
}

export interface PresenceTrackSlot {
  index: number;
  energy?: number;
  cardPlay?: number;
  element?: Element;
  reclaimOne?: boolean;
  /** Slot starts unlocked (used for the first slot of a track). */
  startsUnlocked?: boolean;
}

export interface SpiritTracks {
  energy: PresenceTrackSlot[];
  cardPlay: PresenceTrackSlot[];
}

export type PowerEffect =
  | { kind: 'damage'; amount: number; targets: 'invaders' | 'towns-cities' | 'explorers' }
  | { kind: 'defend'; amount: number }
  | { kind: 'push'; what: 'explorers' | 'towns' | 'invaders'; count: number; distance: number }
  | { kind: 'gather'; what: 'explorers' | 'towns' | 'invaders' | 'dahan'; count: number; distance: number }
  | { kind: 'destroy'; what: 'explorers' | 'towns' | 'cities' | 'invaders'; count: number }
  | { kind: 'fear'; amount: number }
  | { kind: 'energy'; amount: number }
  | { kind: 'gain-power-card' }
  | { kind: 'add-presence'; count: number }
  | { kind: 'remove-blight'; amount: number }
  | { kind: 'add-blight'; amount: number }
  | { kind: 'damage-per'; amount: number; per: 'towns' | 'cities' | 'explorers' | 'dahan-in-land' }
  | { kind: 'protect-dahan' }
  | { kind: 'skip-ravage' }
  | { kind: 'skip-build' }
  | { kind: 'isolate' }
  | { kind: 'add-token'; token: LandModifier['kind']; count: number }
  | { kind: 'heal-dahan' }
  | { kind: 'repeat'; times: number; effects: PowerEffect[] }
  | { kind: 'conditional'; condition: ConditionalCheck; effects: PowerEffect[]; text: string };

export type ConditionalCheck =
  | { kind: 'land-has'; what: 'towns' | 'cities' | 'dahan' | 'blight' }
  | { kind: 'land-type'; type: LandType }
  | { kind: 'land-is'; coastal: boolean };

export interface PowerCardDef {
  id: string;
  name: string;
  spiritId?: string;
  cost: number;
  speed: Speed;
  range: number | 'any';
  target: PowerTargetKind;
  elements: Element[];
  major?: boolean;
  text: string;
  effects: PowerEffect[];
  threshold?: { elements: Partial<Record<Element, number>>; effects: PowerEffect[]; text: string };
}

export interface InnatePowerDef {
  id: string;
  spiritId: string;
  name: string;
  speed: Speed;
  range: number | 'any';
  text: string;
  levels: {
    elements: Partial<Record<Element, number>>;
    text: string;
    effects: PowerEffect[];
  }[];
}

export interface SpiritDef {
  id: string;
  name: string;
  epithet: string;
  color: string;
  palette: [string, string, string];
  complexity: 'low' | 'moderate' | 'high';
  energyStart: number;
  cardsStart: number;
  /** Starting presence placements. */
  startingPresence: { type?: LandType; coastal?: boolean; count: number }[];
  startingDahan: { count: number; type?: LandType; coastal?: boolean }[];
  tracks: SpiritTracks;
  growth: GrowthOption[];
  specialRules: string[];
  uniquePowers: string[];
  innates: string[];
  sigil: 'flame' | 'wave' | 'eye' | 'stone' | 'spear' | 'leaf';
  /** Extra cards gained per turn from tracks (derived, kept for UI). */
  reclaimOneSlot: number;
}

export interface SpiritState {
  id: string;
  spiritId: string;
  playerIndex: number;
  isAi: boolean;
  name: string;
  energy: number;
  presenceSupply: number;
  energyTrackProgress: number;
  cardTrackProgress: number;
  hand: string[];
  played: string[];
  discard: string[];
  forgotten: string[];
  growthChoice: string | null;
  growthPending: number;
  tempElements: Element[];
  defeated: boolean;
  turnsTaken: number;
}

export type Phase =
  | 'setup'
  | 'spirit'
  | 'fast-powers'
  | 'invader'
  | 'slow-powers'
  | 'time-passes'
  | 'game-over';

export type SubPhase =
  | 'none'
  | 'blighted-island'
  | 'fear'
  | 'explore'
  | 'build'
  | 'ravage'
  | 'escalate';

export interface InvaderCardDef {
  id: string;
  stage: 1 | 2 | 3;
  terrains: LandType[];
  coastalOnly?: boolean;
  actions: { explore: boolean; build: boolean; ravage: boolean };
  escalate?: string;
}

export interface BlightCardDef {
  id: string;
  name: string;
  text: string;
  onReveal: PowerEffect[];
  perTurn?: string;
}

export interface AdversaryEffects {
  extraFearToWin?: number;
  extraStartingBlight?: number;
  extraExplorersOnExplore?: number;
  extraTownOnBuild?: number;
  extraCityOnBuild?: number;
  ravageExtraDamage?: number;
  blightThresholdModifier?: number;
  escalation?: 'add-town' | 'add-explorer' | 'add-blight';
  extraInvaderCard?: boolean;
}

export interface AdversaryDef {
  id: string;
  name: string;
  levels: {
    level: number;
    difficulty: number;
    text: string;
    effects: AdversaryEffects;
  }[];
}

export interface PlayerSetup {
  spiritId: string;
  isAi: boolean;
  name: string;
}

export interface GameConfig {
  seed: string;
  players: PlayerSetup[];
  adversaryId: string;
  adversaryLevel: number;
  difficulty: 'beginner' | 'normal' | 'hard' | 'nightmare';
}

export interface LogEntry {
  id: number;
  phase: Phase;
  turn: number;
  text: string;
  tone: 'info' | 'danger' | 'good' | 'fear';
}

export interface PendingChoice {
  kind: 'gain-power-card' | 'forget-power' | 'reclaim';
  spiritId: string;
  deck?: 'minor' | 'major';
  options: string[];
  /** For gain-power-card, the cards revealed to choose from. */
  prompt: string;
  min: number;
  max: number;
  afterChoice?: 'forget';
}

export interface CardInstance {
  id: string;
  defId: string;
  ownerId?: string;
}

export interface GameStats {
  ravagesSurvived: number;
  blightAdded: number;
  fearGenerated: number;
  invadersDestroyed: number;
  dahanLost: number;
  powersPlayed: number;
}

export interface GameState {
  version: number;
  config: GameConfig;
  rng: number;
  turn: number;
  phase: Phase;
  subPhase: SubPhase;
  lands: Land[];
  spirits: SpiritState[];
  activeSpiritIndex: number;
  minorDeck: string[];
  majorDeck: string[];
  minorDiscard: string[];
  majorDiscard: string[];
  cardInstances: Record<string, CardInstance>;
  fear: number;
  fearNeeded: number;
  terrorLevel: number;
  blight: number;
  blightPool: number;
  blightCardId: string;
  blightCardRevealed: boolean;
  blightThreshold: number;
  invadersRemaining: { explorer: number; town: number; city: number };
  invaderDeck: string[];
  invaderDiscard: string[];
  invaderRavageSlot: string | null;
  invaderBuildSlot: string | null;
  invaderExploreSlot: string | null;
  fearDeck: string[];
  fearDiscard: string[];
  fearCardsEarned: number;
  log: LogEntry[];
  logCounter: number;
  pendingChoices: PendingChoice[];
  winner: null | { victory: boolean; reason: string; terrorLevel?: number };
  /** Cards each spirit has played this turn, per spirit id. */
  cardsPlayedThisTurn: Record<string, string[]>;
  /** Per-turn flags (skip keys, innate use, last explored card, ...). */
  turnFlags: Record<string, string | boolean>;
  stats: GameStats;
  /** Fear generated but not yet converted into a card. */
  fearPoolTotal: number;
}
