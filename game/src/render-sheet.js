// Drawing the rink itself: a highland lake sheet at dusk, framed by lapo
// wood, woven ulos-cloth borders and hanging lanterns. The ice carries the
// full curling markings — centre line, hog line, tee line, back line and
// the four-ring house — big and high-contrast so the game reads at a glance
// even in a small screenshot. Environment-agnostic: only a Canvas2D ctx.

import { BACK_X, HACK, HOG_X, HOUSE, PALETTE, SHEET, VIEW_H, VIEW_W, makeRng } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export { roundRect };

// Night sky over the lake, distant highland ridges, and the wooden deck
// the sheet sits on.
export function drawBackdrop(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#0d2b3a');
  sky.addColorStop(0.45, PALETTE.night);
  sky.addColorStop(1, PALETTE.nightDeep);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars, deterministic so every render matches.
  const rng = makeRng(42);
  ctx.fillStyle = 'rgba(253,246,227,0.75)';
  for (let i = 0; i < 90; i++) {
    const x = rng() * VIEW_W;
    const y = rng() * 150;
    ctx.globalAlpha = 0.25 + rng() * 0.7;
    ctx.fillRect(x, y, rng() < 0.12 ? 2.4 : 1.4, 1.4);
  }
  ctx.globalAlpha = 1;

  // Highland ridges behind the rink.
  ctx.fillStyle = '#12303f';
  ctx.beginPath();
  ctx.moveTo(0, 168);
  const peaks = [70, 118, 84, 132, 96, 150, 104, 138, 88, 124, 76, 112];
  peaks.forEach((h, i) => ctx.lineTo((i / (peaks.length - 1)) * VIEW_W, 168 - h * 0.55));
  ctx.lineTo(VIEW_W, 168);
  ctx.closePath();
  ctx.fill();

  // Wooden lapo deck planks under and around the sheet.
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(0, 140, VIEW_W, VIEW_H - 140);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(0, 146, VIEW_W, VIEW_H - 146);
  ctx.strokeStyle = 'rgba(40,22,10,0.55)';
  ctx.lineWidth = 2;
  for (let y = 146; y < VIEW_H; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
  }
  const grain = makeRng(7);
  ctx.strokeStyle = 'rgba(255,214,160,0.10)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) {
    const y = 150 + grain() * (VIEW_H - 160);
    const x = grain() * VIEW_W;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 60 + grain() * 130, y + (grain() - 0.5) * 4);
    ctx.stroke();
  }
}

// A woven ulos border strip: repeating diamonds in cloth red, black, cream
// and gold, drawn procedurally along the top and bottom edges of the ice.
function drawUlosStrip(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = PALETTE.ulosBlack;
  ctx.fillRect(x, y, w, h);
  const step = 46;
  for (let cx = x + step / 2; cx < x + w + step; cx += step) {
    const cy = y + h / 2;
    const layers = [
      [PALETTE.ulosRed, 19],
      [PALETTE.gold, 13.5],
      [PALETTE.cream, 8.5],
      [PALETTE.ulosBlack, 4],
    ];
    for (const [color, r] of layers) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 1.25, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 1.25, cy);
      ctx.closePath();
      ctx.fill();
    }
    // Small cream ticks between diamonds, like woven fringe marks.
    ctx.fillStyle = PALETTE.cream;
    ctx.fillRect(cx + step / 2 - 1.5, cy - 7, 3, 14);
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x, y, w, 3);
  ctx.fillRect(x, y + h - 3, w, 3);
  ctx.restore();
}

// Hanging paper lanterns along both sides of the rink, warm against the
// dusk. Drawn behind the HUD but above the deck.
export function drawLanterns(ctx, time = 0) {
  const spots = [
    [26, 210], [26, 330], [26, 450], [26, 570],
    [1254, 210], [1254, 330], [1254, 450], [1254, 570],
  ];
  for (let i = 0; i < spots.length; i++) {
    const [x, y] = spots[i];
    const sway = Math.sin(time * 0.9 + i * 1.7) * 2.2;
    const glow = ctx.createRadialGradient(x + sway, y, 2, x + sway, y, 52);
    glow.addColorStop(0, 'rgba(255,184,77,0.55)');
    glow.addColorStop(1, 'rgba(255,184,77,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x + sway, y, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,12,6,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 44);
    ctx.lineTo(x + sway, y - 17);
    ctx.stroke();
    ctx.fillStyle = '#f59e2e';
    ctx.beginPath();
    ctx.ellipse(x + sway, y, 14, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,70,10,0.65)';
    ctx.lineWidth = 1.6;
    for (const off of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.ellipse(x + sway + off * 0.55, y, Math.max(2, 14 - Math.abs(off) * 1.1), 17, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.ulosRed;
    ctx.fillRect(x + sway - 7, y - 20, 14, 5);
    ctx.fillRect(x + sway - 7, y + 15, 14, 5);
  }
}

// The ice: pale pebbled surface, markings, house rings and labels.
export function drawSheet(ctx) {
  // Soft shadow where the sheet sits on the deck.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  roundRect(ctx, SHEET.left - 8, SHEET.top - 2, SHEET.right - SHEET.left + 16, SHEET.bottom - SHEET.top + 18, 18);
  ctx.fill();

  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#eef7fb');
  ice.addColorStop(0.55, PALETTE.ice);
  ice.addColorStop(1, '#cfe6f2');
  ctx.fillStyle = ice;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 14);
  ctx.fill();

  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 14);
  ctx.clip();

  // Pebbled ice texture: thousands of tiny frozen droplets, seeded.
  const pebble = makeRng(1234);
  for (let i = 0; i < 1500; i++) {
    const x = SHEET.left + pebble() * (SHEET.right - SHEET.left);
    const y = SHEET.top + pebble() * (SHEET.bottom - SHEET.top);
    ctx.fillStyle = pebble() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(127,178,201,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, 1 + pebble() * 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint skate/slide sheen bands down the sheet.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (const off of [-150, -70, 10, 90]) {
    ctx.fillRect(SHEET.left, SHEET.cy + off, SHEET.right - SHEET.left, 22);
  }

  // House rings: blue, white, red, white button with a gold centre.
  const rings = [
    [HOUSE.r, PALETTE.houseBlue],
    [HOUSE.r * 0.68, '#f7fbfd'],
    [HOUSE.r * 0.42, PALETTE.houseRed],
    [HOUSE.r * 0.17, '#f7fbfd'],
  ];
  for (const [r, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,50,80,0.35)';
  ctx.lineWidth = 2;
  for (const [r] of rings) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5f14';
  ctx.stroke();

  // Centre line and tee line.
  ctx.strokeStyle = 'rgba(29,95,168,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.left + 8, SHEET.cy);
  ctx.lineTo(SHEET.right - 8, SHEET.cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(HOUSE.x, SHEET.top + 8);
  ctx.lineTo(HOUSE.x, SHEET.bottom - 8);
  ctx.stroke();

  // Hog line (must be crossed) and back line (out beyond it).
  ctx.fillStyle = PALETTE.houseRed;
  ctx.fillRect(HOG_X - 5, SHEET.top + 6, 10, SHEET.bottom - SHEET.top - 12);
  ctx.fillStyle = 'rgba(29,95,168,0.8)';
  ctx.fillRect(BACK_X - 3, SHEET.top + 6, 6, SHEET.bottom - SHEET.top - 12);

  // Hack: the foothold stones are delivered from.
  ctx.fillStyle = '#33424e';
  roundRect(ctx, HACK.x - 34, HACK.y - 30, 16, 60, 6);
  ctx.fill();
  ctx.fillStyle = '#5b7183';
  roundRect(ctx, HACK.x - 34, HACK.y - 30, 16, 12, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(51,66,78,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(HACK.x, HACK.y, 40, 0, Math.PI * 2);
  ctx.stroke();

  // Sheet labels, large enough to read in a thumbnail.
  ctx.fillStyle = 'rgba(18,52,80,0.85)';
  ctx.font = '800 21px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', HOG_X, SHEET.top + 34);
  ctx.fillText('HOUSE', HOUSE.x, SHEET.bottom - 18);
  ctx.save();
  ctx.translate(SHEET.left + 30, SHEET.cy);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('HACK', 0, 0);
  ctx.restore();
  ctx.fillStyle = 'rgba(18,52,80,0.5)';
  ctx.font = '700 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FREE-GUARD ZONE', HOG_X + 14, SHEET.bottom - 18);
  ctx.textAlign = 'center';

  ctx.restore();

  // Ulos borders top and bottom, and a gold pinstripe around the ice.
  drawUlosStrip(ctx, SHEET.left - 6, SHEET.top - 30, SHEET.right - SHEET.left + 12, 26);
  drawUlosStrip(ctx, SHEET.left - 6, SHEET.bottom + 4, SHEET.right - SHEET.left + 12, 26);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 14);
  ctx.stroke();
}
