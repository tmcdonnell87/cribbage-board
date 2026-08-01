import { useEffect } from 'react';

/**
 * Holds the screen awake while `active`.
 *
 * A cribbage hand is minutes of dealing and counting with no taps at all, so the OS
 * would otherwise dim the board mid-game.
 *
 * Native: `@capacitor-community/keep-awake`, which sets `FLAG_KEEP_SCREEN_ON` on the
 *   Activity window. That's window-scoped, so backgrounding the app releases it for
 *   free, and it needs no Android permission. Imported dynamically — with
 *   `__NATIVE__` false the whole branch is dead-code eliminated, so the web bundle
 *   never gains a Capacitor chunk.
 * Web: the Screen Wake Lock API. Browsers release the sentinel whenever the document
 *   hides, so it has to be re-requested on `visibilitychange`.
 *
 * Both paths fail silently. An unsupported or refused wake lock must never interrupt
 * a game — the screen just dims as it did before. Note iOS Safari has no Wake Lock
 * API at all, so the installed PWA on iOS is not covered.
 */
export function useKeepAwake(active: boolean): void {
  useEffect(() => {
    if (!active) return;

    // Captured per effect run. Under StrictMode the first run's in-flight request
    // settles after its own cleanup has set this, so that closure releases its own
    // lock immediately while the second run keeps its own — two momentarily, one
    // eventually, no orphans.
    let cancelled = false;

    if (__NATIVE__) {
      let held = false;
      void import('@capacitor-community/keep-awake')
        .then(async ({ KeepAwake }) => {
          const { isSupported } = await KeepAwake.isSupported();
          if (!isSupported || cancelled) return;
          await KeepAwake.keepAwake();
          held = true;
        })
        .catch(() => undefined);

      return () => {
        cancelled = true;
        if (!held) return;
        void import('@capacitor-community/keep-awake')
          .then(({ KeepAwake }) => KeepAwake.allowSleep())
          .catch(() => undefined);
      };
    }

    // `navigator.wakeLock` is typed but not implemented everywhere, so the runtime
    // check is still required.
    if (!('wakeLock' in navigator)) return;
    const wakeLock = navigator.wakeLock;
    let sentinel: WakeLockSentinel | null = null;

    const acquire = () => {
      if (cancelled || sentinel || document.visibilityState !== 'visible') return;
      wakeLock
        .request('screen')
        .then((s) => {
          if (cancelled) {
            void s.release().catch(() => undefined);
            return;
          }
          sentinel = s;
          s.addEventListener('release', () => {
            sentinel = null;
          });
        })
        .catch(() => {
          // NotAllowedError: hidden document, insecure context, permissions policy.
          // Nothing actionable.
        });
    };

    acquire();
    document.addEventListener('visibilitychange', acquire);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', acquire);
      const s = sentinel;
      sentinel = null;
      if (s && !s.released) void s.release().catch(() => undefined);
    };
  }, [active]);
}
