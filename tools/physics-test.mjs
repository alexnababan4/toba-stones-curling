// Physics sanity checks: a draw stops near the button, curl bends the
// line, sweeping carries a stone farther and steers it, and a head-on
// takeout transfers momentum. Run: node tools/physics-test.mjs

import { HACK, HOUSE } from '../game/src/config.js';
import { makeStone, simulatePath, speedOf, stepWorld } from '../game/src/physics.js';
import { createMatch, deliverPlayer, update } from '../game/src/game-state.js';

let failures = 0;
function check(name, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
  if (!ok) failures++;
}

// 1. A draw-weight stone stops in the house.
const draw = simulatePath(HACK, -0.06, 322, 1, []);
const drawDist = Math.hypot(draw.rest.x - HOUSE.x, draw.rest.y - HOUSE.y);
check('draw stops in house', drawDist < HOUSE.r, `rest=(${draw.rest.x.toFixed(0)},${draw.rest.y.toFixed(0)}) dist=${drawDist.toFixed(0)}`);

// 2. Curl bends the path sideways by a clearly visible amount.
const straight = simulatePath(HACK, 0, 322, 0, []);
const curled = simulatePath(HACK, 0, 322, 1, []);
check('curl bends line', curled.rest.y - straight.rest.y > 40, `bend=${(curled.rest.y - straight.rest.y).toFixed(0)}px`);

// 3. Sweeping carries the stone farther and steers it toward the brush side.
function slide(sweep) {
  const s = makeStone(1, 'red', HACK.x, HACK.y);
  s.vx = 300;
  s.curl = 0;
  for (let t = 0; t < 20 && speedOf(s) > 0; t += 1 / 120) {
    stepWorld([s], 1 / 120, () => sweep);
  }
  return s;
}
const plain = slide(null);
const swept = slide({ intensity: 1, side: -1 });
check('sweeping extends slide', swept.x > plain.x + 120, `plain x=${plain.x.toFixed(0)} swept x=${swept.x.toFixed(0)}`);
check('sweeping steers line', swept.y < plain.y - 25, `plain y=${plain.y.toFixed(0)} swept y=${swept.y.toFixed(0)}`);

// 4. Head-on takeout: shooter nearly stops, target leaves at speed.
const shooter = makeStone(2, 'red', 700, HOUSE.y);
shooter.vx = 420;
const target = makeStone(3, 'yellow', 760, HOUSE.y);
for (let t = 0; t < 0.4; t += 1 / 240) stepWorld([shooter, target], 1 / 240);
check(
  'takeout transfers momentum',
  speedOf(target) > 300 && speedOf(shooter) < 80,
  `shooter=${speedOf(shooter).toFixed(0)} target=${speedOf(target).toFixed(0)}`,
);

// 5. A full simulated match runs to completion without getting stuck.
const state = createMatch(99);
let guard = 0;
while (state.phase !== 'match-end' && guard++ < 200000) {
  if (state.phase === 'aim') {
    state.aim.angle = -0.05 + (guard % 5) * 0.02;
    state.aim.weight = 300 + (guard % 7) * 22;
    state.aim.curl = guard % 2 ? 1 : -1;
    deliverPlayer(state);
  } else if (state.phase === 'end-score') {
    const { nextEnd } = await import('../game/src/game-state.js');
    nextEnd(state);
  }
  update(state, 1 / 60);
}
check(
  'full match completes',
  state.phase === 'match-end' && state.scores.red.length === 4,
  `score MERAH ${state.totals.red} - ${state.totals.yellow} KUNING, ends=${state.scores.red.length}`,
);

console.log(failures === 0 ? '\nAll physics checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
