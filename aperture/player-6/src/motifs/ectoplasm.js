import { white } from '../core/color.js';

// Ectoplasme : une masse organique dont le contour ondule, posée sur un
// réseau de points reliés entre eux. Tout est filaire et blanc.
//
// Adapté du sketch « Genuary 2025 #25 ». L'original était vert, avec des
// aplats dégradés et un fond de spirales ; ici la couleur reste celle de la
// cellule, les aplats deviennent des contours emboîtés, et le fond spirals
// est laissé à la couche de fond de la cellule.
//
// Tout bouge en tours entiers par boucle : la masse se referme sans couture.

const SEGMENTS = 16;   // sommets du contour organique
const NESTED = 4;      // contours emboîtés
const LAYERS = 5;      // couches du réseau intérieur
const POINTS_PER_LAYER = [8, 12, 16, 20, 24];

export default {
  id: 'ectoplasm',
  label: 'Ectoplasme',

  init(cell, rng) {
    const r = Math.min(cell.w, cell.h) * 0.4 * rng.range(0.85, 1.15);
    cell.ectoRadius = r;

    // Un rayon par sommet : la masse n'est pas ronde.
    cell.ectoJitter = [];
    for (let i = 0; i < SEGMENTS; i++) {
      cell.ectoJitter.push(rng.range(0.72, 1.25));
    }

    // Le réseau intérieur : des couches de points, reliés entre eux.
    cell.ectoInner = [];
    for (let layer = 0; layer < LAYERS; layer++) {
      const count = POINTS_PER_LAYER[layer];
      const layerR = r * (0.14 + layer * 0.16);
      const points = [];
      for (let i = 0; i < count; i++) {
        points.push({
          angle: (Math.PI * 2 / count) * i + rng.range(-0.12, 0.12),
          radius: layerR * rng.range(0.8, 1.2),
          wobble: rng.range(0, Math.PI * 2),
          layer
        });
      }
      cell.ectoInner.push(points);
    }
  },

  draw(ctx, cell) {
    const r = cell.ectoRadius;

    ctx.save();
    ctx.scale(cell.zoom, cell.zoom);

    // La masse tourne d'un tour entier par boucle (cell.phase).
    ctx.rotate(cell.phase);

    // Contours emboîtés : le volume de la masse, en filaire.
    for (let layer = 0; layer < NESTED; layer++) {
      const shrink = 1 - layer * 0.17;
      ctx.strokeStyle = white(0.5 - layer * 0.08);
      ctx.lineWidth = layer === 0 ? 1.6 : 1;
      ctx.beginPath();
      for (let i = 0; i <= SEGMENTS; i++) {
        const idx = i % SEGMENTS;
        const angle = (Math.PI * 2 / SEGMENTS) * idx;
        const wobble = Math.sin(cell.phase + layer * 0.9 + idx * 0.7) * r * 0.1;
        const radius = (r * cell.ectoJitter[idx] * 0.72 + wobble) * shrink;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Rayons : de la masse vers son centre.
    ctx.strokeStyle = white(0.22);
    ctx.lineWidth = 1;
    for (let i = 0; i < SEGMENTS; i++) {
      const angle = (Math.PI * 2 / SEGMENTS) * i;
      const wobble = Math.sin(cell.phase + i * 0.7) * r * 0.1;
      const radius = r * cell.ectoJitter[i] * 0.72 + wobble;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      ctx.stroke();
    }

    // Le réseau intérieur tourne à sa propre vitesse (cell.spinPhase1).
    const netAngle = cell.spinPhase1;
    const all = [];
    for (const points of cell.ectoInner) {
      for (const p of points) {
        const breath = p.radius + Math.sin(cell.phase * 2 + p.wobble) * r * 0.04;
        all.push({
          x: Math.cos(p.angle + netAngle) * breath,
          y: Math.sin(p.angle + netAngle) * breath,
          layer: p.layer
        });
      }
    }

    // Les points voisins sont reliés ; l'opacité suit la distance.
    const link = r * 0.55;
    ctx.lineWidth = 1;
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        if (Math.abs(all[i].layer - all[j].layer) > 1) continue;
        const dx = all[j].x - all[i].x;
        const dy = all[j].y - all[i].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist >= link) continue;
        ctx.strokeStyle = white(0.35 * (1 - dist / link));
        ctx.beginPath();
        ctx.moveTo(all[i].x, all[i].y);
        ctx.lineTo(all[j].x, all[j].y);
        ctx.stroke();
      }
    }

    // Les points du réseau, en petits disques.
    ctx.fillStyle = white(0.5);
    for (const p of all) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
};
