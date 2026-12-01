# Isle of Echoes

**A complete, playable, cooperative spirit-defense strategy game for the web.**
You and your allies are spirits of an island. Colonising invaders are arriving by sea and by road. Grow your presence, play power cards, gather fear, and drive them out before the land is ruined.

> Isle of Echoes is an original game **inspired by the mechanics of *Spirit Island*** (R. Eric Reuss / Greater Than Games). All spirit identities, power names, card text, rules wording and artwork here are original; no publisher assets are used. See [Requirements.md](./Requirements.md) for the full research and fidelity notes.

**▶ Play online: <https://isle-of-echoes.pages.dev>** · **Source: <https://github.com/riidaslow-script/isle-of-echoes>**

![The island, your spirits and your hand](./docs/screenshot-game.png)

---

## Play

```bash
npm install
npm run dev          # http://localhost:5173
```

Production build:

```bash
npm run build        # typecheck + static bundle in dist/
npm run preview
```

## What you get

- **6 original spirits** — Emberstep, Riverwhisper, Nightveil, Stoneheart, Skyspeaker, Greenroot — each with 4 unique powers, an innate power with 3 element thresholds, a special rule, its own growth kit and presence tracks.
- **Full turn structure** — Spirit (growth) → Fast Powers → Invader (blighted island → fear → ravage → build → explore → escalate) → Slow Powers → Time Passes.
- **Real invader economy** — explore/build/ravage with defense, Dahan counterattacks, blight and cascading blight, blighted-island upkeep, a 15-card invader deck and a 15-card fear deck across three terror levels.
- **Energy, card plays, elements and thresholds** — plus reclaiming, minor/major power gains, and the "forget a power" cost for majors.
- **AI allies** that play complete games, and **hot-seat multiplayer** for 2–4 humans.
- **Adversaries** with levels 0–6 that change setup, escalation and ravage pressure.
- **Seeded, deterministic games** — share a seed and play the same island.
- **Saves** — autosave in the browser, plus optional Supabase cloud codes so friends can join (`?game=CODE`).
- **Original vector artwork** generated in `src/ui/art.tsx`.

## Controls

| Action | How |
|---|---|
| Choose growth | Click one of the growth cards in the dock |
| Place presence | Click a pulsing land; choose whether presence advances the **Energy** or **Card-play** track first |
| Play a power | Click a card in your hand, then click a highlighted land |
| Unleash an innate | Click the innate button on your spirit panel when its thresholds are lit |
| Advance the invader phase | Click **Resolve: …** for each step |
| Inspect a land | Click it; the summary in the board header shows attack, Dahan, blight and defense |

## Architecture

```
src/engine/   pure deterministic engine (no React): types, rules data, reducers, invader phase, AI
src/ui/       React components, screens and generated SVG art
src/services/ Supabase client + local persistence
```

The engine is a pure function: `applyAction(state, action) → newState`. Everything is serialisable, seeded and replayable, which is what makes the 71 automated tests meaningful.

## Tests

```bash
npm test             # 74 tests
npm run typecheck
npm run build
```

| Suite | Tests |
|---|---|
| `src/engine/__tests__/setup.test.ts` | 13 |
| `src/engine/__tests__/powers.test.ts` | 16 |
| `src/engine/__tests__/invader.test.ts` | 15 |
| `src/engine/__tests__/rules.test.ts` | 18 |
| `src/engine/__tests__/simulation.test.ts` | 3 |
| `src/ui/__tests__/app.test.tsx` | 9 |

## Optional cloud saves (Supabase) and instant sharing (Cloudflare KV)

There are two interchangeable backends behind the same "game code" UI:

1. **Cloudflare Pages Functions + KV** — deployed with this site, no setup needed. Upload the current game to get a 6-character code; friends open `<site>?game=CODE`.
2. **Supabase** — becomes the preferred backend automatically when configured *and* the `games` table exists:
   1. Create a Supabase project and run [`supabase/schema.sql`](./supabase/schema.sql) in the SQL editor.
   2. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   3. Rebuild/redeploy — the app detects the table (`select code from games limit 1`) and uses it instead of KV.

Save files travel too: **Export** in the game writes a JSON save you can send to a friend, and **Load a save file** on the menu imports it.

## Deploy (Cloudflare Pages)

```bash
npm run build
npx wrangler pages deploy dist --project-name isle-of-echoes
```

`public/_redirects` provides SPA routing; `public/_headers` adds long-lived caching for hashed assets.

## Shareable links

| Link | Effect |
|---|---|
| `/?seed=abc123&players=2` | Starts a fresh game from that seed (deterministic island and decks) |
| `/?seed=abc&players=2&spirit=nightveil&adversary=ironmarch&level=3` | Choose spirit, adversary and level |
| `/?game=CODE` | Joins a cloud-saved game (requires Supabase configuration) |
| `/?seed=abc&players=1&sim=6` | Debug/attract mode: lets the AI play the game forward six turns, then shows the board |

## Licence

Code: MIT. Artwork and game content in this repository: original, © the project authors.
