import {
  AppState,
  Game,
  Player,
  Target,
  WinMode,
  PLAYER_COLORS,
  defaultPlayerName,
  FINISH_HEADROOM,
  TAP_MERGE_MS,
} from '../types';

export type Action =
  | { type: 'NEW_GAME'; target: Target; count: number; winMode: WinMode; names: string[] }
  | { type: 'SET_ACTIVE'; pi: number }
  // `at` is a Date.now() stamp supplied by the dispatcher, not read inside the
  // reducer — that keeps gameReducer pure while letting it decide tap merging.
  // Required rather than optional so every call site has to be explicit.
  | { type: 'ADD_TO'; pi: number; amount: number; at: number }
  | { type: 'UNDO' }
  | { type: 'END_HAND' }
  | { type: 'PLAY_ON' }
  | { type: 'RESET' };

export const initialState: AppState = { phase: 'setup', game: null };

const clamp = (n: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, n));

/** Highest total; ties flagged. Mirrors the prototype's endHand scan. */
function computeDecided(players: Player[]) {
  let max = -1;
  let idx = -1;
  let tie = false;
  players.forEach((p, i) => {
    if (p.score > max) {
      max = p.score;
      idx = i;
      tie = false;
    } else if (p.score === max) {
      tie = true;
    }
  });
  return { idx, max, tie };
}

function newGame(target: Target, count: number, winMode: WinMode, names: string[]): Game {
  const players: Player[] = Array.from({ length: count }, (_, i) => ({
    name: (names[i] ?? '').trim() || defaultPlayerName(i),
    color: PLAYER_COLORS[i],
    score: 0,
    prev: 0,
  }));
  return { target, winMode, players, active: 0, history: [], decided: null, chain: null };
}

/**
 * What the next Undo will remove: whose peg moves back, and by how much.
 *
 * Kept next to the UNDO case so the label and the action can't drift apart.
 * `history` is append-only and UNDO pops the top, so the top snapshot is by
 * construction the most recent change to that player and nothing has touched them
 * since — which makes the diff against their current score exact, for a single add
 * and for a partly-clamped one alike.
 */
export function pendingUndo(
  game: Game,
): { pi: number; name: string; amount: number } | null {
  // tsc types this as Snapshot (noUncheckedIndexedAccess is off) but it really is
  // undefined on an empty stack, so the guard is load-bearing, not defensive.
  const snap = game.history[game.history.length - 1];
  if (!snap) return null;
  const p = game.players[snap.pi];
  if (!p) return null;
  return { pi: snap.pi, name: p.name, amount: p.score - snap.score };
}

export function gameReducer(state: AppState, action: Action): AppState {
  if (action.type === 'NEW_GAME') {
    const { target, count, winMode, names } = action;
    return {
      phase: 'playing',
      game: newGame(target, count, winMode, names),
      lastSetup: { target, count, winMode, names }, // remember for the next game's setup
    };
  }
  if (action.type === 'RESET') {
    return { ...initialState, lastSetup: state.lastSetup };
  }

  const game = state.game;
  if (!game) return state;

  switch (action.type) {
    case 'SET_ACTIVE': {
      if (action.pi < 0 || action.pi >= game.players.length) return state;
      // Reaching for the player selector ends the open tap run. Not redundant with
      // the pi check in ADD_TO: without this, pegging Alice +5, tapping Bob's pill,
      // tapping Alice's pill and pegging +1 all inside the window would still merge.
      return { ...state, game: { ...game, active: action.pi, chain: null } };
    }

    case 'ADD_TO': {
      // First-across is settled once decided — ignore further pegging so the
      // winner can't flip (Undo still reopens the game).
      if (game.winMode === 'first' && game.decided) return state;

      const players = game.players.map((p) => ({ ...p }));
      const p = players[action.pi];
      if (!p) return state;

      const ceiling = game.winMode === 'finish' ? game.target + FINISH_HEADROOM : game.target;
      const next = clamp(p.score + action.amount, 0, ceiling);
      // Pinned at the ceiling: applying nothing shouldn't record an undo step that
      // restores nothing, or extend the open run.
      if (next === p.score) return state;

      // Taps in rapid succession on the same player are ONE pegging event: they share
      // a history entry (so a single Undo takes the whole run back) and `prev` stays
      // where the run began, so "+5 then +1" reads on the board as one +6. The score
      // itself is applied immediately on every tap either way — nothing is deferred,
      // and a merged run and two separate adds produce the identical score.
      const chain = game.chain;
      const last = game.history[game.history.length - 1];
      const merge =
        chain != null &&
        chain.pi === action.pi &&
        // A backwards clock jump must not force a merge.
        action.at >= chain.at &&
        action.at - chain.at < TAP_MERGE_MS &&
        last !== undefined &&
        last.pi === action.pi;

      let history = game.history;
      if (!merge) {
        history = [...game.history, { pi: action.pi, score: p.score, prev: p.prev }];
        p.prev = p.score; // a new run: the trailing peg marks where it started
      }
      p.score = next;

      // First-across: the first player to reach the target wins immediately and locks in.
      // Testing this rather than the resulting `decided` matters: in finish mode
      // `decided` can already be set while pegging legitimately continues (End hand
      // pressed, then someone pegs before Play on), and those taps should still merge.
      const won = game.winMode === 'first' && p.score >= game.target;

      return {
        ...state,
        game: {
          ...game,
          players,
          history,
          decided: won ? { idx: action.pi, max: p.score, tie: false } : game.decided,
          chain: won ? null : { pi: action.pi, at: action.at },
        },
      };
    }

    case 'UNDO': {
      if (!game.history.length) return state;
      const history = game.history.slice();
      const snap = history.pop()!;
      const players = game.players.map((p) => ({ ...p }));
      players[snap.pi].score = snap.score;
      players[snap.pi].prev = snap.prev;
      // Undoing a peg can un-win the game. It also closes any open tap run: the entry
      // that run was accumulating into has just been popped, so the next tap must
      // start a fresh one rather than merge into nothing.
      return { ...state, game: { ...game, players, history, decided: null, chain: null } };
    }

    case 'END_HAND': {
      return {
        ...state,
        game: { ...game, decided: computeDecided(game.players), chain: null },
      };
    }

    case 'PLAY_ON': {
      return { ...state, game: { ...game, decided: null, chain: null } };
    }

    default:
      return state;
  }
}
