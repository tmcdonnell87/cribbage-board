import { useEffect, useState } from 'react';

/**
 * True while `at` (a `Date.now()` stamp) is younger than `ms`, flipping to false on a
 * timer. Used to show a tap-merge run as open for exactly as long as the reducer would
 * still merge the next tap.
 *
 * Display only. The reducer decides whether taps really merge, by re-checking the
 * timestamp on every add — so a throttled or late timer here can leave the visual cue
 * up a moment too long, but it can never affect a score.
 */
export function useChainOpen(at: number | null, ms: number): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (at === null) {
      setOpen(false);
      return;
    }
    const remaining = at + ms - Date.now();
    if (remaining <= 0) {
      setOpen(false); // already stale (e.g. rehydrated from storage)
      return;
    }
    setOpen(true);
    // Keyed on `at`, so each tap clears this timer and starts a fresh full window —
    // that's what makes the view's window roll in step with the reducer's. Under
    // StrictMode the double-invoke recomputes `remaining` from the current clock, so
    // there is exactly one live timer and its deadline is still the right instant.
    const timer = window.setTimeout(() => setOpen(false), remaining);
    return () => window.clearTimeout(timer);
  }, [at, ms]);

  return open;
}
