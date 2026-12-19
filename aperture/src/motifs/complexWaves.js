import { white } from '../core/color.js';

// Trois couches d'ondes superposées, avec parfois un éclat magenta.
export default {
  id: 'complexWaves',
  label: 'Ondes complexes',

  init(cell, rng) {
    cell.waveFreq1 = rng.range(0.05, 0.2);
    cell.waveFreq2 = rng.range(0.03, 0.13);
    cell.waveAmp1 = rng.range(10, 40);
    cell.waveAmp2 = rng.range(10, 40);
  },

  draw(ctx, cell, env) {
    const w = cell.w;

    ctx.strokeStyle = white(0.6);
    ctx.lineWidth = 2;

    for (let layer = 0; layer < 3; layer++) {
      const offset = layer * Math.PI / 3;
      ctx.beginPath();
      for (let x = -w / 2; x < w / 2; x += 3) {
        const y1 = Math.sin(x * cell.waveFreq1 + cell.phase + offset) * cell.waveAmp1;
        const y2 = Math.cos(x * cell.waveFreq2 + cell.phase * 2 + offset) * cell.waveAmp2;
        const y = y1 + y2;
        if (x === -w / 2) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    if (env.fx.next() > 0.9) {
      ctx.strokeStyle = 'rgba(255,0,255,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const startX = env.fx.next() * w - w / 2;
      for (let x = startX; x < startX + 100 && x < w / 2; x += 2) {
        const y = Math.sin(x * 0.5 + cell.phase) * 50;
        if (x === startX) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
};
