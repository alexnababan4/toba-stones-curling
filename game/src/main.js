// Browser entry point: wires the match state, input, audio and renderer
// together into a requestAnimationFrame loop. All rules live in
// game-state.js and all drawing in the render modules, so this file stays
// a thin shell. A small window.__toba handle exposes deterministic scenes
// for screenshots and tinkering.

import { PLAYER, VIEW_H, VIEW_W, clamp } from './config.js';
import { createMatch, deliverPlayer, nextEnd, restartMatch, setupScene, update } from './game-state.js';
import { draw } from './render.js';
import { aimAngleTo, attachInput, clampWeight } from './input.js';
import { setSweep, stopSweep } from './sweeping.js';
import { speedOf } from './physics.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
if (!ctx) document.body.classList.add('no-canvas');

const audio = makeAudio();
let state = createMatch();
let spaceSweep = false;

state.onEvent = (type, data) => {
  if (type === 'impact') audio.impact(data.strength);
  else if (type === 'deliver') audio.deliver();
  else if (type === 'score') audio.score(data.points);
};

function press() {
  audio.unlock();
  if (state.paused) return;
  if (state.phase === 'aim' && state.turn === PLAYER) {
    deliverPlayer(state);
  } else if (state.phase === 'end-score') {
    nextEnd(state);
    audio.turn();
  } else if (state.phase === 'match-end') {
    restartMatch(state);
  }
}

const input = attachInput(canvas, {
  onAim(x, y) {
    if (state.phase === 'aim' && state.turn === PLAYER) {
      state.aim.angle = aimAngleTo(x, y);
    }
  },
  onAimNudge(delta) {
    if (state.phase === 'aim') state.aim.angle = clamp(state.aim.angle + delta, -0.2, 0.2);
  },
  onWeight(delta) {
    if (state.phase === 'aim') state.aim.weight = clampWeight(state.aim.weight + delta);
  },
  onCurlFlip() {
    if (state.phase === 'aim') state.aim.curl *= -1;
  },
  onPress() {
    press();
  },
  onSpace(down) {
    audio.unlock();
    if (down && state.phase !== 'sliding') press();
    spaceSweep = down && state.phase === 'sliding';
  },
  onRestart() {
    restartMatch(state);
    audio.unlock();
  },
  onPause() {
    state.paused = !state.paused;
  },
  onMute() {
    const muted = audio.toggleMute();
    state.message = muted ? 'Sound off (M to unmute).' : 'Sound on.';
  },
});

// While the player's stone slides, scrubbing the mouse (or holding Space)
// sweeps it: intensity from scrub speed, side from which half of the sheet
// the brush is on relative to the stone.
function applyPlayerSweep() {
  if (state.phase !== 'sliding' || state.turn !== PLAYER) return;
  const stone = state.stones.find((s) => s.id === state.activeId);
  if (!stone) return;
  const intensity = spaceSweep ? 1 : input.sweepIntensity();
  const side = input.mouse.y < stone.y ? -1 : 1;
  if (intensity > 0.05) setSweep(state.sweep, stone, intensity, side);
  else stopSweep(state.sweep);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  applyPlayerSweep();
  update(state, dt);

  const fastest = state.stones.reduce((m, s) => Math.max(m, speedOf(s)), 0);
  audio.update(fastest, state.sweep.active ? state.sweep.intensity : 0);

  // Keep the backing store crisp on hidpi displays.
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(VIEW_W * dpr);
  const h = Math.round(VIEW_H * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  draw(ctx, state, canvas.width, canvas.height);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Deterministic scenes for screenshots and debugging: __toba.scene('cover')
// swaps in a set-piece state; __toba.state reads the live match.
window.__toba = {
  get state() {
    return state;
  },
  scene(name) {
    state = setupScene(name);
    state.onEvent = () => {};
    return state;
  },
  restart(seed) {
    state = createMatch(seed);
    return state;
  },
};
