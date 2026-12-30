// Sweeping: brushing the ice in front of a moving stone. It melts a film of
// water that cuts friction (the stone travels farther), straightens the
// curl, and — brushed harder on one side — visibly bends the line toward
// that side. Every hard sweep leaves a bright brush trail on the ice so the
// player can see exactly where the sweepers worked.

import { clamp } from './config.js';

// Fresh sweep state. `side` is -1 when brushing above the stone's path
// (steering it up-sheet) and +1 below it. `x/y` track the brush head for
// rendering; `trail` accumulates the marks left on the ice.
export function makeSweep() {
  return {
    active: false,
    intensity: 0, // 0..1, how hard the brushes are working
    side: 1,
    x: 0,
    y: 0,
    phase: 0, // brush oscillation phase, for the broom animation
    trail: [], // { x, y, side, strength, age }
  };
}

// The player sweeps by scrubbing the mouse (speed = intensity) or holding
// Space (steady hard sweep). The AI sweeps its own draws when they look
// light. Both funnel through here.
export function setSweep(sweep, stone, intensity, side) {
  sweep.intensity = clamp(intensity, 0, 1);
  sweep.active = sweep.intensity > 0.08 && !!stone;
  if (side) sweep.side = side < 0 ? -1 : 1;
  if (stone) {
    sweep.x = stone.x;
    sweep.y = stone.y;
  }
}

export function stopSweep(sweep) {
  sweep.active = false;
  sweep.intensity = 0;
}

// Per-frame update while a stone slides: advance the brush animation, lay
// down trail marks under the brush head, and age older marks so the trail
// slowly frosts over once the stone has passed.
export function updateSweep(sweep, stone, dt) {
  sweep.phase += dt * (6 + sweep.intensity * 14);
  for (const mark of sweep.trail) mark.age += dt;
  sweep.trail = sweep.trail.filter((m) => m.age < 26);
  if (!sweep.active || !stone) return;
  sweep.x = stone.x;
  sweep.y = stone.y;
  const last = sweep.trail[sweep.trail.length - 1];
  if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) > 13) {
    sweep.trail.push({
      x: stone.x,
      y: stone.y,
      side: sweep.side,
      strength: 0.45 + sweep.intensity * 0.55,
      age: 0,
    });
    if (sweep.trail.length > 220) sweep.trail.shift();
  }
}

// What the physics step needs to know about the sweep acting on a stone:
// only the delivered stone can be swept, and only while it is moving.
export function sweepEffect(sweep, stone, activeId) {
  if (!sweep.active || !stone || stone.id !== activeId) return null;
  return { intensity: sweep.intensity, side: sweep.side };
}

// Pre-lay a believable brush trail along a curve. The deterministic
// screenshot scenes use this so a still frame shows where the sweepers have
// been working, exactly as a live delivery would leave behind.
export function layTrail(sweep, points, side = 1) {
  sweep.trail = points.map((p, i) => ({
    x: p.x,
    y: p.y,
    side,
    strength: 0.55 + 0.45 * Math.sin((i / Math.max(1, points.length - 1)) * Math.PI),
    age: (points.length - i) * 0.12,
  }));
  const last = points[points.length - 1];
  if (last) {
    sweep.x = last.x;
    sweep.y = last.y;
  }
}
