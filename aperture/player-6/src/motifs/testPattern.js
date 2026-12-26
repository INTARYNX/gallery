import { grey } from '../core/color.js';

const COLORS = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff', '#ffffff'];

// Mire de télévision : barres de couleur, niveaux de gris et glitches.
export default {
  id: 'testPattern',
  label: 'Mire TV',

  draw(ctx, cell, env) {
    const w = cell.w;
    const h = cell.h;
    const barWidth = w / COLORS.length;

    for (let i = 0; i < COLORS.length; i++) {
      ctx.fillStyle = COLORS[i];
      ctx.fillRect(-w / 2 + i * barWidth, -h / 2, barWidth, h * 0.7);
    }

    const greyBars = 8;
    const greyBarWidth = w / greyBars;
    for (let i = 0; i < greyBars; i++) {
      ctx.fillStyle = grey(Math.floor((i / greyBars) * 255));
      ctx.fillRect(-w / 2 + i * greyBarWidth, h * 0.2, greyBarWidth, h * 0.3);
    }

    if (cell.glitchTime % 30 < 5) {
      const glitchX = env.fx.next() * w - w / 2;
      const glitchW = 20 + env.fx.next() * 100;
      ctx.fillStyle = COLORS[Math.floor(env.fx.next() * COLORS.length)];
      ctx.globalAlpha = 0.7;
      ctx.fillRect(glitchX, -h / 2, glitchW, h);
      ctx.globalAlpha = 1;
    }

    if (env.fx.next() > 0.8) {
      const shiftY = env.fx.next() * h - h / 2;
      const shiftAmount = (env.fx.next() - 0.5) * 20;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-w / 2 + shiftAmount, shiftY, w, 3);
    }
  }
};
