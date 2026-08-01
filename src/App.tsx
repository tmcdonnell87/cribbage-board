import { useEffect, useReducer } from 'react';
import { gameReducer, initialState } from './game/reducer';
import { load, save } from './game/storage';
import { useMediaQuery } from './hooks/useMediaQuery';
import { useKeepAwake } from './hooks/useKeepAwake';
import { Layout } from './types';
import SetupScreen from './components/SetupScreen';
import Header from './components/Header';
import StatusBanner from './components/StatusBanner';
import ControlDock from './components/ControlDock';
import Board from './board/Board';

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState, (init) => load() ?? init);

  // Persist on every change so an in-progress game survives a refresh.
  useEffect(() => {
    save(state);
  }, [state]);

  const isWide = useMediaQuery('(min-width: 760px)');
  const layout: Layout = isWide ? 'desktop' : 'mobile';

  // A hand is minutes of dealing and counting with no taps — don't let the screen dim
  // mid-game. The condition mirrors the early return below, so "awake" means exactly
  // "the counter is on screen"; it must stay above that return (Rules of Hooks).
  useKeepAwake(state.phase === 'playing' && state.game !== null);

  if (state.phase === 'setup' || !state.game) {
    return (
      <SetupScreen
        initial={state.lastSetup}
        onStart={({ target, count, winMode, names }) =>
          dispatch({ type: 'NEW_GAME', target, count, winMode, names })
        }
      />
    );
  }

  const game = state.game;

  return (
    <div className={`app app-${layout}`}>
      <Header onNewGame={() => dispatch({ type: 'RESET' })} />

      <StatusBanner
        game={game}
        onEndHand={() => dispatch({ type: 'END_HAND' })}
        onPlayOn={() => dispatch({ type: 'PLAY_ON' })}
        onNewGame={() => dispatch({ type: 'RESET' })}
      />

      <div className="board-frame">
        <div className="board-felt">
          <Board game={game} layout={layout} />
        </div>
      </div>

      <ControlDock
        game={game}
        onSelect={(pi) => dispatch({ type: 'SET_ACTIVE', pi })}
        // The reducer stays pure, so the timestamp that decides whether this tap
        // merges into the previous one is stamped here, at dispatch.
        onAdd={(amount) =>
          dispatch({ type: 'ADD_TO', pi: game.active, amount, at: Date.now() })
        }
        onUndo={() => dispatch({ type: 'UNDO' })}
      />
    </div>
  );
}
