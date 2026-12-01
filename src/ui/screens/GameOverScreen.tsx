import React from 'react';
import { GameState } from '../../engine/types';
import { Sigil } from '../art';
import { SPIRIT_BY_ID } from '../../engine/data/spirits';

export function GameOverScreen({ state, onRestart }: { state: GameState; onRestart: () => void }) {
  const win = state.winner?.victory;
  return (
    <div className={`overlay ${win ? 'victory' : 'defeat'}`}>
      <div className="overlay-inner">
        <div className="overlay-sigils">
          {state.spirits.map((s) => {
            const def = SPIRIT_BY_ID[s.spiritId];
            return <Sigil key={s.id} kind={def.sigil} palette={def.palette} size={64} glow />;
          })}
        </div>
        <h1>{win ? 'The Island Endures' : 'The Island Falls'}</h1>
        <p className="overlay-reason">{state.winner?.reason}</p>
        <div className="overlay-stats">
          <div>
            <span>{state.turn}</span> turns
          </div>
          <div>
            <span>{state.stats.invadersDestroyed}</span> invaders destroyed
          </div>
          <div>
            <span>{state.stats.fearGenerated}</span> fear generated
          </div>
          <div>
            <span>{state.stats.powersPlayed}</span> powers played
          </div>
          <div>
            <span>{state.stats.dahanLost}</span> Dahan lost
          </div>
          <div>
            <span>{state.stats.blightAdded}</span> blight added
          </div>
        </div>
        <button type="button" className="primary" onClick={onRestart}>
          Return to menu
        </button>
      </div>
    </div>
  );
}
