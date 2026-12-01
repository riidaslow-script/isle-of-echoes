/**
 * Cloudflare Pages Function: a tiny key/value store for shared game codes.
 *
 *   GET  /api/game?code=ABC123  -> { state }
 *   PUT  /api/game              { code, state }  -> { ok: true }
 *
 * Codes expire after 30 days. This is the fallback backend used when Supabase
 * is not configured; the client uses the same interface for either backend.
 */

interface Env {
  ISLE_GAMES: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  };
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, PUT, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS },
  });

const normalise = (code: string | null) =>
  (code ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

type Context = { request: Request; env: Env };

export const onRequestOptions = async () => new Response(null, { status: 204, headers: CORS });

export const onRequestGet = async ({ request, env }: Context) => {
  const url = new URL(request.url);
  const code = normalise(url.searchParams.get('code'));
  if (!code) return json({ error: 'A game code is required.' }, 400);
  if (code === 'PING') return json({ ok: true, backend: 'kv' });
  const raw = await env.ISLE_GAMES.get(`game:${code}`);
  if (!raw) return json({ error: 'No game found for that code.' }, 404);
  return new Response(raw, {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS },
  });
};

export const onRequestPut = async ({ request, env }: Context) => {
  let body: { code?: string; state?: unknown };
  try {
    body = (await request.json()) as { code?: string; state?: unknown };
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400);
  }
  const code = normalise(body.code ?? null);
  const state = body.state as { turn?: number; spirits?: unknown[] } | undefined;
  if (!code || code.length < 4) return json({ error: 'A game code of at least 4 characters is required.' }, 400);
  if (!state || !Array.isArray(state.spirits)) return json({ error: 'A valid game state is required.' }, 400);
  const payload = JSON.stringify({ state, savedAt: Date.now(), turn: state.turn ?? 0 });
  if (payload.length > 400000) return json({ error: 'Game state is too large to share.' }, 413);
  await env.ISLE_GAMES.put(`game:${code}`, payload, { expirationTtl: 60 * 60 * 24 * 30 });
  return json({ ok: true, code });
};

export const onRequest = async (context: Context) => {
  const method = context.request.method.toUpperCase();
  if (method === 'GET') return onRequestGet(context);
  if (method === 'PUT' || method === 'POST') return onRequestPut(context);
  if (method === 'OPTIONS') return onRequestOptions();
  return json({ error: 'Method not allowed.' }, 405);
};
