# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

**Built and shipping.** The app is a React + Vite + TypeScript PWA, deployed to an OCI web
host by `.github/workflows/deploy.yml` on every push to `main`, and also packaged as a native
**Android app** via Capacitor 8 (see "Two build targets" below).

The original spec lives in the (gitignored, local-only) design handoff bundle under
`design_handoff_cribbage_counter/`. It remains the authority on **board geometry, design
tokens, and product rules** — reproduce its colors, typography, spacing and geometry precisely
if you touch them. It is *not* current on what exists: the board, both win modes, undo,
persistence and PWA packaging are all done.

## What this is

A **Virtual Cribbage Board** — a *scoring counter*, not a card game. The app never deals or
scores cards; players tap chips to peg points manually. Mobile-first, works on desktop, and
installs as a PWA or a native Android app. The board is drawn as an **SVG**; the rest is
ordinary flexbox/grid.

## The design files (reference only — do not copy verbatim)

The `.dc.html` files are streaming "Design Component" prototypes that depend on a proprietary
`.dc.html` runtime (`support.js`, not included) and will not run standalone. Treat them as
visual/behavioral references to *recreate* in real code, not as production source.

- `Cribbage Counter - Mobile.dc.html` — **primary**: mobile counter, vertical serpentine
  board, finish-the-hand flow, chip grid. (Prototype renders two phones, 60 & 120, side by
  side for comparison.)
- `Cribbage Counter.dc.html` — desktop counter, horizontal serpentine.
- `Cribbage Board - Directions.dc.html` — four board-treatment explorations (context only).
  The chosen direction is the **classic peg board** with packed parallel lanes curving around
  the bends.
- `ios-frame.jsx` — prototype-only iPhone bezel for presentation. **Not product code — ignore
  it.** The real PWA renders full-bleed.

## Core architecture (when building)

**Single-screen app.** Layout top→bottom: header bar → conditional status banner → **board
(`flex:1`, the focal point, max vertical space)** → control dock (player selector pills +
quick-add chip grid).

**Game state** (local only; persist to `localStorage` and rehydrate on load):
```
game = {
  target,                            // 60 (once around) | 120 (twice around)
  players: [{ name, color, score, prev }],  // 2 or 3; prev = trailing/leapfrog peg
  active,                            // selected player index
  history: [{ pi, score, prev }],    // single-level-undo snapshot stack
  decided: null | { idx, max, tie }, // set by End hand
}
```
Transitions: `setActive`, `addTo` (push snapshot, `prev=score`, clamp score to
`target + headroom`), `undo` (pop/restore), `endHand` (compute max → `decided`), `playOn`
(`decided=null`, scores untouched).

**Two win modes (support both):**
- *First across* — first to reach target wins immediately.
- *Finish the hand* (house rule) — crossing target does NOT end the game; keep counting past
  target (122 beats 121) so true totals compare, but the **peg parks visually at the final
  hole**. When ≥1 player is across, show the "Finish the hand" banner with **End hand**;
  highest total wins. Ties: show "Tied at N — keep pegging," keep scores, **Play on**.

**The board is the heart of the product.** It is a single continuous serpentine centerline;
each player is a parallel lane offset perpendicular to it, so lanes curve concentrically
around bends (no jump gaps). Score→peg mapping uses `pointAtLength` along the centerline with
a `min(score, target)` clamp and a `(laneIndex - (n-1)/2) * 15px` perpendicular offset. Exact
viewBoxes, path `d` strings, bend radii, hole/peg sizes, and label placement are specified in
the README's **"Board geometry"** section — copy those numbers exactly for both mobile
(vertical, `0 0 340 510`) and desktop (horizontal, `0 0 920 470`).

## Scope boundaries

- **In scope:** manual pegging, 2–3 players, 60/120 length, both win modes, undo, rapid-tap
  merging, localStorage persistence, PWA packaging, native Android packaging.
- **Out of scope** (do not build): history log, skunk detection, sound/haptics, theme toggle.

## Two build targets

One source tree, two outputs. Keeping them apart matters:

- `npm run build` → `dist/` — the **web PWA**, with the service worker and manifest. This is
  what `deploy.yml` rsyncs to the OCI host.
- `npm run build:native` → `dist-native/` — the payload Capacitor packages into the APK, with
  **vite-plugin-pwa omitted entirely**. A precaching service worker inside the WebView
  duplicates Capacitor's local file serving and keeps serving the *previous* APK's assets
  after an in-place update, because nothing invalidates that cache. `capacitor.config.ts`
  points `webDir` at `dist-native` for exactly this reason — never repoint it at `dist`.

Platform-conditional code goes behind the `__NATIVE__` define (see `vite.config.ts`), which is
replaced textually so `if (__NATIVE__)` branches and the dynamic imports inside them are
dead-code eliminated from the web bundle. Verify with
`grep -r capacitor dist/assets/` — it should find nothing.

**Which target needs a rebuild?** A web/UI change needs neither an APK nor a native rebuild
beyond the next `android:sync`. A native change (app name, icon, manifest, permissions,
Capacitor or plugin bump, anything under `android/`) needs a new APK and a reinstall.

## Commands

- `npm install` — install dependencies. Node 24 (nvm default); `@capacitor/cli` needs ≥ 22.
- `npm run dev` — Vite dev server.
- `npm run build` / `npm run build:native` — see "Two build targets".
- `npm run preview` — serve the production build (use to verify the installable/offline PWA).
- `npm run typecheck` — strict TypeScript check, no emit. Covers `capacitor.config.ts`.
- `npm run android:sync` — native build + `cap sync android`.
- `npm run android:debug` — unsigned debug APK.
- `npm run android:apk` — **signed** release APK, versioned from git.
- `npm run android:assets` — regenerate launcher icons and splashes from `assets/`.
- `npm run android:publish` — `WEB_HOST=user@host`, uploads the signed APK over SSH. Only
  works from a machine with direct host access; see "Publishing the APK" below.
- `npm run android:open` — open the project in Android Studio.

Toolchain on the dev box (exported from `~/.bashrc`; a non-interactive shell must set them
itself, and `android/local.properties` carries `sdk.dir`): `JAVA_HOME=~/.local/jdk-21`,
`ANDROID_HOME=~/android-sdk` (compileSdk/targetSdk **36**, build-tools 36.0.0).

PWA icons come from `public/peg-icon.svg` via
`npx @vite-pwa/assets-generator --preset minimal-2023 public/peg-icon.svg`. Android launcher
art is separate: `node scripts/gen-android-icons.mjs && npm run android:assets`. Regenerate
both if the source SVG changes.

### Publishing the APK

**It goes through CI, not over SSH from here.** The web host authorises the
`SSH_DEPLOY_KEY` secret held in GitHub Actions; it does *not* authorise workstation keys
(verified: this box's `~/.ssh/id_ed25519` authenticates fine on `klaus-oci` and is refused
by the web host). But the release keystore must never reach CI either — so the APK is built
and signed locally and travels to the workflow as a **GitHub release asset**:

```bash
CODE=$(git rev-list --count HEAD)
npm run android:apk
gh release create "android-v$CODE" \
  android/app/build/outputs/apk/release/app-release.apk#cribbage.apk \
  --title "Android app v$CODE" --notes "..."
gh workflow run publish-apk.yml -f tag="android-v$CODE"
```

`workflow_dispatch` only sees workflow files on the **default branch**, so
`publish-apk.yml` must be merged to `main` before the last line will work. Same pattern as
`~/backgammon`, which is where it came from.

**Signing.** Release builds are signed with a key outside the repo, described by
`~/.secrets/cribbage-android/keystore.properties`. If that file is missing, release builds
still succeed but come out **unsigned** (and won't install). **Back this keystore up.** Android
identifies an app by `(appId, signature)` — losing the key means no future build can install
over an existing one, and the forced uninstall **deletes the saved game** from the WebView's
localStorage. The same applies to `appId` in `capacitor.config.ts`: treat it as permanent.

### Code map
- `src/types.ts` — state model + shared constants (player palette, chip amounts, headroom,
  `TAP_MERGE_MS`).
- `src/game/reducer.ts` — `gameReducer` + actions (`NEW_GAME`/`SET_ACTIVE`/`ADD_TO`/`UNDO`/
  `END_HAND`/`PLAY_ON`/`RESET`), plus `pendingUndo()` (what the next Undo removes);
  `src/game/storage.ts` — localStorage persistence.
- `src/board/geometry.ts` — serpentine path `d` strings, viewBoxes, and `computeBoard()` (peg
  positioning via `getPointAtLength` + perpendicular lane offset); `src/board/Board.tsx` — SVG.
- `src/components/` — `SetupScreen`, `Header`, `StatusBanner`, `PlayerSelector`, `ChipGrid`,
  `ControlDock`, `CustomChipModal`; `src/App.tsx` — shell (setup vs counter, responsive).
- `src/hooks/` — `useMediaQuery`, `useKeepAwake` (screen stays lit while playing),
  `useChainOpen` (is a rapid-tap run still open — display only), `useBackHandler`.
- `src/native/backButton.ts` — single Android back listener over a LIFO handler stack.
- `scripts/` — `gen-android-icons.mjs` (launcher/splash art), `publish-apk.sh` (upload).

### Rapid-tap merging (`TAP_MERGE_MS`)

Taps under 1.5 s apart **on the same player** are one pegging event: they share a history entry
so one Undo takes the whole run, and `prev` stays where the run began so the trailing peg shows
the full move. The score is still applied synchronously on every tap — nothing is deferred, and
a merged run yields the identical score to separate adds.

The window **rolls** from the last tap. Expiry is **passive** (a stale timestamp the reducer
re-checks), never a timer that dispatches — so scoring never depends on a timer firing, which
matters on a hidden tab or a locked phone. `ADD_TO` therefore carries a `Date.now()` stamp from
the dispatcher, keeping `gameReducer` pure.

`load()` must null `chain` on rehydration — required, not defensive: games saved before `chain`
existed have no such key, and `undefined` would pass a `!== null` test and then throw.

### Android gotchas that cost real time
- `android:enableOnBackInvokedCallback="false"` is required. targetSdk 36 enables predictive
  back, which bypasses how `@capacitor/app` delivers `backButton` to JS.
- A qualified resource (`values-v27/styles.xml`) **replaces** a style wholesale rather than
  merging, so every item must be repeated there.
- `--` is not permitted inside XML comments, so Android XML can't quote CSS custom properties
  by name.
- `viewport-fit=cover` in `index.html` is load-bearing: `SystemBars` only forwards real
  system-bar insets when it's present. CSS reads insets as
  `max(env(safe-area-inset-*), var(--safe-area-inset-*))` because Android WebView below
  Chromium 140 returns wrong values from `env()`.
- `@capacitor/assets` already wraps the adaptive foreground in `inset="16.7%"`, which maps the
  canvas onto the 72dp safe zone — so the art in `assets/icon-foreground.png` is deliberately
  near-full-bleed and must **not** also be pre-inset to 66%.
- `android:screenOrientation="portrait"` is a **phone-only** lock: Android 16 ignores it on
  displays ≥ 600dp, so tablets rotate into the ≥760px wide layout.
