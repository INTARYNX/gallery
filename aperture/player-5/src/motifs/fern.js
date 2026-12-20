import { white } from '../core/color.js';

const TAU = Math.PI * 2;

// Fougere de Barnsley, en forme.
//
// La forme est tiree une fois, a la construction : une fractale ne peut pas
// etre recalculee a chaque image, et surtout pas avec un hasard libre. Ce
// qui bouge, c est l onde qui parcourt les points, et la rotation de la
// cellule.
//
// Comme dans le sketch, la fougere est un nuage de points, pas un trait :
// c est ce qui la rend lisible. Les points sont regroupes en groupes, et
// l opacite de chaque groupe depend de l instant : une franche claire
// traverse donc la fougere, en boucle.

const ITERATIONS = 9000;   // points de la fougere
const WARMUP = 50;        // iterations sans trace, le temps de s installer
const GROUPS = 8;         // groupes, pour l onde qui traverse la forme
const POINT_SIZE = 1.3;   // cote d un point, en pixels

export default {
  id: 'fern',
  label: 'Fougere',

  init(cell, rng) {
    const flipX = rng.chance(0.5) ? 1 : -1;
    const rotation = rng.range(-Math.PI / 6, Math.PI / 6);
    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);

    const raw = [];
    let x = 0;
    let y = 0;

    for (let i = 0; i < ITERATIONS + WARMUP; i++) {
      const r = rng.next();
      let nx;
      let ny;

      if (r < 0.01) {
        // Tige
        nx = 0;
        ny = 0.16 * y;
      } else if (r < 0.86) {
        // Folioles principales
        nx = 0.85 * x + 0.04 * y;
        ny = -0.04 * x + 0.85 * y + 1.6;
      } else if (r < 0.93) {
        // Foliole gauche
        nx = 0.2 * x - 0.26 * y;
        ny = 0.23 * x + 0.22 * y + 1.6;
      } else {
        // Foliole droite
        nx = -0.15 * x + 0.28 * y;
        ny = 0.26 * x + 0.24 * y + 0.44;
      }

      x = nx;
      y = ny;

      if (i < WARMUP) continue;

      const rx = x * flipX;
      const ry = y;
      raw.push({
        x: rx * cosR - ry * sinR,
        y: rx * sinR + ry * cosR
      });
    }

    // Cadre de la fougere, puis mise a l echelle de la cellule.
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of raw) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const w = Math.max(0.001, maxX - minX);
    const h = Math.max(0.001, maxY - minY);
    const scale = Math.min(cell.h * 0.95 / h, cell.w * 0.85 / w);
    const offsetX = -(minX + maxX) * 0.5 * scale;
    const offsetY = cell.h * 0.46;

    // Un chemin par groupe : l onde donne a chaque groupe son opacite.
    const groups = [];
    for (let g = 0; g < GROUPS; g++) groups.push(new Path2D());

    for (let i = 0; i < raw.length; i++) {
      const path = groups[i % GROUPS];
      path.rect(raw[i].x * scale + offsetX, offsetY - raw[i].y * scale, POINT_SIZE, POINT_SIZE);
    }

    cell.fernGroups = groups;
    cell.fernCount = raw.length;
  },

  draw(ctx, cell) {
    const groups = cell.fernGroups;
    if (!groups) return;

    // La phase de la cellule donne la fraction de boucle.
    const u = cell.phase / (TAU * cell.phaseCycles);

    ctx.save();
    ctx.scale(cell.zoom, cell.zoom);

    // La fougere tourne sur elle-meme : un tour entier par boucle.
    ctx.rotate(cell.phase);

    ctx.fillStyle = white(1);

    for (let g = 0; g < groups.length; g++) {
      // L onde : une frange claire qui traverse la fougere.
      const wave = ((g / groups.length - u) % 1 + 1) % 1;
      ctx.globalAlpha = 0.18 + 0.6 * Math.exp(-5 * wave);
      ctx.fill(groups[g]);
    }

    ctx.globalAlpha = 1;
    ctx.restore();
  }
};
