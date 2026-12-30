// Player input: mouse aim, click / Space to deliver, scrub the mouse (or
// hold Space) to sweep while the stone slides, arrow keys for fine aim and
// weight, C to flip the curl, R to restart, P to pause, M to mute.
// The module only translates events into callbacks; game rules live in
// game-state.js and rendering in the render modules.

import { HACK, PHYSICS, VIEW_H, VIEW_W, clamp } from './config.js';

export function attachInput(canvas, hooks) {
  const mouse = { x: VIEW_W / 2, y: VIEW_H / 2, lastX: 0, lastY: 0, lastT: 0, speed: 0 };
  let spaceHeld = false;

  // Convert a browser event into the game's 1280x800 logical space.
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(event);
    const now = performance.now();
    const dt = Math.max(1, now - mouse.lastT) / 1000;
    const moved = Math.hypot(p.x - mouse.lastX, p.y - mouse.lastY);
    // Smoothed scrub speed drives sweep intensity.
    mouse.speed = mouse.speed * 0.55 + (moved / dt) * 0.45;
    mouse.lastX = p.x;
    mouse.lastY = p.y;
    mouse.lastT = now;
    mouse.x = p.x;
    mouse.y = p.y;
    hooks.onAim(p.x, p.y);
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = toLogical(event);
    hooks.onPress(p.x, p.y);
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    hooks.onWeight(event.deltaY < 0 ? 6 : -6);
  }, { passive: false });

  // Touch: drag to aim, release to deliver; scrub to sweep.
  canvas.addEventListener('touchstart', (event) => {
    const t = event.touches[0];
    const p = toLogical(t);
    mouse.x = p.x;
    mouse.y = p.y;
    hooks.onAim(p.x, p.y);
  }, { passive: true });
  canvas.addEventListener('touchmove', (event) => {
    const t = event.touches[0];
    const p = toLogical(t);
    mouse.speed = Math.min(1400, mouse.speed + Math.hypot(p.x - mouse.x, p.y - mouse.y) * 14);
    mouse.x = p.x;
    mouse.y = p.y;
    hooks.onAim(p.x, p.y);
  }, { passive: true });
  canvas.addEventListener('touchend', () => hooks.onPress(mouse.x, mouse.y));

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ') {
      event.preventDefault();
      if (!spaceHeld) {
        spaceHeld = true;
        hooks.onSpace(true);
      }
    } else if (key === 'arrowleft') hooks.onAimNudge(-0.004);
    else if (key === 'arrowright') hooks.onAimNudge(0.004);
    else if (key === 'arrowup') hooks.onWeight(6);
    else if (key === 'arrowdown') hooks.onWeight(-6);
    else if (key === 'c') hooks.onCurlFlip();
    else if (key === 'r') hooks.onRestart();
    else if (key === 'p') hooks.onPause();
    else if (key === 'm') hooks.onMute();
    else if (key === 'enter') hooks.onPress(mouse.x, mouse.y);
  });

  window.addEventListener('keyup', (event) => {
    if (event.key === ' ') {
      spaceHeld = false;
      hooks.onSpace(false);
    }
  });

  return {
    mouse,
    get spaceHeld() {
      return spaceHeld;
    },
    // Sweep intensity from mouse scrubbing, decaying when the mouse rests.
    sweepIntensity() {
      mouse.speed *= 0.9;
      if (spaceHeld) return 1;
      return clamp((mouse.speed - 260) / 1100, 0, 1);
    },
  };
}

// Aim angle from the hack toward a point, clamped to a sane delivery cone.
export function aimAngleTo(x, y) {
  const angle = Math.atan2(y - HACK.y, Math.max(60, x - HACK.x));
  return clamp(angle, -0.2, 0.2);
}

export function clampWeight(weight) {
  return clamp(weight, PHYSICS.weightMin, PHYSICS.weightMax);
}
