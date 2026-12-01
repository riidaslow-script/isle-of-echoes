import React from 'react';
import { GameState } from '../../engine/types';
import { SPIRITS, SPIRIT_BY_ID } from '../../engine/data/spirits';
import { terrorLevelFor } from '../../engine/selectors';
import { Sigil } from '../art';

export function RulesModal({ state, onClose }: { state?: GameState; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal rules-modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h2>How to play Isle of Echoes</h2>
          <button type="button" className="ghost" onClick={onClose}>
            Close
          </button>
        </header>

        <section>
          <h3>The goal</h3>
          <p>
            You are a spirit of the island. Together with your allies you must drive out the invaders before the land is
            ruined. You win as soon as the victory condition for the current <strong>Terror Level</strong> is met:
          </p>
          <ul>
            <li>
              <strong>Terror Level 1:</strong> no invaders at all remain on the island.
            </li>
            <li>
              <strong>Terror Level 2:</strong> no Towns and no Cities remain.
            </li>
            <li>
              <strong>Terror Level 3:</strong> no Cities remain.
            </li>
          </ul>
          <p>
            You lose if the blight pool runs out, if every spirit loses all of its presence, or if the invader deck is
            empty when the invaders would explore.
          </p>
        </section>

        <section>
          <h3>A turn</h3>
          <ol>
            <li>
              <strong>Spirit Phase:</strong> each spirit picks one <em>growth</em> option, gaining energy, cards
              or reclaiming cards, and placing presence. Placing presence advances one of your two tracks (energy income
              or cards playable per turn).
            </li>
            <li>
              <strong>Fast Power Phase:</strong> spend energy to play fast power cards and trigger fast innate powers.
            </li>
            <li>
              <strong>Invader Phase:</strong> blighted island upkeep, fear card (if earned), then <strong>Ravage →
              Build → Explore</strong>, then escalate. Cards slide down one slot each round.
            </li>
            <li>
              <strong>Slow Power Phase:</strong> play slow power cards; they can protect against or avenge the ravage.
            </li>
            <li>
              <strong>Time Passes:</strong> played cards go to your discard pile; defense expires.
            </li>
          </ol>
        </section>

        <section>
          <h3>Invaders</h3>
          <ul>
            <li>Explorers have 1 health and deal 1 damage. Towns have 2 health and deal 2 damage. Cities have 3 health and deal 3 damage.</li>
            <li>
              <strong>Explore:</strong> the revealed card adds explorers to its terrain — coastal lands and lands adjacent
              to a Town or City.
            </li>
            <li>
              <strong>Build:</strong> each land of the card's terrain with invaders gains a Town, or a City if it already
              has a Town.
            </li>
            <li>
              <strong>Ravage:</strong> invaders deal their total damage to the land and Dahan. Defense reduces it, Dahan
              absorb it, and any leftover damage adds 1 Blight. Surviving Dahan strike back for 2 damage each — that damage
              destroys invaders and earns Fear (1 per Town, 2 per City).
            </li>
            <li>Damage is applied to the most valuable invader it can destroy. Blight in an already blighted land cascades into a neighbour.</li>
          </ul>
        </section>

        <section>
          <h3>Elements &amp; thresholds</h3>
          <p>
            Elements come from the cards you have in play and from unlocked track slots. Meeting a card's threshold adds
            its bonus effect; meeting an innate power's threshold lets you unleash it. Innate powers trigger
            automatically when your power phase ends if you have not used them.
          </p>
        </section>

        <section>
          <h3>Fear</h3>
          <p>
            Fear fills a pool. When the pool fills, the invaders draw a Fear card and the Terror Level rises as more fear
            cards are earned. Higher Terror Levels make victory easier.
          </p>
        </section>

        <section>
          <h3>Tokens &amp; keywords</h3>
          <ul>
            <li><strong>Isolated:</strong> the land is skipped by explore, build and ravage this turn.</li>
            <li><strong>Wilds:</strong> prevents exploration in that land.</li>
            <li><strong>Disease:</strong> prevents one build in that land, then is spent.</li>
            <li><strong>Beast:</strong> adds 2 damage to the Dahan counterattack in that land.</li>
            <li><strong>Defend X:</strong> reduces ravage damage in that land this turn.</li>
          </ul>
        </section>

        <section>
          <h3>The spirits</h3>
          <div className="rules-spirits">
            {SPIRITS.map((spirit) => (
              <div key={spirit.id} className="rules-spirit">
                <Sigil kind={spirit.sigil} palette={spirit.palette} size={38} glow={false} />
                <div>
                  <strong>{spirit.name}</strong>
                  <p>{spirit.epithet}</p>
                  <p className="muted">{spirit.specialRules.join(' ')}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {state && (
          <section className="rules-state">
            <h3>Now</h3>
            <p>
              Turn {state.turn} · {state.phase} · Terror Level {terrorLevelFor(state)} · Blight {state.blight}/
              {state.blightThreshold} · Fear {state.fear}/{state.fearNeeded}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}

export function spiritName(spiritId: string): string {
  return SPIRIT_BY_ID[spiritId]?.name ?? spiritId;
}
