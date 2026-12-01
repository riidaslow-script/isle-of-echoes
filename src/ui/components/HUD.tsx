import React from 'react';
import { GameState, LandType, SpiritState } from '../../engine/types';
import { SPIRIT_BY_ID } from '../../engine/data/spirits';
import { INVADER_CARDS } from '../../engine/data/fear';
import {
  cardsPlayable,
  defOfSpirit,
  elementsInPlay,
  energyIncome,
  fearCardsThreshold,
  innatesFor,
  meetsThreshold,
} from '../../engine/selectors';
import { ELEMENT_LABELS, LAND_TYPE_LABELS } from '../../engine/constants';
import { ElementGlyph, EnergyIcon, FearIcon, Sigil, DahanIcon, BlightIcon } from '../art';

export function TopBar({
  state,
  onOpenRules,
  onSave,
  onExport,
  onExit,
}: {
  state: GameState;
  onOpenRules: () => void;
  onSave: () => void;
  onExport: () => void;
  onExit: () => void;
}) {
  const phaseLabel: Record<string, string> = {
    spirit: 'Spirit Phase',
    'fast-powers': 'Fast Power Phase',
    invader: 'Invader Phase',
    'slow-powers': 'Slow Power Phase',
    'time-passes': 'Time Passes',
    'game-over': 'Game Over',
  };
  const subLabel: Record<string, string> = {
    'blighted-island': 'Blighted Island',
    fear: 'Fear',
    explore: 'Explore',
    build: 'Build',
    ravage: 'Ravage',
    escalate: 'Escalate',
  };
  const fearGoal = state.fearNeeded;
  const blightPct = Math.min(100, (state.blight / Math.max(1, state.blightThreshold)) * 100);
  return (
    <header className="top-bar">
      <div className="brand">
        <div className="brand-mark">
          <ElevenSigil />
        </div>
        <div>
          <h1>Isle of Echoes</h1>
          <p>Cooperative Spirit Defense</p>
        </div>
      </div>

      <div className="turn-block">
        <span className="turn-number">Turn {state.turn}</span>
        <span className={`phase-pill phase-${state.phase}`}>
          {phaseLabel[state.phase] ?? state.phase}
          {state.phase === 'invader' && state.subPhase !== 'none' ? ` · ${subLabel[state.subPhase] ?? state.subPhase}` : ''}
        </span>
      </div>

      <div className="meters">
        <div className="meter terror" title={`Terror Level ${state.terrorLevel}`}>
          <FearIcon size={16} />
          <div className="meter-body">
            <div className="meter-label">
              Terror {state.terrorLevel} · Fear {state.fear}/{fearGoal}
            </div>
            <div className="meter-track">
              <div className="meter-fill fear" style={{ width: `${Math.min(100, (state.fear / Math.max(1, fearGoal)) * 100)}%` }} />
              {[1, 2].map((lvl) => (
                <span
                  key={lvl}
                  className={`terror-pip ${state.terrorLevel > lvl ? 'active' : ''}`}
                  style={{ left: `${(lvl / 3) * 100}%` }}
                />
              ))}
            </div>
            <div className="meter-sub">
              Fear cards earned: {state.fearCardsEarned}/15 · next terror at {state.terrorLevel === 1 ? 5 : 10}
            </div>
          </div>
        </div>
        <div className="meter blight" title="Blight on the island">
          <BlightIcon size={16} />
          <div className="meter-body">
            <div className="meter-label">
              Blight {state.blight}/{state.blightThreshold} {state.blightCardRevealed ? '· BLIGHTED' : ''}
            </div>
            <div className="meter-track">
              <div className="meter-fill blight" style={{ width: `${blightPct}%` }} />
            </div>
            <div className="meter-sub">Pool remaining: {state.blightPool}</div>
          </div>
        </div>
        <div className="deck-pills">
          <span title="Invader cards left in the deck">Invader deck {state.invaderDeck.length}</span>
          <span title="Power cards remaining in the minor deck">Minor {state.minorDeck.length}</span>
          <span title="Power cards remaining in the major deck">Major {state.majorDeck.length}</span>
        </div>
      </div>

      <div className="top-actions">
        <button type="button" className="ghost" onClick={onOpenRules}>
          Rules
        </button>
        <button type="button" className="ghost" onClick={onSave}>
          Save
        </button>
        <button type="button" className="ghost" onClick={onExport} title="Download the current game as a file to share">
          Export
        </button>
        <button type="button" className="ghost" onClick={onExit}>
          Menu
        </button>
      </div>
    </header>
  );
}

function ElevenSigil() {
  return (
    <svg width="34" height="34" viewBox="0 0 100 100" aria-hidden>
      <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,220,150,0.55)" strokeWidth="2" />
      <path d="M50 10 62 40 92 50 62 60 50 90 38 60 8 50 38 40Z" fill="rgba(255,214,150,0.85)" />
      <circle cx="50" cy="50" r="9" fill="#101a24" />
    </svg>
  );
}

export function InvaderSlots({ state }: { state: GameState }) {
  const label = (id: string | null, slot: string) => {
    if (!id) {
      return (
        <div className="slot empty" key={slot}>
          <em>{slot}</em> —
        </div>
      );
    }
    const def = INVADER_CARDS.find((c) => c.id === id);
    const terrains = def ? def.terrains.map((t) => LAND_TYPE_LABELS[t]).join('/') : id;
    return (
      <div className="slot" key={slot}>
        <em>{slot}</em> {terrains}
        {def?.coastalOnly ? ' coast' : ''} <span className="slot-stage">S{def?.stage ?? '?'}</span>
      </div>
    );
  };
  return (
    <div className="invader-slots">
      {label(state.invaderRavageSlot, 'Ravage')}
      {label(state.invaderBuildSlot, 'Build')}
      {label(state.invaderExploreSlot, 'Explore')}
    </div>
  );
}

export function SpiritPanel({
  state,
  spirit,
  active,
  onClick,
  onInnate,
  innateReady,
}: {
  state: GameState;
  spirit: SpiritState;
  active: boolean;
  onClick?: () => void;
  onInnate?: (innateId: string) => void;
  innateReady?: boolean;
}) {
  const def = SPIRIT_BY_ID[spirit.spiritId];
  const elements = elementsInPlay(state, spirit);
  const income = energyIncome(spirit);
  const plays = cardsPlayable(spirit);
  const played = state.cardsPlayedThisTurn[spirit.id]?.length ?? 0;
  const presenceOnIsland = state.lands.filter((l) => l.presence.includes(spirit.id)).length;
  const innates = innatesFor(spirit);
  const terrorThreat = state.terrorLevel;
  return (
    <article className={`spirit-panel ${active ? 'is-active' : ''} ${spirit.defeated ? 'is-defeated' : ''}`} onClick={onClick}>
      <div className="spirit-head">
        <Sigil kind={def.sigil} palette={def.palette} size={46} />
        <div>
          <h3>{def.name}</h3>
          <p>{def.epithet}</p>
        </div>
        <span className={`badge ${spirit.isAi ? 'ai' : 'human'}`}>{spirit.isAi ? 'AI' : 'You'}</span>
      </div>

      <div className="spirit-stats">
        <span title="Energy">
          <EnergyIcon size={13} /> {spirit.energy}
          <em>+{income}/turn</em>
        </span>
        <span title="Cards playable per turn">
          ▦ {played}/{plays}
        </span>
        <span title="Presence supply">
          ◍ {presenceOnIsland} <em>+{spirit.presenceSupply} in supply</em>
        </span>
        <span title="Terror level">{terrorThreat >= 3 ? 'Terror max' : `Terror ${terrorThreat}`}</span>
      </div>

      <div className="tracks">
        <TrackRow
          label="Energy"
          slots={def.tracks.energy}
          progress={spirit.energyTrackProgress}
        />
        <TrackRow label="Plays" slots={def.tracks.cardPlay} progress={spirit.cardTrackProgress} />
      </div>

      <div className="element-row">
        {Object.entries(elements)
          .filter(([, n]) => (n as number) > 0)
          .map(([el, n]) => (
            <span key={el} className="element-chip" title={ELEMENT_LABELS[el as keyof typeof ELEMENT_LABELS]}>
              <ElementGlyph element={el as never} size={12} />
              {n}
            </span>
          ))}
        {Object.keys(elements).length === 0 && <span className="muted">No elements in play</span>}
      </div>

      {innates.length > 0 && (
        <div className="innate-row">
          {innates.map((innate) => {
            const met = innate.levels.filter((lvl) => meetsThreshold(elements, lvl.elements));
            const canTrigger =
              innateReady &&
              met.length > 0 &&
              ((state.phase === 'fast-powers' && innate.speed === 'fast') ||
                (state.phase === 'slow-powers' && innate.speed === 'slow')) &&
              !state.turnFlags[`innate:${spirit.id}:${innate.id}`];
            return (
              <button
                key={innate.id}
                type="button"
                className={`innate-button ${met.length > 0 ? 'met' : ''}`}
                disabled={!canTrigger}
                onClick={(e) => {
                  e.stopPropagation();
                  onInnate?.(innate.id);
                }}
                title={innate.levels.map((l) => `T${Object.values(l.elements).join('')}: ${l.text}`).join('\n')}
              >
                {innate.name} <em>{met.length}/{innate.levels.length}</em>
              </button>
            );
          })}
        </div>
      )}
      {spirit.defeated && <div className="defeated-stamp">Driven from the Island</div>}
    </article>
  );
}

function TrackRow({
  label,
  slots,
  progress,
}: {
  label: string;
  slots: { energy?: number; cardPlay?: number; element?: string; reclaimOne?: boolean }[];
  progress: number;
}) {
  return (
    <div className="track-row">
      <span className="track-label">{label}</span>
      <div className="track-slots">
        {slots.map((slot, i) => {
          const unlocked = i < progress;
          const value = label === 'Energy' ? slot.energy : slot.cardPlay;
          return (
            <span
              key={i}
              className={`track-slot ${unlocked ? 'unlocked' : ''}`}
              title={slot.element ? `Grants ${slot.element}` : undefined}
            >
              {value ?? (slot.element ? <ElementGlyph element={slot.element as never} size={10} /> : '·')}
              {slot.element && value !== undefined && <ElementGlyph element={slot.element as never} size={9} />}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function LandSummary({ state, landId }: { state: GameState; landId: number | null }) {
  if (landId === null) return null;
  const land = state.lands[landId];
  const pressure = land.invaders.explorer + land.invaders.town * 2 + land.invaders.city * 3;
  return (
    <div className="land-summary">
      <strong>
        {LAND_TYPE_LABELS[land.type as LandType]} {land.number}
      </strong>
      <span>{land.coastal ? 'coastal' : 'inland'}</span>
      <span title="Invader attack if Ravaged">⚔ {pressure}</span>
      <span>
        <DahanIcon size={13} /> {land.dahan}
      </span>
      <span>
        <BlightIcon size={13} /> {land.blight}
      </span>
      {land.defense > 0 && <span className="good">Defend {land.defense}</span>}
    </div>
  );
}

export function LogPanel({ state, limit = 40 }: { state: GameState; limit?: number }) {
  const entries = state.log.slice(-limit).reverse();
  return (
    <div className="log-panel">
      <h3>Chronicle</h3>
      <ul>
        {entries.map((entry) => (
          <li key={entry.id} className={`tone-${entry.tone}`}>
            <span className="log-turn">T{entry.turn}</span> {entry.text}
          </li>
        ))}
      </ul>
    </div>
  );
}
