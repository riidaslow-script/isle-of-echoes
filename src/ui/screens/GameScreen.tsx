import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GameState } from '../../engine/types';
import { applyAction, cardTargetLands, growthRangeFor } from '../../engine/actions';
import type { GameAction } from '../../engine/actions';
import { nextAiAction, requiresHumanInput } from '../../engine/ai';
import {
  activeSpirit,
  canPlayCard,
  cardCostFor,
  cardDefOf,
  cardsPlayable,
  getPower,
  growthOptionsFor,
  innatesFor,
  targetableLands,
  terrorLevelFor,
} from '../../engine/selectors';
import { INVADER_CARDS } from '../../engine/data/fear';
import { LAND_TYPE_LABELS } from '../../engine/constants';
import { IslandMap } from '../components/IslandMap';
import { CardView } from '../components/CardView';
import { InvaderSlots, LandSummary, LogPanel, SpiritPanel, TopBar } from '../components/HUD';
import { GameOverScreen } from './GameOverScreen';
import { RulesModal } from '../components/RulesModal';
import { PendingChoiceModal } from '../components/PendingChoiceModal';
import { GrowthDock, PhaseDock } from '../components/Docks';
import { exportSave } from '../../services/storage';

export function GameScreen({
  state,
  setState,
  onExit,
  onSave,
  aiDelay,
  setAiDelay,
}: {
  state: GameState;
  setState: (next: GameState) => void;
  onExit: () => void;
  onSave: () => void;
  aiDelay: number;
  setAiDelay: (n: number) => void;
}) {
  const [selectedCard, setSelectedCard] = useState<string | null>(null);
  const [pendingInnate, setPendingInnate] = useState<string | null>(null);
  const [placementTrack, setPlacementTrack] = useState<'energy' | 'card'>('energy');
  const [hoverLand, setHoverLand] = useState<number | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedLand, setSelectedLand] = useState<number | null>(null);
  const timer = useRef<number | null>(null);

  const active = activeSpirit(state);
  const humanTurn = active ? !active.isAi : false;
  const choice = state.pendingChoices[0];
  const choiceOwner = choice ? state.spirits.find((s) => s.id === choice.spiritId) : undefined;

  const dispatch = (action: GameAction) => {
    const next = applyAction(state, action);
    setState(next);
  };

  // Reset targeting when the phase or active spirit changes.
  useEffect(() => {
    setSelectedCard(null);
    setPendingInnate(null);
  }, [state.phase, state.activeSpiritIndex, state.turn]);

  // AI driver.
  useEffect(() => {
    if (state.winner) return;
    if (requiresHumanInput(state)) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const action = nextAiAction(state);
      if (action) {
        setState(applyAction(state, action));
      } else {
        setState(applyAction(state, { type: 'advance' }));
      }
    }, aiDelay);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [state, aiDelay, setState]);

  const highlight = useMemo(() => {
    if (choice) return [];
    if (!active || !humanTurn) return [];
    if (selectedCard) {
      const def = cardDefOf(state, selectedCard);
      if (!def) return [];
      return cardTargetLands(state, active, def.id);
    }
    if (pendingInnate) {
      const innate = innatesFor(active).find((i) => i.id === pendingInnate);
      if (!innate) return [];
      return targetableLands(state, active, innate.range);
    }
    if (state.phase === 'spirit' && active.growthChoice && active.growthPending > 0) {
      const range = growthRangeFor(active);
      return targetableLands(state, active, range === 0 ? 1 : range).filter(
        (id) => !state.lands[id].presence.includes(active.id),
      );
    }
    return [];
  }, [state, active, humanTurn, selectedCard, pendingInnate, choice]);

  const handleLandClick = (landId: number) => {
    setSelectedLand(landId);
    if (!active || !humanTurn || choice) return;
    if (selectedCard) {
      const def = cardDefOf(state, selectedCard);
      if (!def) return;
      if (highlight.includes(landId)) {
        dispatch({ type: 'play-card', cardId: selectedCard, landId });
        setSelectedCard(null);
      } else {
        setNotice(`${def.name} cannot reach that land.`);
      }
      return;
    }
    if (pendingInnate) {
      if (highlight.includes(landId)) {
        dispatch({ type: 'trigger-innate', innateId: pendingInnate, landId });
        setPendingInnate(null);
      }
      return;
    }
    if (state.phase === 'spirit' && active.growthChoice && active.growthPending > 0) {
      if (highlight.includes(landId)) {
        dispatch({ type: 'place-presence', landId, track: placementTrack });
      } else {
        setNotice('Place presence within reach of your existing presence.');
      }
    }
  };

  const handleCardClick = (cardId: string) => {
    if (!active) return;
    const check = canPlayCard(state, active, cardId);
    if (!check.ok) {
      setNotice(check.reason ?? 'That card cannot be played now.');
      return;
    }
    setNotice(null);
    const def = cardDefOf(state, cardId);
    if (def && def.target === 'land') {
      const targets = cardTargetLands(state, active, def.id);
      if (targets.length === 0) {
        setNotice('No land in range for that power.');
        return;
      }
      setSelectedCard(selectedCard === cardId ? null : cardId);
      setPendingInnate(null);
    } else {
      dispatch({ type: 'play-card', cardId });
    }
  };

  const handleInnate = (innateId: string) => {
    setPendingInnate(pendingInnate === innateId ? null : innateId);
    setSelectedCard(null);
  };

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(id);
  }, [notice]);

  const invaderCard = state.invaderExploreSlot ? INVADER_CARDS.find((c) => c.id === state.invaderExploreSlot) : null;
  const phasePrompt = describePhase(state);

  return (
    <div className="game-shell">
      <TopBar
        state={state}
        onOpenRules={() => setRulesOpen(true)}
        onSave={onSave}
        onExport={() => exportSave(state)}
        onExit={onExit}
      />

      <div className="game-body">
        <section className="board-column">
          <div className="board-status">
            <span className={`status-dot ${state.phase}`} />
            <div>
              <strong>{phasePrompt.title}</strong>
              <p>{phasePrompt.detail}</p>
            </div>
            <LandSummary state={state} landId={hoverLand ?? selectedLand} />
          </div>
          <IslandMap
            state={state}
            highlight={highlight}
            onSelect={handleLandClick}
            onHover={setHoverLand}
            selectedLand={selectedLand}
            targeting={Boolean(selectedCard || pendingInnate || (state.phase === 'spirit' && (active?.growthPending ?? 0) > 0))}
          />
          <div className="invader-strip">
            <InvaderSlots state={state} />
            {invaderCard && (
              <span className="invader-terrain">
                Exploring: {invaderCard.terrains.map((t) => LAND_TYPE_LABELS[t]).join(' / ')}
                {invaderCard.coastalOnly ? ' (coastal)' : ''}
              </span>
            )}
          </div>
        </section>

        <section className="side-column">
          <div className="spirit-stack">
            {state.spirits.map((spirit, index) => (
              <SpiritPanel
                key={spirit.id}
                state={state}
                spirit={spirit}
                active={index === state.activeSpiritIndex && (state.phase === 'spirit' || state.phase.endsWith('powers'))}
                onInnate={handleInnate}
                innateReady={index === state.activeSpiritIndex && !spirit.isAi}
                onClick={() => {
                  const first = state.lands.find((l) => l.presence.includes(spirit.id));
                  if (first) setSelectedLand(first.id);
                }}
              />
            ))}
          </div>
          <LogPanel state={state} />
        </section>
      </div>

      <div className="dock">
        {state.phase === 'spirit' && (
          <GrowthDock
            state={state}
            active={active}
            humanTurn={humanTurn}
            onChoose={(optionId) => dispatch({ type: 'choose-growth', optionId })}
            placementTrack={placementTrack}
            setPlacementTrack={setPlacementTrack}
            onSkip={() => dispatch({ type: 'advance' })}
          />
        )}

        {(state.phase === 'fast-powers' || state.phase === 'slow-powers') && (
          <PhaseDock
            state={state}
            active={active}
            humanTurn={humanTurn}
            selectedCard={selectedCard}
            onCardClick={handleCardClick}
            onEndPhase={() => dispatch({ type: 'end-power-phase' })}
            onCancelSelect={() => setSelectedCard(null)}
          />
        )}

        {state.phase === 'invader' && (
          <div className="dock-inner invader-dock">
            <div className="dock-heading">
              <h3>{phasePrompt.title}</h3>
              <p>{phasePrompt.detail}</p>
            </div>
            <button type="button" className="primary" onClick={() => dispatch({ type: 'advance' })}>
              Resolve: {state.subPhase === 'none' ? 'Blighted Island' : state.subPhase}
            </button>
          </div>
        )}

        {state.phase === 'time-passes' && (
          <div className="dock-inner">
            <div className="dock-heading">
              <h3>Time Passes</h3>
              <p>Played powers return to your discard pile. Energy is gathered from your presence.</p>
            </div>
            <button type="button" className="primary" onClick={() => dispatch({ type: 'advance' })}>
              Begin Turn {state.turn + 1}
            </button>
          </div>
        )}

        <div className="dock-footer">
          <label className="ai-speed">
            AI pace
            <select value={aiDelay} onChange={(e) => setAiDelay(Number(e.target.value))}>
              <option value={900}>Cinematic</option>
              <option value={450}>Normal</option>
              <option value={120}>Fast</option>
              <option value={0}>Instant</option>
            </select>
          </label>
          <span className="muted">
            Terror Level {state.terrorLevel} · {requireText(state)}
          </span>
        </div>
      </div>

      {notice && <div className="toast">{notice}</div>}
      {choice && choiceOwner && (
        <PendingChoiceModal
          state={state}
          choice={choice}
          ownerName={choiceOwner.name}
          onChoose={(optionId) => dispatch({ type: 'resolve-choice', optionId })}
        />
      )}
      {state.winner && <GameOverScreen state={state} onRestart={onExit} />}
      {rulesOpen && <RulesModal state={state} onClose={() => setRulesOpen(false)} />}
    </div>
  );
}

function requireText(state: GameState): string {
  if (state.winner) return state.winner.victory ? 'Victory' : 'Defeat';
  if (terroVictoryHint(state)) return 'Close to victory';
  return 'Goal: clear the invaders';
}

function terroVictoryHint(state: GameState): boolean {
  const towns = state.lands.reduce((s, l) => s + l.invaders.town, 0);
  const cities = state.lands.reduce((s, l) => s + l.invaders.city, 0);
  return state.terrorLevel >= 2 && towns + cities <= 1;
}

function describePhase(state: GameState): { title: string; detail: string } {
  const active = activeSpirit(state);
  switch (state.phase) {
    case 'spirit':
      return {
        title: `${active?.name ?? 'Spirit'} — Growth`,
        detail: active?.growthChoice
          ? active.growthPending > 0
            ? 'Choose a highlighted land to place presence.'
            : 'Growth complete.'
          : 'Choose one growth option for this spirit.',
      };
    case 'fast-powers':
      return {
        title: `${active?.name ?? 'Spirit'} — Fast Powers`,
        detail: `Play up to ${active ? cardsPlayable(active) - (state.cardsPlayedThisTurn[active.id]?.length ?? 0) : 0} more card(s). Fast powers resolve before the invaders act.`,
      };
    case 'invader':
      return {
        title: `Invader Phase — ${state.subPhase}`,
        detail: 'The invaders act. Resolve each step in order.',
      };
    case 'slow-powers':
      return {
        title: `${active?.name ?? 'Spirit'} — Slow Powers`,
        detail: 'Slow powers resolve after the invaders rage.',
      };
    case 'time-passes':
      return { title: 'Time Passes', detail: 'The turn ends. Reclaim through growth next turn.' };
    default:
      return { title: 'Isle of Echoes', detail: '' };
  }
}
