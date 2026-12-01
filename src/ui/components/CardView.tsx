import React from 'react';
import { PowerCardDef, Element } from '../../engine/types';
import { getPower } from '../../engine/selectors';
import { ELEMENT_LABELS } from '../../engine/constants';
import { ElementGlyph } from '../art';

export function CardView({
  defId,
  card,
  compact,
  onClick,
  selected,
  disabled,
  footer,
  cost,
}: {
  defId?: string;
  card?: PowerCardDef;
  compact?: boolean;
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
  footer?: React.ReactNode;
  cost?: number;
}) {
  const def = card ?? (defId ? getPower(defId) : undefined);
  if (!def) return null;
  const isSpirit = Boolean(def.spiritId);
  return (
    <button
      type="button"
      className={`power-card ${selected ? 'is-selected' : ''} ${disabled ? 'is-disabled' : ''} ${isSpirit ? 'is-unique' : ''} ${def.major ? 'is-major' : ''} ${compact ? 'is-compact' : ''}`}
      onClick={onClick}
      disabled={!onClick}
      title={def.text}
    >
      <div className="card-frame">
        <div className="card-top">
          <span className="card-cost" title="Energy cost">
            {cost ?? def.cost}
          </span>
          <span className={`card-speed speed-${def.speed}`}>{def.speed === 'fast' ? 'Fast' : 'Slow'}</span>
          <span className="card-range" title="Range">
            {def.range === 'any' ? 'Any' : def.range}
          </span>
        </div>
        <h4 className="card-name">{def.name}</h4>
        <div className="card-elements">
          {def.elements.map((el: Element, i) => (
            <span key={`${el}-${i}`} title={ELEMENT_LABELS[el]}>
              <ElementGlyph element={el} size={13} />
            </span>
          ))}
        </div>
        <p className="card-text">{def.text}</p>
        {def.threshold && (
          <p className="card-threshold">
            <strong>Threshold</strong> {Object.entries(def.threshold.elements)
              .map(([el, n]) => `${n}${ELEMENT_LABELS[el as Element].slice(0, 3)}`)
              .join(' ')}
            : {def.threshold.text}
          </p>
        )}
        <div className="card-type">{def.major ? 'Major Power' : isSpirit ? 'Unique Power' : 'Minor Power'}</div>
        {footer}
      </div>
    </button>
  );
}
