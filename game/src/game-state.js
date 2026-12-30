// Match state and rules: four ends, eight stones a side, alternating
// delivery with the hammer throwing last, hog-line and out-of-play
// removal, a simple free-guard zone, end scoring, and the hammer passing
// to the team that did not score. Also holds the deterministic scenes the
// screenshot tool renders, built from the same state the live game uses.

import {
  AI_TEAM, BACK_X, ENDS, HACK, HOG_X, HOUSE, PLAYER, SHEET, STONES_PER_END,
  TEAMS, clamp, dist, makeRng, otherTeam,
} from './config.js';
import { anyMoving, makeStone, speedOf, stepWorld } from './physics.js';
import { chooseShot, shotInfo } from './ai-skip.js';
import { layTrail, makeSweep, stopSweep, sweepEffect, updateSweep } from './sweeping.js';

let nextStoneId = 1;

export function createMatch(seed = 20261230) {
  const state = {
    seed,
    rng: makeRng(seed),
    phase: 'aim', // aim | sliding | ai-wait | end-score | match-end
    paused: false,
    end: 1,
    hammer: AI_TEAM, // the AI holds the hammer first, so the player opens
    turn: PLAYER,
    thrown: { red: 0, yellow: 0 },
    scores: { red: [], yellow: [] }, // per-end points, in end order
    totals: { red: 0, yellow: 0 },
    stones: [],
    activeId: null,
    aim: { angle: 0, weight: 318, curl: 1 },
    sweep: makeSweep(),
    message: 'End 1 — you throw first. Aim with the mouse, deliver with a click.',
    shotCall: '',
    shotKind: 'draw',
    time: 0,
    aiTimer: 0,
    endResult: null, // { team, points } once an end is scored
    winner: null,
    impacts: [], // recent collision flashes { x, y, strength, age }
    snapshot: null, // stone positions before a delivery (free-guard rule)
    onEvent: null, // optional callback: ('impact'|'score'|'deliver', data)
  };
  return state;
}

function emit(state, type, data) {
  if (typeof state.onEvent === 'function') state.onEvent(type, data);
}

// The stone waiting in the hack for the current thrower, shown while aiming.
export function hackStone(state) {
  return { x: HACK.x, y: HACK.y, team: state.turn };
}

// Deliver the current team's stone with the given angle / weight / curl.
export function deliver(state, angle, weight, curl, call = '') {
  if (state.phase !== 'aim' && state.phase !== 'ai-wait') return null;
  // Snapshot for the free-guard-zone rule before anything moves.
  state.snapshot = state.stones.map((s) => ({ id: s.id, team: s.team, x: s.x, y: s.y }));
  const stone = makeStone(nextStoneId++, state.turn, HACK.x, HACK.y);
  stone.vx = Math.cos(angle) * weight;
  stone.vy = Math.sin(angle) * weight;
  stone.curl = curl;
  stone.spinRate = curl * 1.6;
  stone.moving = true;
  stone.delivered = true;
  state.stones.push(stone);
  state.activeId = stone.id;
  state.thrown[state.turn]++;
  state.phase = 'sliding';
  state.shotCall = call;
  state.sweep.trail = [];
  stopSweep(state.sweep);
  emit(state, 'deliver', { team: stone.team, weight });
  return stone;
}

// The player delivers with whatever the aim controls currently say.
export function deliverPlayer(state) {
  const kind = state.aim.weight > 420 ? 'takeout' : state.aim.weight < 285 ? 'guard' : 'draw';
  state.shotKind = kind;
  const calls = {
    draw: 'Your draw is away — sweep to bend the line!',
    guard: 'Guard weight… sweep it over the hog line!',
    takeout: 'Takeout weight! Sweep for line!',
  };
  return deliver(state, state.aim.angle, state.aim.weight, state.aim.curl, calls[kind]);
}

// Advance the match by dt seconds. Handles sliding stones, the AI's turn
// timer, collision flashes, and settling a shot once everything stops.
export function update(state, dt) {
  if (state.paused) return;
  state.time += dt;
  for (const flash of state.impacts) flash.age += dt;
  state.impacts = state.impacts.filter((f) => f.age < 0.7);

  if (state.phase === 'ai-wait') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const shot = chooseShot(state, state.rng);
      state.shotKind = shot.kind;
      deliver(state, shot.angle, shot.weight, shot.curl, shot.call);
    }
    return;
  }

  if (state.phase !== 'sliding') return;

  const active = state.stones.find((s) => s.id === state.activeId);
  // The AI sweeps its own light draws, like a good front end would.
  if (state.turn === AI_TEAM && active && state.shotKind === 'draw') {
    const speed = speedOf(active);
    const wantSweep = active.x < HOUSE.x - 60 && speed > 40 && speed < 210;
    state.sweep.active = wantSweep;
    state.sweep.intensity = wantSweep ? 0.65 : 0;
    state.sweep.side = active.y < HOUSE.y ? 1 : -1;
  }

  const impacts = stepWorld(state.stones, dt, (s) => sweepEffect(state.sweep, s, state.activeId));
  for (const hit of impacts) {
    state.impacts.push({ ...hit, age: 0 });
    emit(state, 'impact', hit);
  }
  updateSweep(state.sweep, active, dt);

  if (!anyMoving(state.stones)) settleShot(state);
}

// A shot has come to rest: apply the rules, then hand over the turn, score
// the end, or finish the match.
export function settleShot(state) {
  const active = state.stones.find((s) => s.id === state.activeId);
  stopSweep(state.sweep);
  let note = '';

  // Out of play: past the back line or off the side of the sheet.
  for (const s of state.stones) {
    if (!s.removed && (s.x > BACK_X || s.y < SHEET.top + 6 || s.y > SHEET.bottom - 6 || s.x < SHEET.left)) {
      s.removed = true;
      if (s === active) note = 'Through the house and out — stone removed.';
    }
  }

  // Hog-line violation: the delivered stone must fully cross the hog line
  // (unless it is touching a stone already in play).
  if (active && !active.removed && active.x < HOG_X) {
    const touching = state.stones.some(
      (s) => s !== active && !s.removed && dist(s.x, s.y, active.x, active.y) < 48,
    );
    if (!touching) {
      active.removed = true;
      note = 'Hog-line violation — the stone never crossed. Removed.';
    }
  }

  // Free-guard zone (simplified): before the sixth stone of the end, an
  // opponent guard between hog line and house cannot be removed. If it was,
  // it is restored and the delivered stone is taken out instead.
  const totalThrown = state.thrown.red + state.thrown.yellow;
  if (totalThrown <= 5 && state.snapshot && active) {
    for (const before of state.snapshot) {
      if (before.team === state.turn) continue;
      const wasGuard = before.x > HOG_X && before.x < HOUSE.x - HOUSE.r && Math.abs(before.y - HOUSE.y) < 110;
      if (!wasGuard) continue;
      const now = state.stones.find((s) => s.id === before.id);
      const knockedOut = !now || now.removed || now.x > HOUSE.x - HOUSE.r + 30 || Math.abs(now.y - HOUSE.y) > 150;
      if (knockedOut && now) {
        now.x = before.x;
        now.y = before.y;
        now.vx = 0;
        now.vy = 0;
        now.removed = false;
        active.removed = true;
        note = 'Free-guard zone! The guard is restored, your stone is removed.';
        break;
      }
    }
  }

  state.stones = state.stones.filter((s) => !s.removed);
  state.activeId = null;

  const endDone = state.thrown.red >= STONES_PER_END && state.thrown.yellow >= STONES_PER_END;
  if (endDone) {
    scoreEnd(state);
    return;
  }

  state.turn = otherTeam(state.turn);
  const info = shotInfo(state.stones);
  const lying = info.team
    ? `${TEAMS[info.team].name} lying ${info.count}.`
    : 'House is open.';
  state.message = note || lying;
  beginTurn(state);
}

// Set up whoever throws next: the player aims, the AI thinks for a beat.
function beginTurn(state) {
  state.shotCall = '';
  if (state.turn === AI_TEAM) {
    state.phase = 'ai-wait';
    state.aiTimer = 1.15;
    state.message += ` ${TEAMS[AI_TEAM].name} skip is reading the house…`;
  } else {
    state.phase = 'aim';
    state.aim.angle = 0;
    const left = STONES_PER_END - state.thrown[PLAYER];
    state.message += ` Your stone (${left} left${state.hammer === PLAYER ? ', hammer in hand' : ''}).`;
  }
}

// Score a finished end and either start the next or end the match.
export function scoreEnd(state) {
  const info = shotInfo(state.stones);
  const points = info.team ? info.count : 0;
  state.scores.red.push(info.team === 'red' ? points : 0);
  state.scores.yellow.push(info.team === 'yellow' ? points : 0);
  if (info.team) state.totals[info.team] += points;
  state.endResult = { team: info.team, points, end: state.end };
  emit(state, 'score', state.endResult);

  if (state.end >= ENDS) {
    state.phase = 'match-end';
    state.winner =
      state.totals.red === state.totals.yellow ? null : state.totals.red > state.totals.yellow ? 'red' : 'yellow';
    state.message = state.winner
      ? `${TEAMS[state.winner].name} wins the match ${state.totals[state.winner]}–${state.totals[otherTeam(state.winner)]}!`
      : `Dead level, ${state.totals.red}–${state.totals.yellow}. Honours shared on the lake.`;
    return;
  }

  state.phase = 'end-score';
  state.message = info.team
    ? `End ${state.end}: ${TEAMS[info.team].name} scores ${points}.`
    : `End ${state.end} blanked — no score, hammer stays.`;
}

// Move from the end-score pause into the next end. The team that scored
// gives up the hammer; a blank end keeps it where it was.
export function nextEnd(state) {
  if (state.phase !== 'end-score') return;
  if (state.endResult && state.endResult.team) {
    state.hammer = otherTeam(state.endResult.team);
  }
  state.end++;
  state.stones = [];
  state.thrown = { red: 0, yellow: 0 };
  state.endResult = null;
  state.sweep.trail = [];
  state.turn = otherTeam(state.hammer); // non-hammer throws first
  state.message = `End ${state.end} of ${ENDS}. ${TEAMS[state.hammer].name} holds the hammer.`;
  beginTurn(state);
}

export function restartMatch(state, seed = state.seed + 1) {
  const fresh = createMatch(seed);
  fresh.onEvent = state.onEvent;
  Object.assign(state, fresh);
  return state;
}

// ---------------------------------------------------------------- scenes
// Deterministic setups for screenshots (and for curious players via the
// console). Each scene is a real match state mid-story: stones in the
// house, a brush trail on the ice, end / hammer / score on the board.

function place(state, team, x, y, curl = 1) {
  const s = makeStone(nextStoneId++, team, x, y);
  s.curl = curl;
  s.spin = (x * 7 + y * 13) % (Math.PI * 2);
  state.stones.push(s);
  return s;
}

function curvedTrail(x0, y0, x1, y1, bend, n = 26) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    pts.push({
      x: x0 + (x1 - x0) * t,
      y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bend,
    });
  }
  return pts;
}

function baseScene(end, hammer, scores, thrown) {
  const state = createMatch(777);
  state.end = end;
  state.hammer = hammer;
  state.scores = scores;
  state.totals = {
    red: scores.red.reduce((a, b) => a + b, 0),
    yellow: scores.yellow.reduce((a, b) => a + b, 0),
  };
  state.thrown = thrown;
  return state;
}

export const SCENES = {
  // Cover: a busy third end. Red is lying two around the button, yellow
  // guards the front, and a swept red draw is curling in behind the guard
  // with its brush trail bright on the ice.
  cover() {
    const state = baseScene(3, 'red', { red: [2, 0], yellow: [0, 1] }, { red: 5, yellow: 5 });
    place(state, 'yellow', 838, 356); // front guard
    place(state, 'yellow', 905, 470); // corner guard
    place(state, 'red', 986, 386); // shot stone, biting the button
    place(state, 'red', 1046, 438);
    place(state, 'yellow', 1078, 352);
    place(state, 'red', 952, 486);
    place(state, 'yellow', 1018, 512);
    place(state, 'red', 1120, 420);
    const sliding = place(state, 'red', 742, 300, 1);
    sliding.vx = 150;
    sliding.vy = 34;
    sliding.moving = true;
    sliding.delivered = true;
    state.activeId = sliding.id;
    state.turn = 'red';
    state.phase = 'sliding';
    state.shotKind = 'draw';
    state.shotCall = 'Sweep! Bend it behind the guard!';
    state.message = 'End 3 — MERAH lying 2, hammer in hand.';
    layTrail(state.sweep, curvedTrail(330, 372, 742, 300, -46), -1);
    state.sweep.active = true;
    state.sweep.intensity = 0.9;
    state.sweep.side = -1;
    return state;
  },

  // Aiming: second end, yellow lying one, the player lining up a takeout
  // with the dashed trajectory preview running at the shot stone.
  aim() {
    const state = baseScene(2, 'yellow', { red: [1], yellow: [0] }, { red: 3, yellow: 4 });
    place(state, 'yellow', 1002, 398);
    place(state, 'yellow', 848, 428);
    place(state, 'red', 1064, 452);
    place(state, 'red', 930, 318);
    place(state, 'yellow', 1108, 382);
    state.turn = 'red';
    state.phase = 'aim';
    state.aim = { angle: -0.034, weight: 452, curl: 1 };
    state.message = 'KUNING lying 1. Your stone — takeout weight, remove it!';
    layTrail(state.sweep, curvedTrail(420, 452, 828, 424, 30, 18), 1);
    return state;
  },

  // Sweeping: a takeout in flight, brushes down hard, trail flaring as the
  // stone holds its line toward the yellow shot stone.
  sweep() {
    const state = baseScene(4, 'yellow', { red: [2, 0, 1], yellow: [0, 2, 0] }, { red: 7, yellow: 6 });
    place(state, 'yellow', 1006, 404);
    place(state, 'yellow', 1052, 356);
    place(state, 'red', 1096, 448);
    place(state, 'red', 946, 470);
    place(state, 'yellow', 872, 330);
    const sliding = place(state, 'red', 660, 386, -1);
    sliding.vx = 330;
    sliding.vy = 6;
    sliding.moving = true;
    sliding.delivered = true;
    state.activeId = sliding.id;
    state.turn = 'red';
    state.phase = 'sliding';
    state.shotKind = 'takeout';
    state.shotCall = 'Takeout weight — sweep for line!';
    state.message = 'Final end — MERAH must remove the shot stone.';
    layTrail(state.sweep, curvedTrail(240, 420, 660, 386, 26, 30), 1);
    state.sweep.active = true;
    state.sweep.intensity = 1;
    state.sweep.side = 1;
    return state;
  },

  // Scoring: the end just finished, red counting three, banner up and the
  // scoreboard showing the hammer about to change hands.
  scoring() {
    const state = baseScene(3, 'red', { red: [2, 0, 3], yellow: [0, 1, 0] }, { red: 8, yellow: 8 });
    place(state, 'red', 998, 392);
    place(state, 'red', 1038, 430);
    place(state, 'red', 966, 448);
    place(state, 'yellow', 1086, 366);
    place(state, 'yellow', 856, 402);
    place(state, 'red', 902, 322);
    place(state, 'yellow', 1124, 452);
    place(state, 'red', 1058, 500);
    state.turn = 'red';
    state.phase = 'end-score';
    state.endResult = { team: 'red', points: 3, end: 3 };
    state.message = 'End 3: MERAH scores 3 with the hammer!';
    state.shotCall = 'Three counting — the lake crowd roars!';
    layTrail(state.sweep, curvedTrail(340, 548, 946, 502, -30, 24), -1);
    return state;
  },
};

export function setupScene(name) {
  const build = SCENES[name] || SCENES.cover;
  return build();
}

export { clamp };
