import { white } from '../core/color.js';

// Spirale dont le rayon ondule, doublée d'une spirale inverse violette.
export default {
  id: 'waveSpiral',
  label: 'Spirale ondulée',

  init(cell, rng) {
    cell.spiralFreq = rng.range(0.05, 0.15);
    cell.spiralAmp = rng.range(5, 20);
  },

  draw(ctx, cell) {
    ctx.save();
    ctx.scale(cell.zoom, cell.zoom);

    ctx.strokeStyle = white(0.7);
    ctx.lineWidth = 1.5;

    const turns = 8;
    const maxR = Math.min(cell.w, cell.h) * 0.45;

    ctx.beginPath();
    for (let a = 0; a < turns * Math.PI * 2; a += 0.05) {
      const baseR = (a / (turns * Math.PI * 2)) * maxR;
      const wave1 = Math.sin(a * cell.spiralFreq + cell.phase) * cell.spiralAmp;
      const wave2 = Math.cos(a * cell.spiralFreq * 2.3 + cell.phase * 2) * cell.spiralAmp * 0.5;
      const r = baseR + wave1 + wave2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,100,255,0.5)';
    ctx.beginPath();
    for (let a = 0; a < turns * Math.PI * 2; a += 0.05) {
      const baseR = (a / (turns * Math.PI * 2)) * maxR;
      const wave = Math.sin(a * cell.spiralFreq * 1.7 + cell.phase * 2) * cell.spiralAmp * 1.2;
      const r = baseR + wave;
      const x = Math.cos(-a) * r;
      const y = Math.sin(-a) * r;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.restore();
  }
};
