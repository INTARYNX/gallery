import { white } from '../core/color.js';

// Couloir : quinze anneaux concentriques, chacun décalé par rapport au
// précédent, qui donnent l'impression d'un tunnel.
//
// Adapté du sketch « Genuary 2026 #1 ». L'original était indigo sur bleu
// nuit ; ici tout est filaire et blanc, comme les autres motifs.
//
// Le balancement des anneaux suit cell.phase : un tour entier par boucle,
// donc aucun raccord visible.

const RINGS = 15;    // nombre d'anneaux
const SHRINK = 0.06; // rétrécissement d'un anneau au suivant
const SWAY = 0.125;  // amplitude du balancement

export default {
  id: 'corridor',
  label: 'Couloir',

  draw(ctx, cell) {
    const maxSize = Math.min(cell.w, cell.h) * 0.8;

    ctx.save();
    ctx.scale(cell.zoom, cell.zoom);

    for (let i = 0; i < RINGS; i++) {
      const scale = 1 - i * SHRINK;
      const size = maxSize * scale;

      // Le décalage fait breathing du couloir : un tour entier par boucle.
      const xOffset = Math.sin(cell.phase + i * 0.3) * (maxSize * SWAY);

      ctx.strokeStyle = white(0.75 - (i / RINGS) * 0.35);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(xOffset, 0, size / 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
};
