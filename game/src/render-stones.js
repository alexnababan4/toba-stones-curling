// Drawing the moving parts: granite stones with team-coloured handles, the
// bright brush trail sweeping leaves on the ice, the brooms themselves, the
// dashed trajectory preview while aiming, and collision flashes.

import { HACK, PALETTE, STONE_R, TEAMS } from './config.js';
import { simulatePath } from './physics.js';

// The brush trail: a wide frosted band with bristle streaks, brightest
// where the sweepers worked hardest and fading as it frosts over. This is
// the visible signature of sweeping, so it is deliberately bold.
export function drawBrushTrail(ctx, sweep) {
  const trail = sweep.trail;
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Frosted band under the brushes.
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const fade = Math.max(0, 1 - b.age / 26);
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * b.strength * fade})`;
    ctx.lineWidth = 52;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Bristle streaks: several offset lines that read as brush marks.
  for (const off of [-16, -8, 0, 8, 16]) {
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const fade = Math.max(0, 1 - b.age / 26);
      ctx.strokeStyle = `rgba(120,185,225,${0.8 * b.strength * fade})`;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + off);
      ctx.lineTo(b.x, b.y + off);
      ctx.stroke();
    }
  }
  // Sparkle flecks of shaved ice along the freshest part of the trail.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = Math.max(0, trail.length - 14); i < trail.length; i++) {
    const m = trail[i];
    for (let k = 0; k < 3; k++) {
      const a = (i * 37 + k * 61) % 360;
      const r = 10 + ((i * 13 + k * 7) % 18);
      ctx.fillRect(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r * 0.6, 2.6, 2.6);
    }
  }
  ctx.restore();
}

// One curling stone from above: speckled granite body, polished running
// band, team-coloured top and handle that rotates with the stone's spin.
export function drawStone(ctx, stone, opts = {}) {
  const team = TEAMS[stone.team];
  const r = STONE_R;
  ctx.save();
  ctx.translate(stone.x, stone.y);

  // Contact shadow.
  ctx.fillStyle = 'rgba(15,40,60,0.35)';
  ctx.beginPath();
  ctx.ellipse(4, 7, r * 1.02, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();

  // Granite body with a light gradient and speckle.
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
  body.addColorStop(0, '#9fb2bd');
  body.addColorStop(0.6, '#5d707d');
  body.addColorStop(1, '#33424e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 14; i++) {
    const a = ((stone.id * 53 + i * 97) % 360) * (Math.PI / 180);
    const rr = r * (0.45 + ((i * 29) % 45) / 100);
    ctx.fillRect(Math.cos(a) * rr, Math.sin(a) * rr, 2.2, 2.2);
  }

  // Polished band and team-coloured top plate.
  ctx.strokeStyle = 'rgba(230,242,248,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r - 2.5, 0, Math.PI * 2);
  ctx.stroke();
  const top = ctx.createRadialGradient(-5, -6, 2, 0, 0, r * 0.72);
  top.addColorStop(0, team.light);
  top.addColorStop(1, team.main);
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Handle, rotated by the stone's spin so curl direction is visible.
  ctx.rotate(stone.spin || 0);
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.52, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.main;
  ctx.beginPath();
  ctx.ellipse(0, -1.5, r * 0.52, r * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.18, -3, r * 0.2, 2.6, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Ring highlighting the stone currently in play / lying shot.
  if (opts.highlight) {
    ctx.save();
    ctx.strokeStyle = opts.highlight;
    ctx.lineWidth = 4;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawStones(ctx, state, shotStoneId = null) {
  const sorted = [...state.stones].filter((s) => !s.removed).sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    drawStone(ctx, stone, {
      highlight: stone.id === state.activeId ? PALETTE.gold : stone.id === shotStoneId ? '#ffffff' : null,
    });
  }
}

// Two brooms working in front of the sliding stone, scrubbing side to side.
// Their offset shows which side is being brushed — and therefore which way
// the line is being bent.
export function drawBrooms(ctx, state) {
  const sweep = state.sweep;
  if (!sweep.active) return;
  const stone = state.stones.find((s) => s.id === state.activeId);
  if (!stone) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  const ux = speed > 1 ? stone.vx / speed : 1;
  const uy = speed > 1 ? stone.vy / speed : 0;
  const px = -uy;
  const py = ux;

  for (const lane of [-1, 1]) {
    const scrub = Math.sin(sweep.phase + lane * 1.9) * 13;
    const ahead = STONE_R + 30;
    const sideOff = lane * 26 + sweep.side * 12 + scrub;
    const bx = stone.x + ux * ahead + px * sideOff;
    const by = stone.y + uy * ahead + py * sideOff;

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux));
    // Motion arcs behind the brush head.
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3.4;
    for (const rr of [26, 36]) {
      ctx.beginPath();
      ctx.arc(-6, 0, rr, Math.PI * 0.72, Math.PI * 1.28);
      ctx.stroke();
    }
    // Brush head.
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-7, -24, 14, 48);
    ctx.fillStyle = '#e8c877';
    for (let i = -22; i <= 22; i += 5.5) ctx.fillRect(-9, i, 18, 3);
    ctx.strokeStyle = '#5a3a16';
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -24, 14, 48);
    // Handle angling back toward the sweeper.
    ctx.strokeStyle = '#6e4520';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, lane * 8);
    ctx.lineTo(52, lane * 44);
    ctx.stroke();
    ctx.restore();
  }

  // "SWEEP!" shout above the stone.
  ctx.save();
  ctx.font = '900 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(8,24,33,0.85)';
  const label = sweep.intensity > 0.75 ? 'SWEEP! SWEEP!' : 'SWEEP!';
  const labelY = stone.y < 350 ? stone.y + 86 : stone.y - 58;
  ctx.strokeText(label, stone.x, labelY);
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(label, stone.x, labelY);
  ctx.restore();
}

// Dashed preview of where the aimed stone will travel and stop, curl
// included. A red X marks where it would first clip another stone.
export function drawTrajectory(ctx, state) {
  if (state.phase !== 'aim') return;
  const { angle, weight, curl } = state.aim;
  const preview = simulatePath(HACK, angle, weight, curl, state.stones);
  ctx.save();
  for (let i = 1; i < preview.points.length; i++) {
    const p = preview.points[i];
    const t = i / preview.points.length;
    ctx.fillStyle = `rgba(215,38,61,${0.95 - t * 0.45})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7 - t * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  // Resting ghost.
  ctx.globalAlpha = 0.55;
  drawStone(ctx, { id: 999, team: state.turn, x: preview.rest.x, y: preview.rest.y, spin: curl * 0.8 });
  ctx.globalAlpha = 1;
  if (preview.hit) {
    const { x, y } = preview.rest;
    ctx.strokeStyle = '#d7263d';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 14);
    ctx.lineTo(x + 14, y + 14);
    ctx.moveTo(x + 14, y - 14);
    ctx.lineTo(x - 14, y + 14);
    ctx.stroke();
  }
  // Curl direction arrow near the hack.
  ctx.strokeStyle = PALETTE.houseBlue;
  ctx.fillStyle = PALETTE.houseBlue;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const ax = HACK.x + 86;
  const ay = HACK.y + curl * 52;
  ctx.beginPath();
  ctx.arc(HACK.x + 40, HACK.y, 52, curl > 0 ? -0.5 : Math.PI + 0.5, curl > 0 ? 0.75 : Math.PI - 0.75, curl < 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax - 16, ay - curl * 4);
  ctx.lineTo(ax - 4, ay - curl * 18);
  ctx.closePath();
  ctx.fill();
  ctx.font = '800 19px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(curl > 0 ? 'curls down (C)' : 'curls up (C)', HACK.x + 96, ay + 6);
  ctx.restore();
}

// Expanding rings where stones have just collided.
export function drawImpacts(ctx, state) {
  ctx.save();
  for (const flash of state.impacts) {
    const t = flash.age / 0.7;
    ctx.strokeStyle = `rgba(255,217,77,${0.9 * (1 - t)})`;
    ctx.lineWidth = 5 - t * 3;
    ctx.beginPath();
    ctx.arc(flash.x, flash.y, 14 + t * (46 + flash.strength * 40), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
