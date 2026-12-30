// Heads-up display: title, end / hammer / scoreboard across the top, and
// the control deck along the bottom — weight meter, curl indicator, stones
// remaining, the skip's call and plain-language help. Everything is sized
// to stay readable when the whole frame is shrunk to thumbnail width.

import { ENDS, PALETTE, PHYSICS, PLAYER, STONES_PER_END, TEAMS, VIEW_W, clamp } from './config.js';
import { roundRect } from './render-sheet.js';
import { shotInfo } from './ai-skip.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2.4;
  ctx.stroke();
}

// A little hammer glyph drawn with shapes (no emoji font needed), marking
// which team throws last this end.
function drawHammer(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#c98d4b';
  ctx.fillRect(-3, -2, 6, 24);
  ctx.fillStyle = '#d7e3ea';
  roundRect(ctx, -13, -14, 26, 13, 3);
  ctx.fill();
  ctx.strokeStyle = '#5d707d';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

function teamChip(ctx, x, y, teamId, state) {
  const team = TEAMS[teamId];
  const isTurn = state.turn === teamId && state.phase !== 'match-end';
  ctx.fillStyle = team.main;
  roundRect(ctx, x, y, 30, 30, 8);
  ctx.fill();
  ctx.strokeStyle = isTurn ? '#ffffff' : team.dark;
  ctx.lineWidth = isTurn ? 3.4 : 2;
  ctx.stroke();
  ctx.fillStyle = team.ink;
  ctx.font = '900 19px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(teamId === 'red' ? 'M' : 'K', x + 15, y + 22);
}

export function drawTopHud(ctx, state) {
  panel(ctx, 14, 12, VIEW_W - 28, 118);

  // Title block.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 40px Arial, sans-serif';
  ctx.fillText('TOBA STONES', 34, 58);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '700 19px Arial, sans-serif';
  ctx.fillText('Highland curling on the lake ice', 36, 86);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '800 20px Arial, sans-serif';
  const endLabel = state.phase === 'match-end' ? 'MATCH OVER' : `END ${state.end} / ${ENDS}`;
  ctx.fillText(endLabel, 36, 114);

  // Scoreboard: one column per end plus the total, hammer marked.
  const boardX = 398;
  const colX = boardX + 218; // first end column's left edge
  const colW = 58;
  const rowY = { red: 44, yellow: 86 };
  ctx.font = '800 17px Arial, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.textAlign = 'center';
  for (let e = 0; e < ENDS; e++) {
    ctx.fillText(`END ${e + 1}`, colX + 26 + e * colW, 116);
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 17px Arial, sans-serif';
  ctx.fillText('TOTAL', colX + ENDS * colW + 32, 116);

  for (const teamId of ['red', 'yellow']) {
    const team = TEAMS[teamId];
    const y = rowY[teamId];
    teamChip(ctx, boardX, y - 24, teamId, state);
    ctx.textAlign = 'left';
    ctx.fillStyle = team.light;
    ctx.font = '900 21px Arial, sans-serif';
    const label = teamId === PLAYER ? `${team.name} (you)` : team.name;
    ctx.fillText(label, boardX + 40, y + 2);
    if (state.hammer === teamId && state.phase !== 'match-end') {
      drawHammer(ctx, boardX + 52 + ctx.measureText(label).width, y - 8, 0.95);
    }
    ctx.textAlign = 'center';
    for (let e = 0; e < ENDS; e++) {
      const v = state.scores[teamId][e];
      const isCurrent = e === state.end - 1 && state.phase !== 'match-end' && v === undefined;
      ctx.fillStyle = isCurrent ? 'rgba(233,180,76,0.22)' : 'rgba(255,255,255,0.07)';
      roundRect(ctx, colX + e * colW, y - 26, 52, 38, 8);
      ctx.fill();
      ctx.fillStyle = v === undefined ? PALETTE.textDim : PALETTE.cream;
      ctx.font = '900 26px Arial, sans-serif';
      ctx.fillText(v === undefined ? '·' : String(v), colX + 26 + e * colW, y + 3);
    }
    ctx.fillStyle = team.main;
    roundRect(ctx, colX + ENDS * colW, y - 26, 64, 38, 8);
    ctx.fill();
    ctx.fillStyle = team.ink;
    ctx.font = '900 30px Arial, sans-serif';
    ctx.fillText(String(state.totals[teamId]), colX + ENDS * colW + 32, y + 4);
  }

  // Who is lying shot, top right — the number that matters mid-end.
  const info = shotInfo(state.stones);
  const infoX = VIEW_W - 252;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '800 17px Arial, sans-serif';
  ctx.fillText('LYING SHOT', infoX, 36);
  if (info.team) {
    ctx.fillStyle = TEAMS[info.team].main;
    roundRect(ctx, infoX, 46, 216, 52, 10);
    ctx.fill();
    ctx.fillStyle = TEAMS[info.team].ink;
    ctx.font = '900 30px Arial, sans-serif';
    ctx.fillText(`${TEAMS[info.team].name} × ${info.count}`, infoX + 16, 82);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, infoX, 46, 216, 52, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '900 26px Arial, sans-serif';
    ctx.fillText('OPEN HOUSE', infoX + 16, 81);
  }
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillText(`Hammer: ${TEAMS[state.hammer].name} throws last`, infoX, 120);
}

// Stones remaining as little dots, so the end's shape is visible at once.
function drawStoneDots(ctx, x, y, teamId, state) {
  const team = TEAMS[teamId];
  const left = STONES_PER_END - state.thrown[teamId];
  for (let i = 0; i < STONES_PER_END; i++) {
    ctx.beginPath();
    ctx.arc(x + i * 24, y, 9, 0, Math.PI * 2);
    if (i < left) {
      ctx.fillStyle = team.main;
      ctx.fill();
      ctx.strokeStyle = team.dark;
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    }
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// Weight meter with labelled zones: guard, draw, takeout.
function drawWeightMeter(ctx, x, y, w, state) {
  const { weightMin, weightMax } = PHYSICS;
  const t = (v) => x + ((v - weightMin) / (weightMax - weightMin)) * w;
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  roundRect(ctx, x, y, w, 26, 8);
  ctx.fill();
  const zones = [
    [weightMin, 288, '#3f9db8', 'GUARD'],
    [288, 392, '#57b368', 'DRAW'],
    [392, weightMax, '#d7263d', 'TAKEOUT'],
  ];
  ctx.font = '800 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  for (const [lo, hi, color, label] of zones) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    roundRect(ctx, t(lo) + 2, y + 3, t(hi) - t(lo) - 4, 20, 6);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, (t(lo) + t(hi)) / 2, y + 18);
  }
  // Needle at the current weight, pointing up from below the meter so it
  // never strikes through the message line above.
  const nx = t(clamp(state.aim.weight, weightMin, weightMax));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(nx, y + 30);
  ctx.lineTo(nx - 9, y + 42);
  ctx.lineTo(nx + 9, y + 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(nx - 2, y + 2, 4, 30);
}

export function drawBottomHud(ctx, state) {
  panel(ctx, 14, 678, VIEW_W - 28, 110);

  // Skip's call / status message.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 27px Arial, sans-serif';
  const headline = state.shotCall || state.message;
  ctx.fillText(headline, 34, 714);
  if (state.shotCall && state.message) {
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '700 20px Arial, sans-serif';
    ctx.fillText(state.message, 34, 744);
  }

  // Weight meter + curl, only meaningful while aiming but always shown so
  // the controls are discoverable from any screenshot.
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '800 16px Arial, sans-serif';
  ctx.fillText('WEIGHT  (↑ ↓ or wheel)', 34, 770);
  drawWeightMeter(ctx, 250, 742, 430, state);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '900 21px Arial, sans-serif';
  ctx.fillText(state.aim.curl > 0 ? 'CURL ↓  (C)' : 'CURL ↑  (C)', 706, 772);

  // Stones remaining for both teams, right-hand block.
  ctx.fillStyle = TEAMS.red.light;
  ctx.font = '800 16px Arial, sans-serif';
  ctx.fillText('MERAH left', 856, 712);
  drawStoneDots(ctx, 972, 706, 'red', state);
  ctx.fillStyle = TEAMS.yellow.light;
  ctx.fillText('KUNING left', 856, 740);
  drawStoneDots(ctx, 972, 734, 'yellow', state);

  // Help lines under the stone dots, clear of everything else.
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '800 17px Arial, sans-serif';
  const help =
    state.phase === 'aim'
      ? 'Mouse aim · click / Space deliver'
      : state.phase === 'sliding'
        ? 'Scrub mouse / hold Space to SWEEP'
        : state.phase === 'end-score'
          ? 'Click / Space for next end'
          : state.phase === 'match-end'
            ? 'Press R to play again'
            : 'AI skip is thinking…';
  ctx.fillText(help, 856, 768);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '600 14.5px Arial, sans-serif';
  ctx.fillText('← → aim · C curl · P pause · R restart · M mute', 856, 788 - 6);
}

// Big centre banners for end scoring, match end and pause.
export function drawBanner(ctx, state) {
  let title = null;
  let sub = null;
  if (state.paused) {
    title = 'PAUSED';
    sub = 'Press P to resume';
  } else if (state.phase === 'end-score' && state.endResult) {
    const r = state.endResult;
    title = r.team ? `${TEAMS[r.team].name} +${r.points}` : 'BLANK END';
    sub = r.team
      ? `End ${r.end} scored — hammer passes to ${TEAMS[r.team === 'red' ? 'yellow' : 'red'].name}. Click for end ${r.end + 1}.`
      : `No score in end ${r.end} — hammer stays. Click to continue.`;
  } else if (state.phase === 'match-end') {
    title = state.winner ? `${TEAMS[state.winner].name} WINS!` : 'A DRAW ON THE LAKE';
    sub = `Final: MERAH ${state.totals.red} — ${state.totals.yellow} KUNING · Press R for a rematch`;
  }
  if (!title) return;
  ctx.save();
  ctx.fillStyle = 'rgba(6,18,26,0.52)';
  ctx.fillRect(0, 258, VIEW_W, 186);
  ctx.textAlign = 'center';
  ctx.font = '900 84px Arial, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(8,24,33,0.9)';
  ctx.strokeText(title, VIEW_W / 2, 352);
  const color =
    state.phase === 'end-score' && state.endResult?.team
      ? TEAMS[state.endResult.team].light
      : state.phase === 'match-end' && state.winner
        ? TEAMS[state.winner].light
        : PALETTE.cream;
  ctx.fillStyle = color;
  ctx.fillText(title, VIEW_W / 2, 352);
  ctx.font = '700 26px Arial, sans-serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText(sub, VIEW_W / 2, 402);
  ctx.restore();
}
