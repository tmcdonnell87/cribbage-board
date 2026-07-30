import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Two targets from one source tree:
//   vite build                 -> dist/        the web PWA (service worker + manifest)
//   vite build --mode native   -> dist-native/ the payload Capacitor packages into the APK
//
// The native target must not ship a service worker. Inside the WebView the files
// are already local, so a precaching SW duplicates them into Cache Storage and —
// worse — keeps serving the PREVIOUS APK's assets after an in-place update,
// because nothing ever invalidates that cache.
//
// `base` deliberately stays the default '/': Capacitor serves from
// https://localhost/, so root-absolute asset URLs resolve unchanged, and not
// setting it is what keeps the web output byte-identical.
//
// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const native = mode === 'native';

  return {
    // Compile-time platform flag. Replaced textually, so `if (__NATIVE__)` branches
    // (and the dynamic imports inside them) are dead-code eliminated from the web
    // bundle — no Capacitor plugin chunk ever reaches the browser.
    define: { __NATIVE__: JSON.stringify(native) },
    // Allow access via the Tailscale tailnet hostname (tailscale serve proxies to this).
    preview: {
      allowedHosts: ['terry-server.tail465303.ts.net'],
    },
    plugins: [
      react(),
      // Spread rather than VitePWA({ disable: native }) so the native pipeline never
      // constructs the plugin at all, and the web pipeline's resolved plugin array is
      // textually identical to before this change.
      ...(native
        ? []
        : [
            VitePWA({
              registerType: 'autoUpdate',
              includeAssets: ['peg-icon.svg'],
              manifest: {
                name: 'Virtual Cribbage Board',
                short_name: 'Cribbage',
                description:
                  'A manual cribbage scoring counter — peg points by hand on a classic board.',
                theme_color: '#6f4b30',
                background_color: '#f4ede0',
                display: 'standalone',
                orientation: 'portrait',
                start_url: '.',
                scope: '.',
                icons: [
                  { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
                  { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
                  {
                    src: 'maskable-icon-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                ],
              },
              workbox: {
                globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2}'],
                runtimeCaching: [
                  {
                    urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                    handler: 'StaleWhileRevalidate',
                    options: { cacheName: 'google-fonts-stylesheets' },
                  },
                  {
                    urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                    handler: 'CacheFirst',
                    options: {
                      cacheName: 'google-fonts-webfonts',
                      expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
                      cacheableResponse: { statuses: [0, 200] },
                    },
                  },
                ],
              },
            }),
          ]),
    ],
  };
});
