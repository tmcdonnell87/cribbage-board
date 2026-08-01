type Handler = () => void;

/**
 * Android hardware back button, as a LIFO stack of handlers: the most recently
 * mounted dismissible surface wins the press.
 *
 * The stack exists because `@capacitor/app` forwards back to JS as soon as *any*
 * listener is registered, and stops falling through to Android's default handling.
 * So there must be exactly one listener, and the "nothing to dismiss" branch is
 * mandatory rather than optional — without it, back would do nothing at all once the
 * first modal had been opened.
 */
const stack: Handler[] = [];
let installed = false;

function install(): void {
  // First statement, alone, so the web build eliminates everything below it and never
  // imports @capacitor/app.
  if (!__NATIVE__) return;
  if (installed) return;
  installed = true;

  void import('@capacitor/app')
    .then(({ App }) => {
      void App.addListener('backButton', () => {
        const top = stack[stack.length - 1];
        if (top) {
          top();
          return;
        }
        // Nothing to dismiss. Leaving is lossless: the whole AppState is in
        // localStorage and rehydrates on relaunch.
        void App.exitApp();
      });
    })
    .catch(() => undefined);
}

/** Registers `h` as the back handler until the returned cleanup runs. */
export function pushBackHandler(h: Handler): () => void {
  stack.push(h);
  install();
  return () => {
    const i = stack.lastIndexOf(h);
    if (i >= 0) stack.splice(i, 1);
  };
}
