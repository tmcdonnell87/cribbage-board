/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/**
 * True in the Capacitor/Android build, false on the web. Replaced textually by
 * Vite's `define` (see vite.config.ts), so `if (__NATIVE__)` branches — and the
 * dynamic imports inside them — are dead-code eliminated from the web bundle.
 */
declare const __NATIVE__: boolean;
