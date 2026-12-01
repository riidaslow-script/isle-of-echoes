import { GameState } from '../engine/types';

const KEY = 'isle-of-echoes:save:v1';
const SETTINGS = 'isle-of-echoes:settings:v1';

export function saveLocal(state: GameState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ savedAt: Date.now(), state }));
  } catch {
    // Storage can be unavailable (private mode); the game still plays in memory.
  }
}

export function loadLocal(): { savedAt: number; state: GameState } | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: number; state: GameState };
    if (!parsed?.state?.lands?.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearLocal(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

export function saveSettings(settings: Record<string, unknown>): void {
  try {
    localStorage.setItem(SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadSettings<T extends Record<string, unknown>>(): T | null {
  try {
    const raw = localStorage.getItem(SETTINGS);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
