import { white } from '../core/color.js';

// Grands anneaux dont l'opacité croît du centre vers l'extérieur.
export default {
  id: 'zoomRings',
  label: 'Anneaux',

  draw(ctx, cell) {
    ctx.save();
    ctx.scale(cell.zoom, cell.zoom);

    const rings = 12;
    const maxR = Math.min(cell.w, cell.h) * 0.6;

    for (let i = 0; i < rings; i++) {
      const r = (maxR / rings) * (i + 1);
      ctx.strokeStyle = white(0.2 + (i / rings) * 0.3);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
};
