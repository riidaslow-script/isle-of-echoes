import React, { useMemo, useState } from 'react';
import { GameConfig, PlayerSetup } from '../../engine/types';
import { SPIRITS } from '../../engine/data/spirits';
import { ADVERSARIES } from '../../engine/data/adversaries';
import { Sigil } from '../art';
import { RulesModal } from '../components/RulesModal';

export function SetupScreen({
  onStart,
  onContinue,
  hasSave,
  supabaseReady,
  cloudConfigured,
  onLoadCloud,
  onSaveCloud,
  onJoinGame,
  onImportFile,
}: {
  onStart: (config: GameConfig) => void;
  onContinue: () => void;
  hasSave: boolean;
  supabaseReady: boolean;
  cloudConfigured?: boolean;
  onLoadCloud?: () => void;
  onSaveCloud?: () => void;
  onJoinGame?: (code: string) => void;
  onImportFile?: (file: File) => void;
}) {
  const [players, setPlayers] = useState<PlayerSetup[]>([
    { spiritId: 'emberstep', isAi: false, name: 'Emberstep' },
    { spiritId: 'riverwhisper', isAi: true, name: 'Riverwhisper' },
  ]);
  const [adversaryId, setAdversaryId] = useState('none');
  const [adversaryLevel, setAdversaryLevel] = useState(0);
  const [difficulty, setDifficulty] = useState<GameConfig['difficulty']>('normal');
  const [seed, setSeed] = useState(() => Math.random().toString(36).slice(2, 10));
  const [code, setCode] = useState('');
  const [rulesOpen, setRulesOpen] = useState(false);

  const adversary = useMemo(() => ADVERSARIES.find((a) => a.id === adversaryId)!, [adversaryId]);
  const maxLevel = adversary.levels.length - 1;

  const updatePlayer = (index: number, patch: Partial<PlayerSetup>) => {
    setPlayers((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };

  const setCount = (count: number) => {
    setPlayers((prev) => {
      const next = [...prev];
      while (next.length < count) {
        const used = new Set(next.map((p) => p.spiritId));
        const free = SPIRITS.find((s) => !used.has(s.id)) ?? SPIRITS[next.length % SPIRITS.length];
        next.push({ spiritId: free.id, isAi: true, name: free.name });
      }
      return next.slice(0, count);
    });
  };

  const start = () => {
    const normalized = players.map((p) => ({ ...p, name: p.name || p.spiritId }));
    onStart({
      seed,
      players: normalized,
      adversaryId,
      adversaryLevel,
      difficulty,
    });
  };

  return (
    <div className="menu-shell">
      <div className="menu-hero">
        <div className="menu-sigils">
          {SPIRITS.slice(0, 6).map((spirit) => (
            <Sigil key={spirit.id} kind={spirit.sigil} palette={spirit.palette} size={58} />
          ))}
        </div>
        <h1>Isle of Echoes</h1>
        <p className="tagline">
          A cooperative spirit-defense strategy game. Raise your presence across the island, gather fear, and drive the
          invaders back into the sea — alone, with AI allies, or with friends.
        </p>
        <div className="menu-buttons">
          {hasSave && (
            <button type="button" className="primary" onClick={onContinue}>
              Continue saved game
            </button>
          )}
          <button type="button" className={hasSave ? 'ghost' : 'primary'} onClick={() => setRulesOpen(true)}>
            Read the rules
          </button>
          <label className="ghost file-button">
            Load a save file
            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportFile?.(file);
                e.currentTarget.value = '';
              }}
            />
          </label>
        </div>
      </div>

      <div className="menu-grid">
        <section className="setup-card">
          <h2>Spirits</h2>
          <div className="count-row">
            {[1, 2, 3, 4].map((count) => (
              <button
                key={count}
                type="button"
                className={players.length === count ? 'chip active' : 'chip'}
                onClick={() => setCount(count)}
              >
                {count} spirit{count > 1 ? 's' : ''}
              </button>
            ))}
          </div>
          <div className="player-list">
            {players.map((player, index) => {
              const def = SPIRITS.find((s) => s.id === player.spiritId)!;
              return (
                <div className="player-row" key={index}>
                  <Sigil kind={def.sigil} palette={def.palette} size={40} glow={false} />
                  <div className="player-fields">
                    <select
                      value={player.spiritId}
                      onChange={(e) => {
                        const next = SPIRITS.find((s) => s.id === e.target.value)!;
                        updatePlayer(index, { spiritId: next.id, name: next.name });
                      }}
                    >
                      {SPIRITS.map((spirit) => (
                        <option key={spirit.id} value={spirit.id}>
                          {spirit.name} — {spirit.complexity}
                        </option>
                      ))}
                    </select>
                    <span className="muted small">{def.specialRules[0]}</span>
                  </div>
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={player.isAi}
                      onChange={(e) => updatePlayer(index, { isAi: e.target.checked })}
                    />
                    <span>{player.isAi ? 'AI ally' : 'Human'}</span>
                  </label>
                </div>
              );
            })}
          </div>
          <p className="muted small">
            Hot-seat play: set every spirit to Human and pass the device. Set extra spirits to AI for solo play.
          </p>
        </section>

        <section className="setup-card">
          <h2>Adversary</h2>
          <select value={adversaryId} onChange={(e) => {
            setAdversaryId(e.target.value);
            setAdversaryLevel(0);
          }}>
            {ADVERSARIES.map((adv) => (
              <option key={adv.id} value={adv.id}>
                {adv.name}
              </option>
            ))}
          </select>
          <div className="level-row">
            {adversary.levels.map((level) => (
              <button
                key={level.level}
                type="button"
                className={adversaryLevel === level.level ? 'chip active' : 'chip'}
                onClick={() => setAdversaryLevel(level.level)}
                title={level.text}
              >
                {level.level}
              </button>
            ))}
          </div>
          <p className="adversary-text">{adversary.levels[Math.min(adversaryLevel, maxLevel)]?.text}</p>

          <h2>Tone</h2>
          <div className="count-row">
            {(['beginner', 'normal', 'hard', 'nightmare'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={difficulty === d ? 'chip active' : 'chip'}
                onClick={() => setDifficulty(d)}
              >
                {d}
              </button>
            ))}
          </div>

          <h2>Seed</h2>
          <div className="seed-row">
            <input value={seed} onChange={(e) => setSeed(e.target.value)} aria-label="Seed" />
            <button type="button" className="ghost" onClick={() => setSeed(Math.random().toString(36).slice(2, 10))}>
              Reroll
            </button>
          </div>

          <button type="button" className="primary start-button" onClick={start}>
            Begin the defence
          </button>

          {supabaseReady && (
            <div className="cloud-block">
              <h3>Play with friends online</h3>
              <p className="muted small">
                Save this game to the cloud and share the code. Your friends can open the site and join with that code.
              </p>
              <div className="seed-row">
                <input
                  value={code}
                  placeholder="Game code"
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
                <button type="button" className="ghost" onClick={() => onJoinGame?.(code)} disabled={!code}>
                  Join
                </button>
              </div>
              <div className="menu-buttons">
                <button type="button" className="ghost" onClick={onLoadCloud}>
                  Load from cloud
                </button>
                <button type="button" className="ghost" onClick={onSaveCloud}>
                  Upload current
                </button>
              </div>
            </div>
          )}
          {!supabaseReady && (
            <p className="muted small cloud-hint">
              {cloudConfigured
                ? 'Supabase is configured but the cloud table is missing. Run supabase/schema.sql in your project, then reload — or use Export/Load save files to share a game.'
                : 'Cloud saves are offline in this build — games are stored in your browser. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable shared online games.'}
            </p>
          )}
        </section>
      </div>

      {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}
    </div>
  );
}
