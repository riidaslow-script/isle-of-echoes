import { InvaderCardDef, BlightCardDef } from '../types';

/**
 * The 15-card invader deck: four Stage I cards (one terrain each), five Stage II
 * cards (coastal lands), and six Stage III cards naming two terrains.
 * A card explores the round it is revealed, builds the next round and ravages
 * the round after that.
 */
export const INVADER_CARDS: InvaderCardDef[] = [
  { id: 'inv-w1', stage: 1, terrains: ['wetland'], actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-m1', stage: 1, terrains: ['mountain'], actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-j1', stage: 1, terrains: ['jungle'], actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-s1', stage: 1, terrains: ['sands'], actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-w2', stage: 2, terrains: ['wetland'], coastalOnly: true, actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-m2', stage: 2, terrains: ['mountain'], coastalOnly: true, actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-j2', stage: 2, terrains: ['jungle'], coastalOnly: true, actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-s2', stage: 2, terrains: ['sands'], coastalOnly: true, actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-c2', stage: 2, terrains: ['jungle', 'wetland', 'mountain', 'sands'], coastalOnly: true, actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-mw3', stage: 3, terrains: ['mountain', 'wetland'], actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-jw3', stage: 3, terrains: ['jungle', 'wetland'], actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-sw3', stage: 3, terrains: ['sands', 'wetland'], actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-mj3', stage: 3, terrains: ['mountain', 'jungle'], actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-sm3', stage: 3, terrains: ['sands', 'mountain'], actions: { explore: true, build: true, ravage: true } },
  { id: 'inv-js3', stage: 3, terrains: ['jungle', 'sands'], actions: { explore: true, build: true, ravage: true } },
];

export const INVADER_DECK_SIZE = INVADER_CARDS.length;

/** Which lands a fear effect applies to. */
export type FearScope = 'presence' | 'all' | 'invader-lands' | 'dahan-lands';

export type FearEffect =
  | { kind: 'push'; what: 'explorers' | 'invaders'; count: number; scope: FearScope }
  | { kind: 'skip-build'; scope: FearScope }
  | { kind: 'destroy'; what: 'explorers' | 'towns'; count: number; scope: FearScope }
  | { kind: 'defend'; amount: number; scope: FearScope }
  | { kind: 'energy'; amount: number }
  | { kind: 'fear'; amount: number }
  | { kind: 'remove-blight'; amount: number; scope: FearScope }
  | { kind: 'damage'; amount: number; scope: FearScope };

export interface FearCard {
  id: string;
  name: string;
  /** All tiers at or below the current Terror Level resolve, in order. */
  tiers: { terrorLevel: 1 | 2 | 3; text: string; effects: FearEffect[] }[];
}

/** Fifteen fear cards, five for each terror level. */
export const FEAR_CARDS: FearCard[] = [
  {
    id: 'fear-1',
    name: 'Whispers in the Dark',
    tiers: [
      { terrorLevel: 1, text: 'Push 1 Explorer from each land with your presence.', effects: [{ kind: 'push', what: 'explorers', count: 1, scope: 'presence' }] },
      { terrorLevel: 2, text: 'Then: Push 1 Explorer from every land.', effects: [{ kind: 'push', what: 'explorers', count: 1, scope: 'all' }] },
      { terrorLevel: 3, text: 'Then: Push 1 invader from every occupied land.', effects: [{ kind: 'push', what: 'invaders', count: 1, scope: 'invader-lands' }] },
    ],
  },
  {
    id: 'fear-2',
    name: 'The Settlers Falter',
    tiers: [
      { terrorLevel: 1, text: 'Skip the next Build in a land with your presence.', effects: [{ kind: 'skip-build', scope: 'presence' }] },
      { terrorLevel: 2, text: 'Then: Skip the next Build in all lands with your presence.', effects: [{ kind: 'skip-build', scope: 'presence' }] },
      { terrorLevel: 3, text: 'Then: Skip the next Build everywhere.', effects: [{ kind: 'skip-build', scope: 'all' }] },
    ],
  },
  {
    id: 'fear-3',
    name: 'Nightmares Take Root',
    tiers: [
      { terrorLevel: 1, text: 'Destroy 1 Explorer in each land with your presence.', effects: [{ kind: 'destroy', what: 'explorers', count: 1, scope: 'presence' }] },
      { terrorLevel: 2, text: 'Then: Destroy 1 Explorer in every occupied land.', effects: [{ kind: 'destroy', what: 'explorers', count: 1, scope: 'invader-lands' }] },
      { terrorLevel: 3, text: 'Then: Destroy 1 Town in every occupied land.', effects: [{ kind: 'destroy', what: 'towns', count: 1, scope: 'invader-lands' }] },
    ],
  },
  {
    id: 'fear-4',
    name: 'Rumours of Rebellion',
    tiers: [
      { terrorLevel: 1, text: 'Defend 2 in each land with your presence.', effects: [{ kind: 'defend', amount: 2, scope: 'presence' }] },
      { terrorLevel: 2, text: 'Then: Defend 2 in every land with invaders.', effects: [{ kind: 'defend', amount: 2, scope: 'invader-lands' }] },
      { terrorLevel: 3, text: 'Then: Defend 2 in every land.', effects: [{ kind: 'defend', amount: 2, scope: 'all' }] },
    ],
  },
  {
    id: 'fear-5',
    name: 'A Season of Despair',
    tiers: [
      { terrorLevel: 1, text: 'Gain 2 Energy.', effects: [{ kind: 'energy', amount: 2 }] },
      { terrorLevel: 2, text: 'Then: Remove 1 Blight from each land with your presence.', effects: [{ kind: 'remove-blight', amount: 1, scope: 'presence' }] },
      { terrorLevel: 3, text: 'Then: Remove 1 Blight from every land.', effects: [{ kind: 'remove-blight', amount: 1, scope: 'all' }] },
    ],
  },
  {
    id: 'fear-6',
    name: 'The Hunt Turns',
    tiers: [
      { terrorLevel: 1, text: '1 Damage to invaders in each land with Dahan.', effects: [{ kind: 'damage', amount: 1, scope: 'dahan-lands' }] },
      { terrorLevel: 2, text: '2 Damage to invaders in each land with Dahan.', effects: [{ kind: 'damage', amount: 2, scope: 'dahan-lands' }] },
      { terrorLevel: 3, text: 'Then: 2 Damage to invaders in every occupied land.', effects: [{ kind: 'damage', amount: 2, scope: 'invader-lands' }] },
    ],
  },
  {
    id: 'fear-7',
    name: 'Old Songs Return',
    tiers: [
      { terrorLevel: 1, text: 'Defend 3 in a land with Dahan.', effects: [{ kind: 'defend', amount: 3, scope: 'dahan-lands' }] },
      { terrorLevel: 2, text: 'Then: Defend 3 in every land with Dahan.', effects: [{ kind: 'defend', amount: 3, scope: 'dahan-lands' }] },
      { terrorLevel: 3, text: 'Then: 1 Damage to invaders in every occupied land and 1 Fear.', effects: [{ kind: 'damage', amount: 1, scope: 'invader-lands' }, { kind: 'fear', amount: 1 }] },
    ],
  },
  {
    id: 'fear-8',
    name: 'The Water Rises',
    tiers: [
      { terrorLevel: 1, text: 'Push 1 Explorer out of every land with your presence.', effects: [{ kind: 'push', what: 'explorers', count: 1, scope: 'presence' }] },
      { terrorLevel: 2, text: 'Then: Push 1 Explorer out of every occupied land.', effects: [{ kind: 'push', what: 'explorers', count: 1, scope: 'invader-lands' }] },
      { terrorLevel: 3, text: 'Then: Destroy 1 Explorer in every occupied land.', effects: [{ kind: 'destroy', what: 'explorers', count: 1, scope: 'invader-lands' }] },
    ],
  },
  {
    id: 'fear-9',
    name: 'Supply Lines Crumble',
    tiers: [
      { terrorLevel: 1, text: 'Skip the next Build in a land with invaders.', effects: [{ kind: 'skip-build', scope: 'invader-lands' }] },
      { terrorLevel: 2, text: 'Then: Remove 1 Blight from a land with your presence.', effects: [{ kind: 'remove-blight', amount: 1, scope: 'presence' }] },
      { terrorLevel: 3, text: 'Then: Destroy 1 Town in every land with Dahan.', effects: [{ kind: 'destroy', what: 'towns', count: 1, scope: 'dahan-lands' }] },
    ],
  },
  {
    id: 'fear-10',
    name: 'A Wall of Fog',
    tiers: [
      { terrorLevel: 1, text: 'Skip the next Build in every land with Dahan.', effects: [{ kind: 'skip-build', scope: 'dahan-lands' }] },
      { terrorLevel: 2, text: 'Then: Defend 4 in each land with your presence.', effects: [{ kind: 'defend', amount: 4, scope: 'presence' }] },
      { terrorLevel: 3, text: 'Then: 3 Damage to invaders in every occupied land.', effects: [{ kind: 'damage', amount: 3, scope: 'invader-lands' }] },
    ],
  },
  {
    id: 'fear-11',
    name: 'The Colonists Argue',
    tiers: [
      { terrorLevel: 1, text: 'Gain 1 Energy and 1 Fear.', effects: [{ kind: 'energy', amount: 1 }, { kind: 'fear', amount: 1 }] },
      { terrorLevel: 2, text: 'Then: Skip the next Build in every occupied land.', effects: [{ kind: 'skip-build', scope: 'invader-lands' }] },
      { terrorLevel: 3, text: 'Then: Destroy 1 Town in every occupied land.', effects: [{ kind: 'destroy', what: 'towns', count: 1, scope: 'invader-lands' }] },
    ],
  },
  {
    id: 'fear-12',
    name: 'Every Shadow Watches',
    tiers: [
      { terrorLevel: 1, text: '1 Fear. Push 1 Explorer from every land with your presence.', effects: [{ kind: 'fear', amount: 1 }, { kind: 'push', what: 'explorers', count: 1, scope: 'presence' }] },
      { terrorLevel: 2, text: 'Then: 2 Damage to invaders in each land with your presence.', effects: [{ kind: 'damage', amount: 2, scope: 'presence' }] },
      { terrorLevel: 3, text: 'Then: 2 Damage to invaders in every occupied land.', effects: [{ kind: 'damage', amount: 2, scope: 'invader-lands' }] },
    ],
  },
  {
    id: 'fear-13',
    name: 'The Forest Breathes',
    tiers: [
      { terrorLevel: 1, text: 'Remove 1 Blight from a blighted land.', effects: [{ kind: 'remove-blight', amount: 1, scope: 'all' }] },
      { terrorLevel: 2, text: 'Then: Defend 3 in every land with Dahan.', effects: [{ kind: 'defend', amount: 3, scope: 'dahan-lands' }] },
      { terrorLevel: 3, text: 'Then: Destroy 1 Explorer in every occupied land and remove 1 Blight everywhere.', effects: [{ kind: 'destroy', what: 'explorers', count: 1, scope: 'invader-lands' }, { kind: 'remove-blight', amount: 1, scope: 'all' }] },
    ],
  },
  {
    id: 'fear-14',
    name: 'Panic in the Ranks',
    tiers: [
      { terrorLevel: 1, text: 'Push 1 Explorer from each land with your presence.', effects: [{ kind: 'push', what: 'explorers', count: 1, scope: 'presence' }] },
      { terrorLevel: 2, text: 'Then: 2 Damage to invaders in each land with Dahan.', effects: [{ kind: 'damage', amount: 2, scope: 'dahan-lands' }] },
      { terrorLevel: 3, text: 'Then: Destroy 1 Town and 1 Explorer in every occupied land.', effects: [{ kind: 'destroy', what: 'towns', count: 1, scope: 'invader-lands' }, { kind: 'destroy', what: 'explorers', count: 1, scope: 'invader-lands' }] },
    ],
  },
  {
    id: 'fear-15',
    name: 'The Island Remembers',
    tiers: [
      { terrorLevel: 1, text: 'Gain 2 Energy.', effects: [{ kind: 'energy', amount: 2 }] },
      { terrorLevel: 2, text: 'Then: 1 Fear and Defend 3 in every land with your presence.', effects: [{ kind: 'fear', amount: 1 }, { kind: 'defend', amount: 3, scope: 'presence' }] },
      { terrorLevel: 3, text: 'Then: 4 Damage to invaders in every occupied land.', effects: [{ kind: 'damage', amount: 4, scope: 'invader-lands' }] },
    ],
  },
];

export const BLIGHT_CARDS: BlightCardDef[] = [
  {
    id: 'blight-1',
    name: 'Downward Spiral',
    text: 'Each Spirit destroys 1 Presence at the start of each Invader Phase.',
    onReveal: [],
    perTurn: 'Each Spirit destroys 1 Presence.',
  },
  {
    id: 'blight-2',
    name: 'Memory Fades to Dust',
    text: 'At the start of each Invader Phase, each Spirit loses a power or destroys a Presence.',
    onReveal: [{ kind: 'fear', amount: 2 }],
    perTurn: 'Each Spirit loses a power or a Presence.',
  },
  {
    id: 'blight-3',
    name: 'A Thousand Silent Groves',
    text: 'At the start of each Invader Phase, add 1 Explorer to a land with your presence.',
    onReveal: [],
    perTurn: 'Add 1 Explorer to a land with your presence.',
  },
];
