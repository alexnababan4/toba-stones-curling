// Render the four entry screenshots headlessly with @napi-rs/canvas,
// driving the game's own draw() with deterministic scenes from
// game-state.js — the same code path the browser uses, no compositing.
// Usage: node tools/make-screenshots.mjs
// @napi-rs/canvas is resolved from a sibling tools/ install when it is not
// in this repo's node_modules.

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { draw } from '../game/src/render.js';
import { setupScene } from '../game/src/game-state.js';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..');
const require = createRequire(import.meta.url);

let canvasLib = null;
for (const candidate of ['@napi-rs/canvas', join(repo, '..', 'tools', 'node_modules', '@napi-rs', 'canvas')]) {
  try {
    canvasLib = require(candidate);
    break;
  } catch {
    // try the next location
  }
}
if (!canvasLib) {
  console.error('make-screenshots: @napi-rs/canvas not found (npm i @napi-rs/canvas)');
  process.exit(1);
}
const { createCanvas } = canvasLib;

const SHOTS = [
  ['1-cover.jpg', 'cover'],
  ['2-aiming.jpg', 'aim'],
  ['3-sweeping.jpg', 'sweep'],
  ['4-scoring.jpg', 'scoring'],
];

mkdirSync(join(repo, 'screenshots'), { recursive: true });
for (const [name, scene] of SHOTS) {
  const canvas = createCanvas(1280, 800);
  const ctx = canvas.getContext('2d');
  draw(ctx, setupScene(scene), 1280, 800);
  // Step quality down until the JPEG fits the 256 KiB screenshot cap.
  let quality = 88;
  let jpeg = canvas.toBuffer('image/jpeg', quality);
  while (jpeg.length > 262144 && quality > 40) {
    quality -= 8;
    jpeg = canvas.toBuffer('image/jpeg', quality);
  }
  writeFileSync(join(repo, 'screenshots', name), jpeg);
  console.log(`${name}  scene=${scene}  ${jpeg.length} bytes  quality=${quality}`);
}
