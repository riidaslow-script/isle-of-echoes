import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameConfig, GameState } from './engine/types';
import { createGame } from './engine/setup';
import { SetupScreen } from './ui/screens/SetupScreen';
import { GameScreen } from './ui/screens/GameScreen';
import { clearLocal, importSave, loadLocal, saveLocal } from './services/storage';
import { detectBackend, loadGameFromCloud, randomCode, saveGameToCloud, supabaseConfigured, kvBackendReady } from './services/cloud';
import { applyAction } from './engine/actions';
import { nextAiAction } from './engine/ai';

export default function App() {
  const [state, setState] = useState<GameState | null>(null);
  const [screen, setScreen] = useState<'menu' | 'game'>('menu');
  const [hasSave, setHasSave] = useState(false);
  const [aiDelay, setAiDelay] = useState(450);
  const [toast, setToast] = useState<string | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    void detectBackend().then((backend) => setCloudReady(backend !== 'none'));
  }, []);

  useEffect(() => {
    const saved = loadLocal();
    setHasSave(Boolean(saved));
    const params = new URLSearchParams(window.location.search);
    const code = params.get('game');
    if (code) {
      void loadGameFromCloud(code.toUpperCase()).then((result) => {
        const loaded = result.state;
        if (loaded && Array.isArray(loaded.lands) && loaded.lands.length > 0) {
          setState(loaded);
          setScreen('game');
          setToast(`Joined game ${code.toUpperCase()}`);
        } else {
          setToast(result.error ?? 'That game code does not contain a playable game.');
        }
      });
      return;
    }
    const seed = params.get('seed');
    if (seed) {
      // Deep link: ?seed=abc&players=2&spirit=riverwhisper&ai=0,1&adversary=ironmarch&level=2
      const spiritIds = ['emberstep', 'riverwhisper', 'nightveil', 'stoneheart', 'skyspeaker', 'greenroot'];
      const count = Math.max(1, Math.min(4, Number(params.get('players') ?? 1) || 1));
      const simTurns = Number(params.get('sim') ?? 0) || 0;
      const aiFlags = (params.get('ai') ?? '')
        .split(',')
        .filter(Boolean)
        .map((v) => v === '1' || v === 'true');
      const chosen = params.get('spirit');
      const players = Array.from({ length: count }, (_, i) => {
        const spiritId = i === 0 && chosen ? chosen : spiritIds[i % spiritIds.length];
        const def = spiritIds.includes(spiritId) ? spiritId : 'emberstep';
        return {
          spiritId: def,
          isAi: simTurns > 0 ? true : i === 0 ? aiFlags[0] === true : aiFlags[i] !== false,
          name: def.charAt(0).toUpperCase() + def.slice(1),
        };
      });
      let game = createGame({
        seed,
        players,
        adversaryId: params.get('adversary') ?? 'none',
        adversaryLevel: Number(params.get('level') ?? 0) || 0,
        difficulty: (params.get('difficulty') as GameConfig['difficulty']) ?? 'normal',
      });
      if (simTurns > 0) {
        let guard = 0;
        while (!game.winner && game.turn <= simTurns && guard++ < 5000) {
          const action = nextAiAction(game);
          if (!action) break;
          game = applyAction(game, action);
        }
      }
      setState(game);
      setScreen('game');
    }
  }, []);

  useEffect(() => {
    if (!state) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveLocal(state);
      setHasSave(true);
    }, 400);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const start = useCallback((config: GameConfig) => {
    const game = createGame(config);
    setState(game);
    setScreen('game');
  }, []);

  const continueGame = useCallback(() => {
    const saved = loadLocal();
    if (saved) {
      setState(saved.state);
      setScreen('game');
    } else {
      setToast('No saved game found.');
    }
  }, []);

  const save = useCallback(() => {
    if (!state) return;
    saveLocal(state);
    setHasSave(true);
    setToast('Game saved in this browser.');
  }, [state]);

  const exit = useCallback(() => {
    if (state) saveLocal(state);
    setHasSave(Boolean(state));
    setScreen('menu');
  }, [state]);

  const uploadCloud = useCallback(async () => {
    if (!state) {
      setToast('Start a game first, then upload it.');
      return;
    }
    const code = randomCode();
    const result = await saveGameToCloud(code, state);
    if (result.ok) {
      const link = `${window.location.origin}${window.location.pathname}?game=${code}`;
      void navigator.clipboard?.writeText(link).catch(() => undefined);
      setToast(`Uploaded as ${code}. Share link copied.`);
    } else {
      setToast(result.error ?? 'Upload failed.');
    }
  }, [state]);

  const joinCloud = useCallback(async (code: string) => {
    if (!code) return;
    const result = await loadGameFromCloud(code.toUpperCase());
    const loaded = result.state;
    if (loaded && Array.isArray(loaded.lands) && loaded.lands.length > 0) {
      setState(loaded);
      setScreen('game');
      setToast(`Joined game ${code.toUpperCase()}`);
    } else {
      setToast(result.error ?? 'That game code does not contain a playable game.');
    }
  }, []);

  const clearSave = useCallback(() => {
    clearLocal();
    setHasSave(false);
    setToast('Saved game cleared.');
  }, []);

  return (
    <>
      {screen === 'menu' || !state ? (
        <SetupScreen
          onStart={start}
          onContinue={continueGame}
          hasSave={hasSave}
          supabaseReady={cloudReady}
          cloudConfigured={supabaseConfigured()}
          onLoadCloud={() => {
            const code = window.prompt('Game code to load:');
            if (code) void joinCloud(code);
          }}
          onSaveCloud={() => void uploadCloud()}
          onJoinGame={(code) => void joinCloud(code)}
          onImportFile={async (file) => {
            const imported = await importSave(file);
            if (imported) {
              setState(imported);
              setScreen('game');
              setToast('Save file loaded.');
            } else {
              setToast('That file is not a valid Isle of Echoes save.');
            }
          }}
        />
      ) : (
        <GameScreen
          state={state}
          setState={setState}
          onExit={() => {
            exit();
          }}
          onSave={save}
          aiDelay={aiDelay}
          setAiDelay={setAiDelay}
        />
      )}
      {hasSave && screen === 'menu' && (
        <button type="button" className="clear-save link" onClick={clearSave}>
          Clear saved game
        </button>
      )}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}

