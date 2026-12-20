import { grey } from './color.js';

// Effets de sortie, appliqués par-dessus toute la composition.

// Lignes de balayage d'écran cathodique.
export function drawScanlines(ctx, width, height) {
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  for (let y = 0; y < height; y += 3) {
    ctx.fillRect(0, y, width, 1);
  }
}

// Léger bruit analogique. fx est le générateur d'animation : le bruit reste
// donc reproductible pour une graine donnée.
export function drawNoise(ctx, width, height, fx, step = 4) {
  ctx.save();
  ctx.globalAlpha = 0.015;

  for (let x = 0; x < width; x += step) {
    for (let y = 0; y < height; y += step) {
      if (fx.next() > 0.5) {
        ctx.fillStyle = grey(fx.next() * 255);
        ctx.fillRect(x, y, step, step);
      }
    }
  }

  ctx.restore();
}
