# Virtual Cribbage Board

An installable, offline PWA **cribbage scoring counter** — not a card game. The app never
deals or scores cards; players tap chips to peg points manually on a classic wood-and-brass
serpentine board.

- **Players:** 2 or 3
- **Game length:** 60 (once around) or 120 (twice around)
- **Win modes:** First across, or Finish the hand (house rule)

Taps in quick succession count as one pegging move, so `+5` then `+1` is a single +6 that
one Undo takes back — and the trailing peg shows the whole move. The screen stays awake
while a game is in progress, and your game survives closing the app.

## Run

```bash
npm install
npm run dev        # dev server
npm run build      # web PWA -> dist/
npm run preview    # serve the build (verify offline / installable)
npm run typecheck
```

## Android app

The same web bundle ships as a native APK via Capacitor. Everything is packaged in, including
the fonts, so the app is fully offline from first launch and makes no network requests at all.
It's portrait-locked on phones.

```bash
npm run android:sync      # native build -> dist-native/, then cap sync
npm run android:debug     # unsigned debug APK
npm run android:apk       # signed release APK (versioned from git)
npm run android:assets    # regenerate launcher icons from assets/
npm run android:publish   # WEB_HOST=user@host, uploads to the web host
```

Output lands at `android/app/build/outputs/apk/release/app-release.apk`, and it is served
at `/cribbage.apk` with install instructions at `/download.html`.

**Publishing goes through CI**, because the web host authorises the `SSH_DEPLOY_KEY` held
in GitHub Actions rather than workstation keys. The APK is still built and signed locally —
the release keystore deliberately never reaches CI — and travels as a release asset:

```bash
CODE=$(git rev-list --count HEAD)
npm run android:apk
gh release create "android-v$CODE" \
  android/app/build/outputs/apk/release/app-release.apk#cribbage.apk \
  --title "Android app v$CODE" --notes "..."
gh workflow run publish-apk.yml -f tag="android-v$CODE"
```

`npm run android:publish` does the same upload directly over SSH, for a machine that has
been granted host access separately.

Requires a JDK (21) and the Android SDK; `android/local.properties` points at the SDK path and
is not committed.

**Signing.** Release builds are signed with a key outside the repo, described by
`~/.secrets/cribbage-android/keystore.properties`. If that file is missing, release builds
still succeed but come out unsigned (and won't install). **Back this keystore up.** Android
identifies an app by its signature — losing the key means no future build can install over an
existing one, and users would have to uninstall first, losing their saved game.

Launcher art lives in `assets/`, regenerated from the board artwork by
`node scripts/gen-android-icons.mjs`.

## Stack

React + Vite + TypeScript. `vite-plugin-pwa` for the service worker and manifest on the web;
Capacitor 8 for Android. The board is drawn as SVG; the rest is flexbox/grid. State is a single
reducer persisted to `localStorage`.
