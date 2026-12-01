import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { GameState } from '../engine/types';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';

let client: SupabaseClient | null = null;

export function supabaseConfigured(): boolean {
  return Boolean(url && anonKey);
}

export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured()) return null;
  if (!client) {
    client = createClient(url, anonKey, { auth: { persistSession: false } });
  }
  return client;
}

export interface CloudGameRow {
  code: string;
  state: GameState;
  updated_at: string;
  spirits: string;
  turn: number;
}

/** Stores a game under a short share code so friends can pick it up. */
export async function saveGameToCloud(code: string, state: GameState): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase is not configured for this build.' };
  const { error } = await supabase.from('games').upsert({
    code,
    state,
    updated_at: new Date().toISOString(),
    spirits: state.spirits.map((s) => s.spiritId).join(','),
    turn: state.turn,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function loadGameFromCloud(code: string): Promise<{ state?: GameState; error?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { error: 'Supabase is not configured for this build.' };
  const { data, error } = await supabase.from('games').select('state').eq('code', code).maybeSingle();
  if (error) return { error: error.message };
  if (!data?.state) return { error: 'No game found for that code.' };
  return { state: data.state as GameState };
}

export function randomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}
