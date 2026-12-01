import { AdversaryDef } from '../types';

/**
 * Adversaries raise the challenge. Each level is cumulative, following the
 * "harder invaders, more fear required" pattern of the source game.
 */
export const ADVERSARIES: AdversaryDef[] = [
  {
    id: 'none',
    name: 'No Adversary',
    levels: [
      { level: 0, difficulty: 0, text: 'The island stands alone.', effects: {} },
    ],
  },
  {
    id: 'ironmarch',
    name: 'The Iron March',
    levels: [
      { level: 0, difficulty: 0, text: 'A disciplined colonial power.', effects: {} },
      { level: 1, difficulty: 1, text: 'Add 1 extra Blight per player to the Blight pool.', effects: {} },
      { level: 2, difficulty: 2, text: 'Build adds 1 extra Town where possible.', effects: { extraTownOnBuild: 1 } },
      { level: 3, difficulty: 3, text: 'Explore adds 1 extra Explorer in each affected land.', effects: { extraTownOnBuild: 1, extraExplorersOnExplore: 1 } },
      { level: 4, difficulty: 4, text: 'Ravage deals +1 damage in lands with Blight.', effects: { extraTownOnBuild: 1, extraExplorersOnExplore: 1, ravageExtraDamage: 1 } },
      { level: 5, difficulty: 5, text: 'Blight threshold is reduced by 1.', effects: { extraTownOnBuild: 1, extraExplorersOnExplore: 1, ravageExtraDamage: 1, blightThresholdModifier: -1 } },
      { level: 6, difficulty: 6, text: 'Escalation: add 1 Town to a land with Invaders. All previous effects apply.', effects: { extraTownOnBuild: 1, extraExplorersOnExplore: 1, ravageExtraDamage: 1, blightThresholdModifier: -1, escalation: 'add-town' } },
    ],
  },
  {
    id: 'deepwater',
    name: 'Deepwater Company',
    levels: [
      { level: 0, difficulty: 0, text: 'Traders who never stopped arriving.', effects: {} },
      { level: 1, difficulty: 1, text: 'Explore adds +1 Explorer in coastal lands.', effects: { extraExplorersOnExplore: 1 } },
      { level: 2, difficulty: 2, text: 'Ravage in coastal lands deals +1 damage.', effects: { extraExplorersOnExplore: 1, ravageExtraDamage: 1 } },
      { level: 3, difficulty: 3, text: 'Blight threshold reduced by 1, +1 Blight at setup.', effects: { extraExplorersOnExplore: 1, ravageExtraDamage: 1, blightThresholdModifier: -1, extraStartingBlight: 1 } },
      { level: 4, difficulty: 4, text: 'Build adds +1 Town in coastal lands.', effects: { extraExplorersOnExplore: 1, ravageExtraDamage: 1, blightThresholdModifier: -1, extraStartingBlight: 1, extraTownOnBuild: 1 } },
      { level: 5, difficulty: 5, text: 'One extra Invader card is added to the deck.', effects: { extraExplorersOnExplore: 1, ravageExtraDamage: 1, blightThresholdModifier: -1, extraStartingBlight: 1, extraTownOnBuild: 1, extraInvaderCard: true } },
      { level: 6, difficulty: 6, text: 'Escalation: add 1 Blight. All previous effects apply.', effects: { extraExplorersOnExplore: 1, ravageExtraDamage: 1, blightThresholdModifier: -1, extraStartingBlight: 1, extraTownOnBuild: 1, extraInvaderCard: true, escalation: 'add-blight' } },
    ],
  },
  {
    id: 'frostbound',
    name: 'The Frostbound Crown',
    levels: [
      { level: 0, difficulty: 0, text: 'An empire that believes the cold is its birthright.', effects: {} },
      { level: 1, difficulty: 1, text: 'Add 1 extra Explorer in each land explored.', effects: { extraExplorersOnExplore: 1 } },
      { level: 2, difficulty: 2, text: 'Cities built give +1 Fear when destroyed? No — Build adds 1 City where a Town already stands.', effects: { extraExplorersOnExplore: 1, extraCityOnBuild: 1 } },
      { level: 3, difficulty: 3, text: 'Ravage deals +1 damage. Blight threshold reduced by 1.', effects: { extraExplorersOnExplore: 1, extraCityOnBuild: 1, ravageExtraDamage: 1, blightThresholdModifier: -1 } },
      { level: 4, difficulty: 4, text: 'You need 4 extra Fear to reach Terror Level 2.', effects: { extraExplorersOnExplore: 1, extraCityOnBuild: 1, ravageExtraDamage: 1, blightThresholdModifier: -1, extraFearToWin: 4 } },
      { level: 5, difficulty: 5, text: '+1 Blight at setup.', effects: { extraExplorersOnExplore: 1, extraCityOnBuild: 1, ravageExtraDamage: 1, blightThresholdModifier: -1, extraFearToWin: 4, extraStartingBlight: 1 } },
      { level: 6, difficulty: 6, text: 'Escalation: add 1 Explorer to every land with Invaders.', effects: { extraExplorersOnExplore: 1, extraCityOnBuild: 1, ravageExtraDamage: 1, blightThresholdModifier: -1, extraFearToWin: 4, extraStartingBlight: 1, escalation: 'add-explorer' } },
    ],
  },
];

export function getAdversary(id: string): AdversaryDef {
  return ADVERSARIES.find((a) => a.id === id) ?? ADVERSARIES[0];
}
