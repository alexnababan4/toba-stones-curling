// One entry point for drawing a whole frame: backdrop, sheet, brush trail,
// stones, brooms, trajectory preview and HUD. draw(ctx, state, w, h) has
// no DOM dependency, so the browser loop and the headless screenshot tool
// render through exactly the same code path.

import { VIEW_H, VIEW_W } from './config.js';
import { drawBackdrop, drawLanterns, drawSheet } from './render-sheet.js';
import { drawBrooms, drawBrushTrail, drawImpacts, drawStone, drawStones, drawTrajectory } from './render-stones.js';
import { drawBanner, drawBottomHud, drawTopHud } from './hud.js';
import { shotInfo } from './ai-skip.js';
import { hackStone } from './game-state.js';

export function draw(ctx, state, w = VIEW_W, h = VIEW_H) {
  ctx.save();
  // Letterbox the fixed 1280x800 logical space into the given size.
  const scale = Math.min(w / VIEW_W, h / VIEW_H);
  ctx.fillStyle = '#08161e';
  ctx.fillRect(0, 0, w, h);
  ctx.translate((w - VIEW_W * scale) / 2, (h - VIEW_H * scale) / 2);
  ctx.scale(scale, scale);

  drawBackdrop(ctx);
  drawSheet(ctx);
  drawBrushTrail(ctx, state.sweep);

  // The stone waiting in the hack while a team is aiming / thinking.
  if (state.phase === 'aim' || state.phase === 'ai-wait') {
    const waiting = hackStone(state);
    drawStone(ctx, { id: 500, team: waiting.team, x: waiting.x, y: waiting.y, spin: state.aim.curl * 0.5 }, { highlight: '#e9b44c' });
  }

  drawTrajectory(ctx, state);
  const info = shotInfo(state.stones);
  drawStones(ctx, state, info.closest ? info.closest.id : null);
  drawImpacts(ctx, state);
  drawBrooms(ctx, state);
  drawLanterns(ctx, state.time);

  drawTopHud(ctx, state);
  drawBottomHud(ctx, state);
  drawBanner(ctx, state);

  ctx.restore();
}
