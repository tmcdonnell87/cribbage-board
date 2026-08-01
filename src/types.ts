export type Phase = 'setup' | 'playing';
export type WinMode = 'first' | 'finish';
export type Target = 60 | 120;
export type Layout = 'mobile' | 'desktop';

export interface Player {
  name: string;
  color: string;
  score: number;
  prev: number; // trailing-peg position (leapfrog)
}

export interface Snapshot {
  pi: number;
  score: number;
  prev: number;
}

/**
 * An open run of rapid taps being merged into a single pegging event.
 *
 * Anchored on the MOST RECENT tap, so the window rolls: keep tapping and the run
 * keeps growing, pause and it closes itself. That matches how a hand is counted
 * aloud ("fifteen two, fifteen four, and a pair is six") — one score that easily
 * takes longer than the window from first tap to last.
 */
export interface TapChain {
  pi: number; // player the run belongs to
  at: number; // Date.now() of the most recent tap in the run
}

export interface Decided {
  idx: number;
  max: number;
  tie: boolean;
}

export interface Game {
  target: Target;
  winMode: WinMode;
  players: Player[]; // 2 or 3
  active: number; // index of selected player
  history: Snapshot[]; // undo stack (one snapshot per pegging event)
  decided: Decided | null; // set by End hand / first-across win
  chain: TapChain | null; // open rapid-tap run being merged, or null
}

/** The choices made on the setup screen, remembered across new games. */
export interface SetupConfig {
  target: Target;
  count: number;
  winMode: WinMode;
  names: string[];
}

export interface AppState {
  phase: Phase;
  game: Game | null;
  lastSetup?: SetupConfig; // last-used setup, defaulted into the next game's setup
}

/** Fixed, index-based player palette (spec Design Tokens). */
export const PLAYER_COLORS = ['#d1402c', '#2f6f8f', '#4f9a4a'] as const;

/** Default player names (overridable at setup). */
export const defaultPlayerName = (i: number): string => `Player ${i + 1}`;

/** Quick-add chip amounts (the dock buttons; +X opens the custom modal). */
export const CHIP_AMOUNTS = [1, 2, 3, 5, 10] as const;

/** Absolute presets offered inside the custom (+X) modal (each sets X). */
export const CUSTOM_QUICK = [5, 10, 15, 20, 25] as const;

/** Relative adjusters in the custom modal (each adds to X). */
export const CUSTOM_ADDERS = [5, 10] as const;

/** Headroom past the target while finishing a hand (prototype = 60). */
export const FINISH_HEADROOM = 60;

/**
 * Taps this close together (ms) count as one pegging event: "+5 then +1" is a single
 * +6 with a single Undo, and the trailing peg sits 6 holes back rather than 1.
 * A product rule, not a tuning knob — the same value gates the reducer's merge and
 * how long the dock shows the run as open.
 */
export const TAP_MERGE_MS = 1500;
