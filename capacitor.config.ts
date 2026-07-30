import type { CapacitorConfig } from '@capacitor/cli';

// Native Android shell around the same React bundle the web PWA ships. Everything
// is packaged into the APK, so the app is fully offline from first launch and makes
// no network requests at all.
const config: CapacitorConfig = {
  // PERMANENT. Android identifies an app by (appId, signing key); changing either
  // later produces a different app that cannot upgrade over this one, and the
  // uninstall takes the saved game in localStorage with it.
  appId: 'com.terryandemily.cribbage',
  // What shows under the launcher icon — matches the PWA manifest's short_name.
  appName: 'Cribbage',
  // Built by `npm run build:native`, never `dist/`: dist/ is what
  // .github/workflows/deploy.yml rsyncs to the web host, and it contains the
  // service worker that must NOT go inside the APK.
  webDir: 'dist-native',
  server: {
    // Default, stated explicitly because it defines the WebView's origin
    // (https://localhost) and therefore which localStorage bucket holds the saved
    // game. Changing this later orphans every in-progress game.
    androidScheme: 'https',
  },
  android: {
    // Turn on for chrome://inspect while bringing the app up; off for ship.
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SystemBars: {
      // LIGHT = dark bar icons on a light background. The app chrome is cream
      // (--bg-app #f4ede0) and there is no dark theme, so pin it rather than
      // letting DEFAULT follow the device's night mode and go white-on-cream.
      style: 'LIGHT',
      // Default, stated explicitly because the layout depends on it: injects
      // --safe-area-inset-* onto <html> for WebViews where env() reads 0 under
      // Android 15+ forced edge-to-edge. src/index.css reads both via max().
      insetsHandling: 'css',
      hidden: false,
    },
  },
};

export default config;
