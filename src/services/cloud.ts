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
  if (!client) client = createClient(url, anonKey, { auth: { persistSession: false } });
  return client;
}

export async function supabaseTableReady(): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  const { error } = await supabase.from('games').select('code').limit(1);
  return !error;
}

let kvCache: boolean | null = null;

export async function kvBackendReady(): Promise<boolean> {
  if (kvCache !== null) return kvCache;
  try {
    const res = await fetch('/api/game?code=PING', { headers: { accept: 'application/json' } });
    kvCache = res.ok;
  } catch {
    kvCache = false;
  }
  return kvCache;
}

export type CloudBackend = 'supabase' | 'kv' | 'none';

export async function detectBackend(): Promise<CloudBackend> {
  if (supabaseConfigured() && (await supabaseTableReady())) return 'supabase';
  if (await kvBackendReady()) return 'kv';
  return 'none';
}

export async function saveGameToCloud(code: string, state: GameState): Promise<{ ok: boolean; error?: string; backend?: CloudBackend }> {
  const backend = await detectBackend();
  if (backend === 'supabase') {
    const supabase = getSupabase()!;
    const { error } = await supabase.from('games').upsert({
      code,
      state,
      updated_at: new Date().toISOString(),
      spirits: state.spirits.map((s) => s.spiritId).join(','),
      turn: state.turn,
    });
    return error ? { ok: false, error: error.message, backend } : { ok: true, backend };
  }
  if (backend === 'kv') {
    try {
      const res = await fetch('/api/game', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code, state }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        return { ok: false, error: body.error ?? 'Upload failed (' + res.status + ').', backend };
      }
      return { ok: true, backend };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Upload failed.', backend };
    }
  }
  return { ok: false, error: 'No cloud backend is available for this build.', backend };
}

export async function loadGameFromCloud(code: string): Promise<{ state?: GameState; error?: string; backend?: CloudBackend }> {
  const backend = await detectBackend();
  if (backend === 'supabase') {
    const supabase = getSupabase()!;
    const { data, error } = await supabase.from('games').select('state').eq('code', code).maybeSingle();
    if (error) return { error: error.message, backend };
    if (!data?.state) return { error: 'No game found for that code.', backend };
    return { state: data.state as GameState, backend };
  }
  if (backend === 'kv') {
    try {
      const res = await fetch('/api/game?code=' + encodeURIComponent(code), { headers: { accept: 'application/json' } });
      const body = (await res.json().catch(() => ({}))) as { state?: GameState; error?: string };
      if (!res.ok || !body.state) return { error: body.error ?? 'No game found for that code.', backend };
      return { state: body.state, backend };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Download failed.', backend };
    }
  }
  return { error: 'Cloud games are not available in this build.', backend };
}

export function randomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}
