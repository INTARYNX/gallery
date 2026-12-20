import { withAlpha } from '../core/color.js';

// Fonds architecturaux, très transparents, dessinés derrière le motif d'une
// cellule. Le type est tiré dans cell.bgType (voir core/cell.js).

const BACKGROUND_DRAWERS = [
  // Grille en perspective vers le centre
  function perspectiveGrid(ctx, cell) {
    const step = 30;
    for (let i = -cell.w; i < cell.w; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, -cell.h / 2);
      ctx.lineTo(0, 0);
      ctx.stroke();
    }
    for (let i = -cell.h; i < cell.h; i += step) {
      ctx.beginPath();
      ctx.moveTo(-cell.w / 2, i);
      ctx.lineTo(0, 0);
      ctx.stroke();
    }
  },

  // Lignes radiales
  function radialLines(ctx, cell) {
    const numLines = 24;
    const maxDist = Math.max(cell.w, cell.h);
    for (let i = 0; i < numLines; i++) {
      const angle = (i / numLines) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * maxDist, Math.sin(angle) * maxDist);
      ctx.stroke();
    }
  },

  // Cercles concentriques
  function concentricCircles(ctx, cell) {
    const numCircles = 12;
    const maxR = Math.max(cell.w, cell.h) * 0.7;
    for (let i = 1; i <= numCircles; i++) {
      const r = (maxR / numCircles) * i;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
];

export const BACKGROUND_TYPES = BACKGROUND_DRAWERS.length;

export function drawBackground(ctx, cell, palette) {
  const draw = BACKGROUND_DRAWERS[cell.bgType % BACKGROUND_DRAWERS.length];
  ctx.strokeStyle = withAlpha(palette[cell.colorScheme], 0.08);
  ctx.lineWidth = 0.5;
  draw(ctx, cell);
}
