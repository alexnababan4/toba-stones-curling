// The AI skip: reads the house the way a human skip does and calls one of
// three shots — a draw to the button, a guard in front of the house, or a
// takeout on the opponent's shot stone. It aims with a little human error,
// scaled by how much pressure the end is under, so it is beatable but
// never silly.

import { HACK, HOUSE, HOG_X, STONE_R, TEAMS, clamp, dist, gauss, otherTeam } from './config.js';
import { simulatePath, weightForDistance } from './physics.js';

// Stones currently counting, closest first.
export function countingStones(stones) {
  return stones
    .filter((s) => !s.removed && dist(s.x, s.y, HOUSE.x, HOUSE.y) <= HOUSE.r + STONE_R)
    .sort((a, b) => dist(a.x, a.y, HOUSE.x, HOUSE.y) - dist(b.x, b.y, HOUSE.x, HOUSE.y));
}

// Who is lying shot right now, and by how much? Returns
// { team, count, closest } — count is how many that team would score if the
// end stopped here.
export function shotInfo(stones) {
  const counting = countingStones(stones);
  if (counting.length === 0) return { team: null, count: 0, closest: null };
  const team = counting[0].team;
  let count = 0;
  for (const s of counting) {
    if (s.team !== team) break;
    count++;
  }
  return { team, count, closest: counting[0] };
}

// Is there a guard sitting in the free-guard zone in front of the house?
function guardInFront(stones, team) {
  return stones.find(
    (s) => !s.removed && s.team === team && s.x > HOG_X && s.x < HOUSE.x - HOUSE.r && Math.abs(s.y - HOUSE.y) < 90,
  );
}

// Aim a delivery so the stone finishes near (tx, ty), allowing for the curl
// it will pick up on the way. Like a skip placing the broom wide of the
// target, we solve the start line by simulating the slide and nudging the
// angle until the resting spot lands on the target line.
function aimAt(tx, ty, weight, curlChoice) {
  const dx = Math.max(120, tx - HACK.x);
  let angle = Math.atan2(ty - HACK.y, dx) - curlChoice * 0.07;
  for (let i = 0; i < 4; i++) {
    const { rest } = simulatePath(HACK, angle, weight, curlChoice, []);
    angle += (ty - rest.y) / dx;
  }
  return clamp(angle, -0.2, 0.2);
}

// Choose the AI's shot. `state` is the match state; `rng` is seeded so
// replays and screenshots stay deterministic. Returns
// { kind, angle, weight, curl, call } where call is the skip's shout,
// shown on screen while the stone is delivered.
export function chooseShot(state, rng) {
  const me = state.turn;
  const foe = otherTeam(me);
  const info = shotInfo(state.stones);
  const myStonesLeft = 8 - state.thrown[me];
  const lastStone = myStonesLeft === 1;
  const iHaveHammer = state.hammer === me;
  const scoreDiff = state.totals[me] - state.totals[foe];

  let kind = 'draw';
  let target = { x: HOUSE.x, y: HOUSE.y };
  let weight = weightForDistance(HOUSE.x - HACK.x);

  const foeShot = info.team === foe ? info.closest : null;
  const myGuard = guardInFront(state.stones, me);

  if (foeShot && (info.count >= 2 || lastStone || !iHaveHammer)) {
    // Opponent is lying two, or this is the last chance: take it out.
    kind = 'takeout';
    target = { x: foeShot.x, y: foeShot.y };
    weight = weightForDistance(foeShot.x - HACK.x) * 1.42;
  } else if (info.team === me && !myGuard && myStonesLeft > 2 && scoreDiff >= 0) {
    // Lying shot with stones to spare: put a guard in front of it.
    kind = 'guard';
    target = { x: HOUSE.x - HOUSE.r - 58, y: HOUSE.y + (rng() < 0.5 ? -34 : 34) };
    weight = weightForDistance(target.x - HACK.x);
  } else if (foeShot && myGuard) {
    // A guard is up and the opponent is shot: draw around it to the button.
    kind = 'draw';
    target = { x: HOUSE.x - 18, y: HOUSE.y + (myGuard.y < HOUSE.y ? 44 : -44) };
    weight = weightForDistance(target.x - HACK.x) * 1.02;
  } else {
    // Open house or a quiet end: draw to the button, a touch to one side
    // so the next stone has room to follow it in.
    kind = 'draw';
    const side = state.thrown[me] % 2 === 0 ? 1 : -1;
    target = { x: HOUSE.x - 6, y: HOUSE.y + side * 26 };
    weight = weightForDistance(target.x - HACK.x);
  }

  // Curl toward the centre line from whichever side the target sits.
  const curl = target.y >= HOUSE.y ? -1 : 1;
  let angle = aimAt(target.x, target.y, weight, curl);

  // Human error: tighter when the end is on the line, looser early.
  const pressure = lastStone ? 0.55 : 1;
  angle += gauss(rng) * 0.014 * pressure;
  weight *= 1 + gauss(rng) * 0.045 * pressure;

  const calls = {
    draw: ['Draw to the button!', 'Soft weight, curl it in…', 'Draw around the guard!'],
    guard: ['Guard up front!', 'Cover the shot stone!'],
    takeout: ['Takeout! Peel it out!', 'Hit and stick — takeout weight!'],
  };
  const call = calls[kind][Math.floor(rng() * calls[kind].length)];

  return {
    kind,
    angle,
    weight: clamp(weight, 200, 535),
    curl,
    call: `${TEAMS[me].name} skip: “${call}”`,
    target,
  };
}
