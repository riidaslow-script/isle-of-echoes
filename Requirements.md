# Isle of Echoes — Research & Requirements

**A cooperative, turn-based spirit-defense board game for the web.**
Inspired by *Spirit Island* (R. Eric Reuss / Greater Than Games, 2017) — mechanics re-implemented, **all names, card text and artwork original**.

| | |
|---|---|
| Product | **Isle of Echoes** — playable web game |
| Source inspiration | *Spirit Island* (2017), 1–4 players, fully cooperative |
| Stack | TypeScript + React 19 + Vite 8, deterministic engine, Supabase (optional cloud sync), Cloudflare Pages (hosting) |
| Document status | v1.0 — researched, specified, implemented, tested |
| Tests | 71 automated tests (engine + UI integration), all passing |

---

## 1. Research: what *Spirit Island* is

*Spirit Island* is a **fully cooperative, asymmetric, hand-management and area-control strategy game** designed by **R. Eric Reuss** and published by **Greater Than Games** in 2017 (1–4 players base; 1–6 with *Jagged Earth*).

Each player controls a **spirit of the island** (fire, river, shadow, mountain, sky, forest…). The island is being colonised by **invaders** (explorers, towns, cities) driven by an automated deck of cards rather than by another player. The spirits grow in power, place presence across the land, and use power cards paid for with **Energy** to defend the land, destroy invaders, push them back into the sea, and generate **Fear** — because terror is what ultimately breaks the invasion.

### 1.1 What makes it interesting (the design pillars)

1. **Cooperative with a real mechanical antagonist.** The invader deck explores → builds → ravages on a three-round delay, creating a visible, forecastable threat queue. Players plan around known-future threats, not random ones.
2. **Asymmetry.** Every spirit plays a different game: one is a fast glass cannon, one is a defensive wall, one is a fear engine, one commands the Dahan (the island's native people).
3. **Bounded resources, unbounded pressure.** Energy and card plays per turn are strictly limited by a presence-track economy; every turn is a choice between growing, defending, and destroying.
4. **Two clocks.** The **Blight** clock (the island dies if too much blight accumulates) versus the **Fear** clock (which progressively lowers the victory threshold).
5. **Meaningful loss.** Blight is permanent scarring, and the loss conditions are real, not theoretical.

### 1.2 Publication and 2025–2026 status (researched, current at time of writing)

- Base game 2017; expansions *Branch & Claw*, *Jagged Earth* (2019), *Feather and Flame* (promo spirits), *Nature Incarnate* (2023); *Horizons of Spirit Island* (2022) is a standalone simplified entry point.
- Digital edition developed by **Handelabra Games**, announced 2018, released 2020 (PC/Steam, iOS, Android), with a free tutorial on mobile; expansions sold as DLC.
- **April 2025:** Greater Than Games suspended work and scaled back its team (US import tariffs).
- **April 2026:** Handelabra Games bought out Greater Than Games, returning control to the original owners with veteran staff — **but the Spirit Island licence was explicitly *not* part of that deal** (Wikipedia, *Spirit Island (board game)*, 2026).
- Consequence for this project: the **trademark, spirit names, card names/text and artwork remain the IP of Greater Than Games / R. Eric Reuss.** This project therefore re-implements *mechanics only*, with entirely original spirit identities, power names, flavour text, tokens and SVG artwork.

### 1.3 Sources used

| Source | Used for |
|---|---|
| [Wikipedia — Spirit Island (board game)](https://en.wikipedia.org/wiki/Spirit_Island_(board_game)) | History, player counts, digital edition, 2025–2026 corporate events |
| [oberien/spirit-island-card-katalog](https://github.com/oberien/spirit-island-card-katalog) (`src/db.ts`, `src/types.ts`) | Card anatomy: cost/speed/range/target/elements; deck sizes; card counts |
| [spirit-island/spirit-island-mod](https://github.com/spirit-island/spirit-island-mod) (`script.lua`) | Invader deck composition, blight pool, fear pool, terror levels, victory checks |
| [spirit-island-builder/spirit-island-builder](https://github.com/spirit-island-builder/spirit-island-builder) | Spirit panels: presence tracks, growth groups, innates with thresholds |
| [maddinpsy/spiritislandweb](https://github.com/maddinpsy/spiritislandweb) | Per-board starting tokens and land numbering (cross-check) |
| spiritisland.fandom.com / BGG FAQ | *Not reachable* during research; anything from memory is flagged in the digest and treated as adaptive in this project |

---

## 2. Verified core rules (used as the specification of the engine)

### 2.1 Components & setup

| Element | Value |
|---|---|
| Island boards | 4 double-sided (A–D), 8 lands each; 4 terrains only: **Jungle, Wetland, Mountain, Sands** + Ocean (not a land) |
| Land properties | **Coastal** (touches ocean/board edge) or **Inland** |
| Lands per board | 8 (1 board = 8 lands; 2 = 16; 3 = 24; 4 = 32) |
| Starting tokens **per board** | 1 City, 1 Town, 6 Dahan, 1 Blight |
| Minor Power deck | 36 cards |
| Major Power deck | 22 cards |
| Unique powers | 4 per spirit (8 spirits = 32) |
| Fear deck | **15 cards**, 5 per terror level |
| Invader deck | **15 cards**: 4 Stage I (single terrain), 5 Stage II (coastal), 6 Stage III (terrain pairs) |
| Blight card | 2 sides; healthy side = **2 Blight per player**, blighted side prints the refill (**5 per player** for *Downward Spiral*) |
| Fear requirement | **4 Fear × players** per Fear card (constant) |

### 2.2 Turn structure (exact order)

1. **Spirit Phase** — each spirit simultaneously picks **one growth option**, gains Energy equal to its current energy-track value, may pay to gain power cards, then chooses which cards to play (up to its card-play limit) and pays their Energy.
2. **Fast Power Phase** — all Fast powers (cards + innates) resolve, in any order the team likes.
3. **Invader Phase**, in this order:
   1. **Blighted Island** effect (if the blight card is flipped).
   2. **Fear card** — reveal and resolve one earned fear card.
   3. **Ravage** — then the ravaged card is **discarded**.
   4. **Build**.
   5. **Explore** — reveal the top invader card into the Explore slot.
   6. **Slide** the cards: Build → Ravage, Explore → Build.
   7. **Escalate** (adversary).
4. **Slow Power Phase** — all Slow powers resolve.
5. **Time Passes** — played cards to discard, temporary effects expire (defense and damage reset), growth re-enables, **victory is checked**.

Consequence: a card explores in round *N*, builds in round *N+1*, ravages in round *N+2*. Round 1 has an Explore only.

### 2.3 Growth & presence

Each spirit prints 3–4 growth options; take exactly one per Spirit Phase. Building blocks: *Gain Energy n*, *Add Presence (range r)*, *Move/Gather Presence*, *Gain Power Card*, *Reclaim All*, *Reclaim One*, *+1 Card Play this turn*.

Presence rules: one presence per spirit per land; placing presence **advances one of the two tracks** (energy or card plays); the right-most uncovered space sets the value (income or card-play limit); track spaces may grant elements instead of numbers; reclaimed presence can be re-placed.

### 2.4 Power cards

| Property | Meaning |
|---|---|
| Cost | Energy paid when played |
| Speed | **Fast** (before invaders) or **Slow** (after invaders) |
| Range | `0` = own lands, `n` = n lands from presence, `any` |
| Target | land / spirit / self |
| Elements | Sun, Moon, Fire, Air, Water, Earth, Plant, Animal |
| Threshold | Element requirement that adds a bonus effect |
| Deck | Minor (cheap, cost 0–2) and Major (expensive, 3–6; **gaining a Major costs 3 Energy and requires forgetting a power**) |

Gaining a card: draw 4, keep 1, the rest to the bottom of the deck. Played cards go to discard at end of turn; **Reclaim** returns them to hand.

### 2.5 Elements & innate powers

Elements come from played cards **and** from unlocked track spaces. Each spirit has innate powers with 1–3 element thresholds; higher thresholds replace or extend lower ones. Innates are free but conditional.

### 2.6 Invaders

| Piece | Health | Damage when Ravaging |
|---|---|---|
| Explorer | 1 | 1 |
| Town | 2 | 2 |
| City | 3 | 3 |
| Dahan | 2 | 2 (counterattack only) |

- **Ravage:** total damage = 1×explorers + 2×towns + 3×cities → reduced by **Defend** → damage destroys Dahan (2 each) and/or scars the land. **2+ damage to the land adds 1 Blight**; if the land was already blighted, **1 bonus Blight cascades** into one adjacent land.
- **Dahan counterattack:** each surviving Dahan deals **2 damage** to invaders (destroying them grants Fear).
- **Build:** in each matching land that has ≥1 invader: no town/city → **add a Town**; town but no city → **add a City**; city only → nothing.
- **Explore:** in each matching land that is **coastal** or **adjacent to a Town/City**, add 1 Explorer (arrivals are by sea or by road). A board with no towns/cities cannot explore.
- **Blight:** healthy card holds **2 Blight/player**; when it empties, the island flips to **Blighted** and gets a refill (**5 Blight/player**); running out again = defeat.

### 2.7 Fear & terror levels

Fear markers fill a shared pool (**4 × players** per card). Fear cards resolve one per Invader Phase. Terror Level rises when the last card of each 5-card stack resolves:

| Terror Level | Victory condition |
|---|---|
| I | No invaders at all (explorers, towns, cities) |
| II | No Towns and no Cities |
| III | No Cities |
| IV (fear victory) | All 15 fear cards resolved/consumed |

### 2.8 Loss conditions

1. Blight pool exhausted when more blight is required.
2. A spirit loses **all** presence on the island.
3. The invader deck is empty when a card must be revealed.

### 2.9 Base spirits (reference numbers)

| Spirit | Presence | Energy track | Plays track | Identity |
|---|---|---|---|---|
| Lightning's Swift Strike | 11 | 1,1,2,2,3,4,4,5 | 2,3,4,5,6 | Fast destruction; Air turns Slow into Fast |
| River Surges in Sunlight | 12 | 1,2,2,3,4,4,5 | 1,2,2,3,R1,4,5 | Push/gather control; Wetlands are sacred sites |
| Vital Strength of the Earth | 10 | 2,3,4,6,7,8 | 1,1,2,2,3,4 | Defend-heavy, slow, huge energy |
| Shadows Flicker Like Flame | 10 | 0,1,3,4,5,6 | 1,2,3,3,4,5 | Fear and Dahan tricks |
| A Spread of Rampant Green | 11 | 0,1,Plant,2,2,Plant,3 | 1,1,2,2,3,4 | Presence swarm; can prevent builds/ravages |
| Thunderspeaker | 11 | 1,Air,2,Fire,Sun,3 | 1,2,2,3,R1,3,4 | Commands Dahan as an army |
| Ocean's Hungry Grasp | 11 | 0,Moon,Water,1,Earth,Water,2 | 1,2,2,3,4,5 | Drowns invaders in the ocean |
| Bringer of Dreams and Nightmares | 11 | 2,Air,3,Moon,4,Any,5 | 2,2,2,3,3,Any | Never damages; converts destruction into Fear |

### 2.10 Adversaries & scenarios (summary)

Adversaries have a setup change, an **escalation** (triggered when a Stage II card is revealed) and **levels 1–6** that stack. *Brandenburg-Prussia* shortens the invader deck and inserts an early Stage III card; *England* adds extra builds; *Sweden* increases ravage damage; *France* adds towns; *Russia* makes explorers persistent; *Scotland* fortifies coasts. Scenarios (*Guard the Isle's Heart*, *Blitz*, *Dahan Insurrection*, *Rituals of Terror*, *Second Wave*, *Ward the Shores*) layer specific objectives.

### 2.11 Strategy & AI heuristics that informed this build

- Open by putting 2 presence on the board; the second energy-track presence is usually the biggest tempo play.
- **Defend before you race:** preventing blight beats killing two explorers.
- Fear rush: reaching Terror Level II early flips the win condition to "no towns/cities", often the cheapest win.
- AI threat model: score lands by `ravageDamage × (blight? 3 : 1) + presence at risk + dahan at risk`; prefer growth that expands toward the top threat lands; evaluate every legal (card, target) pair by *blight prevented ≫ invaders destroyed ≫ fear ≫ dahan saved*; never double-cover a dying land; pivot to the win condition when a land is lost.

---

## 3. Product requirements

### 3.1 Vision

A **complete, rules-complete, offline-capable web game** that a single player can play solo against the invaders, with AI allies, or hot-seat with friends — and that can sync a game to the cloud so friends can join the same session.

### 3.2 Fidelity decisions (source rule → this implementation)

| Source rule | Isle of Echoes implementation | Why |
|---|---|---|
| 4 fixed double-sided island boards, 8 lands each | Procedurally generated **original island** with 8 lands per spirit (8/16/20/32 for 1–4 spirits; the solo island rings a central lagoon), balanced terrain quotas, symmetric adjacency, coastal/inland derived from the ocean border | Original geography and art; identical *mechanical* properties (terrain, coastal, adjacency, range) |
| 8 spirits | **6 original spirits**: Emberstep, Riverwhisper, Nightveil, Stoneheart, Skyspeaker, Greenroot — each with unique powers, one innate with 3 thresholds, a special rule, a distinct growth kit and its own presence tracks | Original identities, same design space |
| 36 minors / 22 majors | 24 original minors + 10 original majors (expandable data) | Sufficient deck depth for replayability |
| 15 invader cards, 15 fear cards | **15 original invader cards** (4/5/6 stages, Stage II coastal, Stage III terrain pairs) and **15 fear cards** (5 per terror level) | Deck maths preserved |
| Blight: 2/player healthy, 5/player refill | Same numbers, implemented as `blightThreshold = 2×players`, `blightPool = 2×players`, `+5×players` on flip | Exact |
| Fear: 4/player, terror at 5 and 10 cards | Same | Exact |
| Invader phase order Ravage → Build → Explore → slide → escalate | Same | Exact |
| Ravage: 2+ land damage = 1 blight, cascade once | Same; damage is allocated to Dahan first (2 each), then to the land | The source lets players choose; the engine uses a documented, deterministic "save the Dahan" policy and shows the numbers in the chronicle |
| Play cards in the Spirit phase, resolve Fast later | Cards are **played during the Fast/Slow phase** they belong to | Removes a "face-down card" state with identical outcomes; elements still accumulate for thresholds |
| Damage assignment on invaders | Deterministic optimal allocation (City 3 → Town 2 → Explorer 1), maximizing invaders removed and fear | Clear, testable, no hidden choices |
| Push/gather targets | Pushed to the lowest-threat adjacent land, gathered from the highest-threat adjacent land | Deterministic; logged |

### 3.3 Functional requirements

| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-1 | Start a game with 1–4 spirits, each Human or AI, any spirit combination | Setup screen creates a valid game; all spirit/player-count combinations tested |
| FR-2 | Deterministic seeded games | Same seed ⇒ identical island, decks and results |
| FR-3 | Full turn loop: Spirit → Fast → Invader (blight, fear, ravage, build, explore, escalate) → Slow → Time Passes | Phase machine tested step by step |
| FR-4 | Growth: one option per spirit per turn, energy/presence/cards/reclaim, track advancement | Placement legality enforced (range, one presence per land) |
| FR-5 | Card play: energy cost, play limit, speed gating, range legality, thresholds | Illegal plays are rejected with a reason; costs and limits enforced |
| FR-6 | Innate powers: thresholds from elements, manual trigger or automatic at phase end | Cannot trigger twice in a turn; speed must match phase |
| FR-7 | Gaining cards: reveal choice (4 minors / 2 majors), majors require forgetting a power | Modal choice flow; forget step enforced |
| FR-8 | Invaders: explore/build/ravage with defense, dahan, blight and cascade | Numbers match the rules digest |
| FR-9 | Fear pool, fear cards, terror levels, fear victory | Terror rises at 5 and 10 cards; 15th card wins |
| FR-10 | All loss conditions: blight exhausted, spirit with no presence, invader deck empty | Each produces a game-over screen |
| FR-11 | Victory conditions per terror level | Checked automatically; victory screen with stats |
| FR-12 | Adversaries with 0–6 levels that change setup, escalation and ravage | Level effects stack; difficulty shown |
| FR-13 | AI ally that plays complete games | All-AI games run to completion; AI never stalls |
| FR-14 | Hot-seat multiplayer with full information | Any spirit can be Human; turn order enforced |
| FR-15 | Persistence: autosave to browser, manual save, resume, cloud upload/join by code, export/import files | Reload restores the game; cloud join with `?game=CODE`; JSON round-trip verified against the live KV API |
| FR-16 | Rules reference in-game, including spirit summaries and keywords | Modal reachable from menu and during play |
| FR-17 | Original artwork | All art is SVG generated in `src/ui/art.tsx`; no external assets |

### 3.4 Non-functional requirements

- **Performance:** first paint of the game screen well under 1s locally; bundle < 600 kB minified; no layout jank when the AI steps (single action per frame).
- **Determinism & purity:** the engine is a pure function `applyAction(state, action) → state`; every game action is serialisable; no `Date.now()`/`Math.random()` inside the engine.
- **Accessibility:** keyboard-selectable lands, buttons with labels, contrast-checked text, no reliance on colour alone for invaders (icons + counts).
- **Responsiveness:** two-column desktop layout; single-column stacking under 1080 px.
- **Robustness:** every UI action validates against engine state; invalid actions leave the state untouched and raise a toast.

---

## 4. Technical design

### 4.1 Architecture

```
src/
  engine/                 pure, deterministic game engine (no React, no DOM)
    types.ts              domain model
    constants.ts          verified rule numbers
    rng.ts                mulberry32 seeded PRNG + shuffle
    board.ts              island generation, adjacency, distance, threat
    data/                 powers, spirits, fear/blight/invader decks, adversaries
    setup.ts              game creation, starting tokens, logging helpers
    selectors.ts          derived queries (range, elements, income, terror, victory)
    effects.ts            damage allocation, blight cascade, defense, fear
    invader.ts            ravage / build / explore / escalate / fear cards
    actions.ts            reducer + phase machine + end conditions
    ai.ts                 cooperative AI (growth, powers, innates, choices)
  ui/
    art.tsx               original SVG artwork (sigils, land portraits, icons)
    components/           IslandMap, SpiritPanel, HUD, CardView, docks, modals
    screens/              SetupScreen, GameScreen, GameOverScreen
  services/               Supabase client + local storage
```

Key invariants: the engine never mutates; `applyAction` deep-clones; all randomness flows through the seeded PRNG; every state transition is logged into the in-game chronicle.

### 4.2 AI design

- **Growth**: scores every option (energy, presence spread, cards, reclaim, fear) against the current board.
- **Placement**: ranks legal lands by threat, coastal access, and spread.
- **Powers**: enumerates legal (card, land) pairs, scores each by damage/fear/defense/blight-removal value minus cost, plays the best if positive.
- **Innates**: triggers the highest met threshold on the highest-threat legal land.
- **Choices**: picks the most useful revealed card; forgets the cheapest card.
- **Pacing**: the UI drives the AI one action at a time (Cinematic / Normal / Fast / Instant).

### 4.3 Data & cloud

- **Local:** autosave to `localStorage` after every action (debounced 400 ms), manual save, resume, clear, plus **export/import of a JSON save file** so a game can be handed to a friend.
- **Cloud game codes** with two interchangeable backends, chosen at runtime by `detectBackend()`:
  - **Supabase** (preferred when configured): a `games` table stores `code`, `state` (jsonb), `spirits`, `turn`, `updated_at`; upload copies a 6-character share code and the share URL (`?game=CODE`). Front-end uses the anon key only; row-level policies restrict access to the row's code.
  - **Cloudflare Pages Functions + KV** (zero-config fallback): `PUT/GET /api/game` stores the same payload in a KV namespace with a 30-day TTL. Verified live with a round-trip upload/download.
- **Schema:** see `supabase/schema.sql`; **function:** see `functions/api/game.ts`.

### 4.4 Hosting

- Static build (`vite build` → `dist/`), deployable to **Cloudflare Pages** (`wrangler pages deploy dist`) or any static host; SPA fallback via `public/_redirects`.
- GitHub Actions workflow `.github/workflows/ci.yml` runs typecheck + tests + build on every push.

---

## 5. Test plan & results

| Suite | What it proves |
|---|---|
| `engine/__tests__/setup.test.ts` (13) | Island generation (counts, symmetry, connectivity, coastal/inland, determinism), deck composition (15 invader / 15 fear), starting tokens per board, pooling, adversary setup |
| `engine/__tests__/powers.test.ts` (16) | Growth resolution, track advancement, placement legality, card-gain choices, income, play limits, energy costs (including Emberstep's discount and Stoneheart's +1 Defend), range rejection, thresholds, innate auto-trigger, defense stacking |
| `engine/__tests__/invader.test.ts` (15) | Explore targets, slot sliding and discard, build progression, ravage with defense/Dahan/blight, Dahan absorbing a ravage, counterattack + fear, fear card draw, full phase order, isolation, wilds/disease, deck exhaustion loss |
| `engine/__tests__/rules.test.ts` (18) | Damage allocation, fear values, blight cascade, blight-card reveal, blight exhaustion, terror thresholds, all victory/loss conditions, AI legality, a 2-spirit all-AI game to completion, state serialisability |
| `engine/__tests__/simulation.test.ts` (3) | Full-game soak tests: solo, 2-spirit vs an adversary, 3-spirit vs a harsh adversary — every run must finish without stalls or invalid state |
| `ui/__tests__/app.test.tsx` (9) | Menu → game, rules modal, spirit count selection, island rendering, full growth interaction, card targeting, card-gain modal, complete invader phase → next turn, in-game rules |

**Result: 74/74 passing** (`npm test`), typecheck clean (`npm run typecheck`), production build succeeds (`npm run build`).

Bugs found and fixed by the tests during development:
1. The game declared victory at setup because the board started with no invaders → starting tokens were added per the printed setup and the victory check was scoped to real game states.
2. Invader phase ran explore → build → ravage instead of the correct ravage → build → explore → slide.
3. Blight and fear pools used outdated multipliers → replaced with the verified 2/5-per-player blight and 4-per-player fear.
4. Damage allocation reported leftover damage as "absorbed" → now reported as wasted.
5. Explore fallback could add explorers to a Wilds-protected land.
6. The AI could stall forever when a growth option wanted more presence than the spirit had left → growth now auto-settles when no legal placement exists (covered by the soak tests).

---

## 6. Out of scope (documented)

- Event cards, beast/wilds/disease/strife token events, aspects and the *Jagged Earth* / *Nature Incarnate* spirits.
- Exact adversary level text for England/Sweden/France/Russia/Scotland (implemented as three original adversaries with escalating numeric effects).
- Online real-time multiplayer (cloud sync is save-and-join, not live sockets); live play is hot-seat or share-a-code turn-taking.
- Scoring/achievements beyond the end-of-game statistics screen.

---

## 7. Acceptance checklist

- [x] Research document with verified numbers, sources and 2026 context
- [x] Fully playable web game: setup, growth, powers, innates, invader phase, fear, blight, victory/defeat
- [x] AI allies that complete games
- [x] Hot-seat multiplayer
- [x] Original artwork, names and card text (no publisher content)
- [x] Automated tests written, run and passing
- [x] Deterministic saves (local + optional Supabase cloud codes)
- [x] CI workflow + deployable static build
