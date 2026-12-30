// Stone physics: sliding friction, rotation curl that bites harder as the
// stone slows, sweeping that cuts drag and steers the line, and elastic
// stone-on-stone collisions (the takeout). Pure maths, no DOM, so the same
// code drives the browser game, the trajectory preview and the tests.

import { PHYSICS, STONE_R, clamp } from './config.js';

export function makeStone(id, team, x, y) {
  return {
    id,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    curl: 1, // +1 curls toward the bottom of the sheet, -1 toward the top
    spin: 0, // visual rotation of the handle, radians
    spinRate: 0,
    moving: false,
    delivered: false, // true for the stone just thrown this turn
    removed: false,
  };
}

export const speedOf = (s) => Math.hypot(s.vx, s.vy);

// Advance one stone by dt. `sweep` is null or { intensity: 0..1, side: -1|1 }
// describing how hard the sweepers are working and on which side of the
// stone's path they are brushing.
export function stepStone(s, dt, sweep = null) {
  const speed = speedOf(s);
  if (speed <= 0) {
    s.moving = false;
    return;
  }
  // Curl rotates the stone's heading, and bites harder as it slows down —
  // the whole tactical heart of curling: the last metres bend the most.
  // Hard sweeping straightens the stone out, and brushing one side harder
  // steers the heading toward that side. Modelling both as a bounded
  // heading rotation keeps the line believable however long the slide.
  const slowFactor = clamp(1.25 - speed / 360, 0.12, 1);
  let turnRate = s.curl * PHYSICS.curlRate * slowFactor;
  if (sweep && sweep.intensity > 0) {
    turnRate *= 1 - 0.75 * sweep.intensity;
    turnRate += sweep.side * PHYSICS.sweepSteerRate * sweep.intensity;
  }
  const turn = turnRate * dt;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const vx = s.vx * cos - s.vy * sin;
  const vy = s.vx * sin + s.vy * cos;
  s.vx = vx;
  s.vy = vy;

  // Friction opposes travel; swept ice is dramatically slicker, so a swept
  // stone carries several metres farther on the same weight.
  const drag = PHYSICS.friction * (sweep ? 1 - (1 - PHYSICS.sweptFrictionScale) * sweep.intensity : 1);
  const newSpeed = Math.max(0, speedOf(s) - drag * dt);
  if (newSpeed < PHYSICS.stopSpeed && speed < 26) {
    s.vx = 0;
    s.vy = 0;
    s.moving = false;
  } else {
    const scale = newSpeed / speedOf(s);
    s.vx *= scale;
    s.vy *= scale;
    s.moving = newSpeed > 0;
  }

  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.spin += s.spinRate * dt;
  s.spinRate *= Math.max(0, 1 - 0.25 * dt);
}

// Elastic collisions between equal-mass stones. Returns a list of impacts
// { x, y, strength } so the caller can play a click and flash a ring.
export function collideStones(stones) {
  const impacts = [];
  const live = stones.filter((s) => !s.removed);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = STONE_R * 2;
      if (d === 0 || d >= minD) continue;
      const nx = dx / d;
      const ny = dy / d;
      // Separate the overlap so stones never sit inside each other.
      const push = (minD - d) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      // Exchange the velocity components along the line of centres, scaled
      // by restitution: a head-on hit stops the shooter dead (a takeout),
      // a glancing hit deflects both stones (a raise or a chip).
      const van = a.vx * nx + a.vy * ny;
      const vbn = b.vx * nx + b.vy * ny;
      const closing = van - vbn;
      if (closing <= 0) continue;
      const impulse = ((1 + PHYSICS.restitution) / 2) * closing;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      a.moving = speedOf(a) > 0;
      b.moving = speedOf(b) > 0;
      // A struck stone picks up a little rotation from the contact.
      b.spinRate += (nx * (a.vy - b.vy) - ny * (a.vx - b.vx)) * 0.004;
      impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: clamp(closing / 320, 0, 1) });
    }
  }
  return impacts;
}

// Step every stone with substeps so fast takeouts cannot tunnel through a
// guard. `sweepFor(stone)` returns the sweep acting on that stone, if any.
export function stepWorld(stones, dt, sweepFor = () => null) {
  const impacts = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (!s.removed && (s.vx !== 0 || s.vy !== 0)) stepStone(s, h, sweepFor(s));
    }
    impacts.push(...collideStones(stones));
  }
  return impacts;
}

export const anyMoving = (stones) => stones.some((s) => !s.removed && speedOf(s) > 0.5);

// Simulate a delivery on empty ice for the aiming preview. Returns sampled
// points along the path plus where the stone would come to rest. The preview
// stops early if the path would clip a stone already in play, and flags it.
export function simulatePath(start, angle, weight, curl, obstacles = []) {
  const ghost = makeStone(-1, 'red', start.x, start.y);
  ghost.vx = Math.cos(angle) * weight;
  ghost.vy = Math.sin(angle) * weight;
  ghost.curl = curl;
  const points = [{ x: ghost.x, y: ghost.y }];
  let hit = null;
  for (let t = 0; t < 14; t += 1 / 120) {
    stepStone(ghost, 1 / 120, null);
    if (points.length === 0 || Math.hypot(ghost.x - points[points.length - 1].x, ghost.y - points[points.length - 1].y) > 26) {
      points.push({ x: ghost.x, y: ghost.y });
    }
    for (const o of obstacles) {
      if (!o.removed && Math.hypot(o.x - ghost.x, o.y - ghost.y) < STONE_R * 2) {
        hit = o;
        break;
      }
    }
    if (hit || speedOf(ghost) <= 0) break;
  }
  return { points, rest: { x: ghost.x, y: ghost.y }, hit };
}

// Weight needed for a stone delivered from `fromX` to stop near `toX` on
// unswept ice, from v^2 = 2 * friction * distance. The AI skip and the
// weight-meter labels both lean on this.
export function weightForDistance(distance) {
  return Math.sqrt(2 * PHYSICS.friction * Math.max(0, distance));
}
