import { white } from '../core/color.js';
import { rotate3D } from '../core/math3d.js';

const VERTICES = [
  [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
  [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
];

const EDGES = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7]
];

// Cube filaire en rotation, arêtes épaissies selon la profondeur.
export default {
  id: 'cube',
  label: 'Cube',

  draw(ctx, cell) {
    const baseSize = Math.min(cell.w, cell.h) * 0.4;
    const scale = 1 + Math.sin(cell.morphPhase) * 0.2;
    const size = baseSize * scale;

    const rotated = VERTICES.map(([vx, vy, vz]) => {
      const [x, y, z] = rotate3D(vx, vy, vz, cell.rotX, cell.rotY, cell.rotZ);
      return [x * size, y * size, z * size];
    });

    // Ombres portées
    ctx.strokeStyle = white(0.08);
    ctx.lineWidth = 4;
    for (const [a, b] of EDGES) {
      ctx.beginPath();
      ctx.moveTo(rotated[a][0] + 6, rotated[a][1] + 6);
      ctx.lineTo(rotated[b][0] + 6, rotated[b][1] + 6);
      ctx.stroke();
    }

    // Arêtes principales
    for (const [a, b] of EDGES) {
      const avgZ = (rotated[a][2] + rotated[b][2]) / 2;
      const depth = (avgZ / size + 1) / 2;
      ctx.strokeStyle = white(0.5 + depth * 0.4);
      ctx.lineWidth = 2 + depth * 3;
      ctx.beginPath();
      ctx.moveTo(rotated[a][0], rotated[a][1]);
      ctx.lineTo(rotated[b][0], rotated[b][1]);
      ctx.stroke();
    }
  }
};
