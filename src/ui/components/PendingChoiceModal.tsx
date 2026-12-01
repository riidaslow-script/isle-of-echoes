import React from 'react';
import { GameState, PendingChoice } from '../../engine/types';
import { getPower } from '../../engine/selectors';
import { CardView } from './CardView';

export function PendingChoiceModal({
  state,
  choice,
  ownerName,
  onChoose,
}: {
  state: GameState;
  choice: PendingChoice;
  ownerName: string;
  onChoose: (optionId: string) => void;
}) {
  return (
    <div className="modal-backdrop">
      <div className="modal choice-modal">
        <h2>{ownerName}: {choice.prompt}</h2>
        <p className="muted">
          {choice.kind === 'gain-power-card'
            ? 'Revealed from the power deck. The others are discarded.'
            : 'Choose one card.'}
        </p>
        <div className="choice-grid">
          {choice.options.map((optionId) => {
            if (choice.kind === 'gain-power-card') {
              return <CardView key={optionId} defId={optionId} onClick={() => onChoose(optionId)} />;
            }
            const def = getPower(state.cardInstances[optionId]?.defId ?? optionId);
            return (
              <button key={optionId} type="button" className="choice-chip" onClick={() => onChoose(optionId)}>
                {def?.name ?? optionId}
                <span>
                  {def ? `${def.cost} energy · ${def.speed} · ${def.elements.join(', ')}` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
