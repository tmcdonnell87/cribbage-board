// Regenerates the Android launcher-icon and splash sources in assets/ from the same
// board artwork as public/peg-icon.svg. `npm run android:assets` then turns them into
// the mipmap density buckets and splash drawables. Run this if the art changes.
//
//   node scripts/gen-android-icons.mjs && npm run android:assets
//
// sharp comes in via @capacitor/assets rather than as a direct dependency.

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const sharp = require(
  require.resolve('sharp', {
    paths: [require.resolve('@capacitor/assets/package.json').replace(/package\.json$/, '')],
  }),
);

const WOOD = '#6f4b30'; // --wood
const CREAM = '#f4ede0'; // --bg-app

// public/peg-icon.svg minus its outer wood frame — the cream panel, the serpentine
// lane and the three pegs, in the source 512 coordinate space. Each output below
// supplies its own background.
const BOARD = `
  <rect x="56" y="56" width="400" height="400" rx="60" fill="#efe6cf"/>
  <path d="M150,150 V362 a53,53 0 0 0 106,0 V150 a53,53 0 0 1 106,0 V362"
        fill="none" stroke="rgba(74,48,22,0.16)" stroke-width="15" stroke-linecap="round"/>
  <circle cx="150" cy="205" r="22" fill="#d1402c"/>
  <circle cx="143" cy="198" r="7" fill="rgba(255,255,255,0.6)"/>
  <circle cx="256" cy="300" r="22" fill="#2f6f8f"/>
  <circle cx="249" cy="293" r="7" fill="rgba(255,255,255,0.6)"/>
  <circle cx="362" cy="180" r="22" fill="#4f9a4a"/>
  <circle cx="355" cy="173" r="7" fill="rgba(255,255,255,0.6)"/>
  <circle cx="362" cy="180" r="34" fill="none" stroke="#d6a43a" stroke-width="7"/>
`;

// Adaptive-foreground framing. @capacitor/assets wraps the foreground mipmap in
// <inset android:inset="16.7%">, which already maps this canvas onto the central
// 66.6% of the 108dp layer — i.e. exactly the 72dp mask-safe circle. So the art here
// should be near-full-bleed, NOT pre-inset to 66% as well; doing both would shrink it
// to ~44% of the final icon. The only margin needed is enough that a circular mask
// doesn't nick the panel's corners: 88% of the canvas, which lands at ~63 of 72dp.
//
//   panel is 400 wide in the 512 source space -> 1024 * 0.88 = 901px
const F_SCALE = 901 / 400; // 2.2525
const F_OFFSET = (1024 - 901) / 2 - 56 * F_SCALE; // centre the panel, not the viewBox

// Splash: the whole icon, centred small on a cream field.
const S_SIZE = 2732;
const S_ICON = 620;
const S_SCALE = S_ICON / 512;
const S_OFFSET = (S_SIZE - S_ICON) / 2;

const outputs = [
  // Full square icon: legacy launchers and any non-adaptive surface.
  [
    'assets/icon-only.png',
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512">
       <rect width="512" height="512" rx="96" fill="${WOOD}"/>
       ${BOARD}
     </svg>`,
  ],
  // Adaptive background layer: the flat wood field, full bleed.
  [
    'assets/icon-background.png',
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">
       <rect width="1024" height="1024" fill="${WOOD}"/>
     </svg>`,
  ],
  // Adaptive foreground layer: the board panel on transparency (see F_SCALE above).
  [
    'assets/icon-foreground.png',
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">
       <g transform="translate(${F_OFFSET.toFixed(2)},${F_OFFSET.toFixed(2)}) scale(${F_SCALE.toFixed(4)})">
         ${BOARD}
       </g>
     </svg>`,
  ],
  // Splash. splash-dark is identical: there is no dark theme, and shipping only the
  // light one makes a dark-mode launch flash white or black.
  ...['assets/splash.png', 'assets/splash-dark.png'].map((path) => [
    path,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${S_SIZE}" height="${S_SIZE}">
       <rect width="${S_SIZE}" height="${S_SIZE}" fill="${CREAM}"/>
       <g transform="translate(${S_OFFSET},${S_OFFSET}) scale(${S_SCALE.toFixed(4)})">
         <rect width="512" height="512" rx="96" fill="${WOOD}"/>
         ${BOARD}
       </g>
     </svg>`,
  ]),
];

mkdirSync('assets', { recursive: true });
for (const [path, svg] of outputs) {
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  writeFileSync(path, buf);
  const { width, height } = await sharp(buf).metadata();
  console.log(`${path}  ${width}x${height}  ${buf.length} bytes`);
}
