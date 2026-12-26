import { white } from '../core/color.js';

// Grille architecturale avec léger relief diagonal.
export default {
  id: 'grid',
  label: 'Grille',

  draw(ctx, cell) {
    const w = cell.w;
    const h = cell.h;
    const step = 20;
    ctx.lineWidth = 0.5;

    for (let i = -w / 2; i < w / 2; i += step) {
      const depth = Math.abs(i) / w;
      ctx.strokeStyle = white(0.05 + depth * 0.1);
      ctx.beginPath();
      ctx.moveTo(i, -h / 2);
      ctx.lineTo(i, h / 2);
      ctx.stroke();
    }

    for (let i = -h / 2; i < h / 2; i += step) {
      const depth = Math.abs(i) / h;
      ctx.strokeStyle = white(0.05 + depth * 0.1);
      ctx.beginPath();
      ctx.moveTo(-w / 2, i);
      ctx.lineTo(w / 2, i);
      ctx.stroke();
    }

    ctx.strokeStyle = white(0.03);
    ctx.lineWidth = 0.5;
    for (let i = -w; i < w; i += step * 2) {
      ctx.beginPath();
      ctx.moveTo(i, -h / 2);
      ctx.lineTo(i + w / 2, h / 2);
      ctx.stroke();
    }
  }
};
