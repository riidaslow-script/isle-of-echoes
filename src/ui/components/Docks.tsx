import React from 'react';
import { GameState, SpiritState } from '../../engine/types';
import { cardsPlayable, cardDefOf, growthOptionsFor, energyIncome, elementsInPlay, innatesFor, meetsThreshold } from '../../engine/selectors';
import { growthRangeFor } from '../../engine/actions';
import { cardTargetLands } from '../../engine/actions';
import { CardView } from './CardView';
import { ElementGlyph, EnergyIcon, Sigil } from '../art';
import { SPIRIT_BY_ID } from '../../engine/data/spirits';
import { ELEMENT_LABELS } from '../../engine/constants';

export function GrowthDock({
  state,
  active,
  humanTurn,
  onChoose,
  placementTrack,
  setPlacementTrack,
  onSkip,
}: {
  state: GameState;
  active?: SpiritState;
  humanTurn: boolean;
  onChoose: (optionId: string) => void;
  placementTrack: 'energy' | 'card';
  setPlacementTrack: (t: 'energy' | 'card') => void;
  onSkip: () => void;
}) {
  if (!active) return null;
  const def = SPIRIT_BY_ID[active.spiritId];
  const options = growthOptionsFor(active);
  const placing = active.growthPending > 0;
  return (
    <div className="dock-inner growth-dock">
      <div className="dock-heading">
        <Sigil kind={def.sigil} palette={def.palette} size={34} glow={false} />
        <div>
          <h3>{def.name} — Growth</h3>
          <p>
            Energy {active.energy} (+{energyIncome(active)}/turn) · Presence in supply {active.presenceSupply}
          </p>
        </div>
      </div>

      {!humanTurn && <div className="thinking">AI is choosing growth…</div>}

      {humanTurn && !active.growthChoice && (
        <div className="growth-options">
          {options.map((option) => (
            <button key={option.id} type="button" className="growth-option" onClick={() => onChoose(option.id)}>
              <strong>{option.label}</strong>
              <span>{option.description}</span>
              <em>
                {option.effects
                  .map((e) => (e.kind === 'place-presence' ? `place ${e.count} presence` : e.kind.replace('-', ' ')))
                  .join(' · ')}
              </em>
            </button>
          ))}
        </div>
      )}

      {humanTurn && active.growthChoice && placing && (
        <div className="placement-prompt">
          <p>
            Place {active.growthPending} presence — click a highlighted land (range {String(growthRangeFor(active))}).
            Advancing a track unlocks new energy or card plays.
          </p>
          <div className="track-toggle">
            <button
              type="button"
              className={placementTrack === 'energy' ? 'chip active' : 'chip'}
              onClick={() => setPlacementTrack('energy')}
            >
              <EnergyIcon size={12} /> Energy track
            </button>
            <button
              type="button"
              className={placementTrack === 'card' ? 'chip active' : 'chip'}
              onClick={() => setPlacementTrack('card')}
            >
              ▦ Card-play track
            </button>
          </div>
        </div>
      )}

      {humanTurn && active.growthChoice && !placing && (
        <div className="placement-prompt">
          <p>Growth resolved.</p>
          <button type="button" className="primary" onClick={onSkip}>
            Continue to Fast Powers
          </button>
        </div>
      )}
    </div>
  );
}

export function PhaseDock({
  state,
  active,
  humanTurn,
  selectedCard,
  onCardClick,
  onEndPhase,
  onCancelSelect,
}: {
  state: GameState;
  active?: SpiritState;
  humanTurn: boolean;
  selectedCard: string | null;
  onCardClick: (cardId: string) => void;
  onEndPhase: () => void;
  onCancelSelect: () => void;
}) {
  if (!active) return null;
  const played = state.cardsPlayedThisTurn[active.id]?.length ?? 0;
  const limit = cardsPlayable(active);
  const elements = elementsInPlay(state, active);
  const speed = state.phase === 'fast-powers' ? 'fast' : 'slow';
  const hand = active.hand.filter((id) => cardDefOf(state, id)?.speed === speed);
  const otherHand = active.hand.filter((id) => cardDefOf(state, id)?.speed !== speed);
  return (
    <div className="dock-inner phase-dock">
      <div className="dock-heading">
        <div>
          <h3>{active.name} — {speed === 'fast' ? 'Fast' : 'Slow'} Powers</h3>
          <p>
            Cards played {played}/{limit} · Energy {active.energy} ·{' '}
            {Object.entries(elements)
              .filter(([, n]) => (n as number) > 0)
              .map(([el, n]) => `${n}${ELEMENT_LABELS[el as keyof typeof ELEMENT_LABELS]}`)
              .join(' ')}
          </p>
        </div>
        <div className="element-inline">
          {Object.entries(elements)
            .filter(([, n]) => (n as number) > 0)
            .map(([el, n]) => (
              <span key={el} className="element-chip">
                <ElementGlyph element={el as never} size={11} />
                {n}
              </span>
            ))}
        </div>
      </div>

      {!humanTurn && <div className="thinking">AI is resolving its powers…</div>}

      {humanTurn && (
        <>
          {selectedCard && (
            <div className="targeting-banner">
              Choose a highlighted land for <strong>{cardDefOf(state, selectedCard)?.name}</strong>.
              <button type="button" className="link" onClick={onCancelSelect}>
                Cancel
              </button>
            </div>
          )}
          <div className="hand-row">
            {hand.map((id) => {
              const def = cardDefOf(state, id);
              if (!def) return null;
              const cost = cardDefFor(active, state, id);
              const affordable = active.energy >= cost;
              const canPlay = played < limit && affordable;
              return (
                <CardView
                  key={id}
                  card={def}
                  cost={cost}
                  selected={selectedCard === id}
                  disabled={!canPlay}
                  onClick={() => onCardClick(id)}
                  footer={
                    <span className={`card-playable ${canPlay ? 'ok' : 'no'}`}>
                      {!affordable ? 'Not enough Energy' : played >= limit ? 'Play limit reached' : 'Ready'}
                    </span>
                  }
                />
              );
            })}
            {hand.length === 0 && <div className="empty-hand">No {speed} powers in hand.</div>}
          </div>
          {otherHand.length > 0 && (
            <div className="other-hand">
              <span>
                {otherHand.length} {speed === 'fast' ? 'slow' : 'fast'} card(s) wait for the other phase
              </span>
            </div>
          )}
          <div className="dock-actions">
            <button type="button" className="primary" onClick={onEndPhase}>
              End {speed === 'fast' ? 'Fast' : 'Slow'} Powers
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function cardDefFor(spirit: SpiritState, state: GameState, cardId: string): number {
  const def = cardDefOf(state, cardId);
  if (!def) return 0;
  const played = state.cardsPlayedThisTurn[spirit.id]?.length ?? 0;
  const discounted = SPIRIT_BY_ID[spirit.spiritId].id === 'emberstep' && played === 0;
  return discounted ? Math.max(0, def.cost - 1) : def.cost;
}
