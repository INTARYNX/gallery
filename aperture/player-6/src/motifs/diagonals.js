import { white } from '../core/color.js';

// Hachures diagonales et contre-diagonales, plus denses vers les bords.
export default {
  id: 'diagonals',
  label: 'Diagonales',

  draw(ctx, cell) {
    const w = cell.w;
    const h = cell.h;
    const step = 15;

    for (let i = -w; i < w; i += step) {
      const depth = Math.abs(i) / w;
      ctx.strokeStyle = white(0.05 + depth * 0.08);
      ctx.lineWidth = 0.5 + depth;
      ctx.beginPath();
      ctx.moveTo(i, -h / 2);
      ctx.lineTo(i + w, h / 2);
      ctx.stroke();
    }

    ctx.strokeStyle = white(0.03);
    ctx.lineWidth = 0.5;
    for (let i = -w; i < w; i += step * 2) {
      ctx.beginPath();
      ctx.moveTo(i + w, -h / 2);
      ctx.lineTo(i, h / 2);
      ctx.stroke();
    }
  }
};
