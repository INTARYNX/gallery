import { white } from '../core/color.js';
import { rotate3D } from '../core/math3d.js';

const EDGES = [
  [0, 1], [0, 2], [0, 3], [0, 4],
  [1, 2], [2, 3], [3, 4], [4, 1]
];

// Pyramide à base carrée dont le sommet respire.
export default {
  id: 'pyramid',
  label: 'Pyramide',

  draw(ctx, cell) {
    const size = Math.min(cell.w, cell.h) * 0.35;
    // Le multiplicateur reste entier : la phase fait un nombre entier de
    // tours par boucle, donc l'image se retrouve à l'identique.
    const morph = Math.sin(cell.morphPhase) * 0.4;
    const vertices = [
      [0, 1 + morph * 0.3, 0],
      [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]
    ];

    const rotated = vertices.map(([vx, vy, vz]) => {
      const [x, y, z] = rotate3D(vx, vy, vz, cell.rotX, cell.rotY, cell.rotZ);
      return [x * size, y * size, z * size];
    });

    // Ombres pour le relief
    ctx.strokeStyle = white(0.1);
    ctx.lineWidth = 3;
    for (const [a, b] of EDGES) {
      ctx.beginPath();
      ctx.moveTo(rotated[a][0] + 4, rotated[a][1] + 4);
      ctx.lineTo(rotated[b][0] + 4, rotated[b][1] + 4);
      ctx.stroke();
    }

    // Arêtes principales avec profondeur
    for (const [a, b] of EDGES) {
      const avgZ = (rotated[a][2] + rotated[b][2]) / 2;
      const depth = (avgZ / size + 1) / 2;
      ctx.strokeStyle = white(0.4 + depth * 0.5);
      ctx.lineWidth = 1 + depth * 2;
      ctx.beginPath();
      ctx.moveTo(rotated[a][0], rotated[a][1]);
      ctx.lineTo(rotated[b][0], rotated[b][1]);
      ctx.stroke();
    }
  }
};
