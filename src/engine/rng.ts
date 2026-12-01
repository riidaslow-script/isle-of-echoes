// Small deterministic PRNG (mulberry32) so games can be replayed from a seed.
export type RngState = number;

export function nextRandom(state: RngState): { value: number; state: RngState } {
  let a = (state + 0x6d2b79f5) | 0;
  a = Math.imul(a ^ (a >>> 15), 1 | a);
  a = a + (Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
  const value = ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  return { value, state: a | 0 };
}

export function hashSeed(seed: string): RngState {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

export function shuffle<T>(items: T[], state: RngState): { items: T[]; state: RngState } {
  const out = items.slice();
  let s = state;
  for (let i = out.length - 1; i > 0; i--) {
    const r = nextRandom(s);
    s = r.state;
    const j = Math.floor(r.value * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return { items: out, state: s };
}

export function randomInt(state: RngState, maxExclusive: number): { value: number; state: RngState } {
  const r = nextRandom(state);
  return { value: Math.floor(r.value * maxExclusive), state: r.state };
}

export function pick<T>(items: T[], state: RngState): { item: T; state: RngState } {
  const r = randomInt(state, items.length);
  return { item: items[r.value], state: r.state };
}
