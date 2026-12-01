// @vitest-environment happy-dom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../../App';
import { GameScreen } from '../screens/GameScreen';
import { GameState } from '../../engine/types';
import { createGame } from '../../engine/setup';
import { applyAction } from '../../engine/actions';
import { legalPresenceLands } from '../../engine/actions';
import { activeSpirit } from '../../engine/selectors';

afterEach(cleanup);

const soloConfig = {
  seed: 'ui-test',
  players: [{ spiritId: 'emberstep', isAi: false, name: 'Emberstep' }],
  adversaryId: 'none',
  adversaryLevel: 0,
  difficulty: 'normal' as const,
};

function renderGame(state: GameState) {
  let current = state;
  const setState = (next: GameState) => {
    current = next;
    rerender(
      <GameScreen state={current} setState={setState} onExit={() => {}} onSave={() => {}} aiDelay={5} setAiDelay={() => {}} />,
    );
  };
  const { rerender } = render(
    <GameScreen state={current} setState={setState} onExit={() => {}} onSave={() => {}} aiDelay={5} setAiDelay={() => {}} />,
  );
  return {
    get state() {
      return current;
    },
    rerender: () =>
      rerender(
        <GameScreen state={current} setState={setState} onExit={() => {}} onSave={() => {}} aiDelay={5} setAiDelay={() => {}} />,
      ),
  };
}

describe('menu', () => {
  it('shows the title and starts a game', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: /isle of echoes/i })).toBeTruthy();
    const start = screen.getByRole('button', { name: /begin the defence/i });
    fireEvent.click(start);
    expect(screen.getByRole('button', { name: /ember bloom/i })).toBeTruthy();
  });

  it('opens the rules modal from the menu', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /read the rules/i }));
    expect(screen.getByRole('heading', { name: /how to play/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^close$/i }));
    expect(screen.queryByRole('heading', { name: /how to play/i })).toBeNull();
  });

  it('lets the player choose the number of spirits', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^3 spirits$/i }));
    expect(screen.getAllByLabelText(/ai ally|human/i).length).toBeGreaterThanOrEqual(3);
  });
});

describe('game screen', () => {
  it('renders the island, spirits and chronicle', () => {
    renderGame(createGame(soloConfig));
    expect(screen.getByRole('group', { name: /island map/i })).toBeTruthy();
    expect(screen.getByText(/chronicle/i)).toBeTruthy();
    // Nine lands for a single-spirit island.
    const lands = screen.getAllByRole('button', { name: /land \d+/i });
    expect(lands.length).toBeGreaterThanOrEqual(8);
  });

  it('runs a full growth choice through the UI', () => {
    const game = createGame(soloConfig);
    const harness = renderGame(game);
    const growthButton = screen.getByRole('button', { name: /ember bloom/i });
    fireEvent.click(growthButton);
    expect(screen.getByText(/place 1 presence/i)).toBeTruthy();
    const spirits = activeSpirit(harness.state);
    expect(spirits?.growthPending).toBe(1);
    const legal = legalPresenceLands(harness.state, spirits!);
    const target = screen
      .getAllByRole('button', { name: /land \d+/i })
      .find((node) => {
        const label = node.getAttribute('aria-label') ?? '';
        const num = Number(label.match(/land (\d+)/)?.[1] ?? '0');
        return legal.includes(num - 1);
      })!;
    fireEvent.click(target);
    expect(harness.state.phase).toBe('fast-powers');
    expect(screen.getAllByText(/fast powers/i).length).toBeGreaterThan(0);
  });

  it('plays a power card by selecting it and then a land', () => {
    const game = createGame(soloConfig);
    const harness = renderGame(game);
    fireEvent.click(screen.getByRole('button', { name: /ember bloom/i }));
    const spirit = activeSpirit(harness.state)!;
    const legal = legalPresenceLands(harness.state, spirit);
    const freeLand = screen
      .getAllByRole('button', { name: /land \d+/i })
      .find((node) => {
        const num = Number((node.getAttribute('aria-label') ?? '').match(/land (\d+)/)?.[1] ?? '0');
        return legal.includes(num - 1);
      })!;
    fireEvent.click(freeLand);
    expect(harness.state.phase).toBe('fast-powers');

    const card = screen.getByRole('button', { name: /spark garden/i });
    fireEvent.click(card);
    expect(screen.getByText(/choose a highlighted land/i)).toBeTruthy();
    const targetLand = harness.state.lands.find((l) => l.presence.includes(spirit.id))!;
    const landButton = screen
      .getAllByRole('button', { name: /land \d+/i })
      .find((node) => {
        const num = Number((node.getAttribute('aria-label') ?? '').match(/land (\d+)/)?.[1] ?? '0');
        return num - 1 === targetLand.id;
      })!;
    fireEvent.click(landButton);
    expect(harness.state.stats.powersPlayed).toBe(1);
  });

  it('shows a card choice modal when growth grants a power', () => {
    const game = createGame(soloConfig);
    const harness = renderGame(game);
    fireEvent.click(screen.getByRole('button', { name: /wildfire surge/i }));
    expect(screen.getByText(/choose a minor power to gain/i)).toBeTruthy();
    const modal = document.querySelector('.choice-modal') as HTMLElement;
    const options = within(modal).getAllByRole('button');
    const before = activeSpirit(harness.state)!.hand.length;
    fireEvent.click(options[0]);
    expect(activeSpirit(harness.state)!.hand.length).toBe(before + 1);
  });

  it('advances through the invader phase and back to a new turn', () => {
    let game = createGame(soloConfig);
    game = applyAction(game, { type: 'choose-growth', optionId: 'ember-g1' });
    game = applyAction(game, {
      type: 'place-presence',
      landId: legalPresenceLands(game, activeSpirit(game)!)[0],
      track: 'energy',
    });
    const harness = renderGame(game);
    expect(harness.state.phase).toBe('fast-powers');
    fireEvent.click(screen.getByRole('button', { name: /end fast powers/i }));
    expect(harness.state.phase).toBe('invader');
    for (let i = 0; i < 7 && harness.state.phase === 'invader'; i++) {
      fireEvent.click(screen.getByRole('button', { name: /resolve:/i }));
    }
    expect(harness.state.phase).toBe('slow-powers');
    fireEvent.click(screen.getByRole('button', { name: /end slow powers/i }));
    expect(harness.state.phase).toBe('time-passes');
    fireEvent.click(screen.getByRole('button', { name: /begin turn 2/i }));
    expect(harness.state.turn).toBe(2);
    expect(harness.state.phase).toBe('spirit');
  });

  it('opens the rules modal during play', () => {
    renderGame(createGame(soloConfig));
    fireEvent.click(screen.getByRole('button', { name: /^rules$/i }));
    expect(screen.getByRole('heading', { name: /how to play/i })).toBeTruthy();
  });
});
