import { white } from '../core/color.js';
import { rotate3D } from '../core/math3d.js';

const RINGS = 16;
const SEGMENTS = 20;

// Sphère filaire : parallèles et méridiens.
export default {
  id: 'sphere',
  label: 'Sphère',

  draw(ctx, cell) {
    const baseRadius = Math.min(cell.w, cell.h) * 0.45;
    const scale = 1 + Math.sin(cell.morphPhase) * 0.15;
    const radius = baseRadius * scale;

    ctx.lineWidth = 1.5;

    // Parallèles
    for (let i = 0; i < RINGS; i++) {
      const lat = (i / RINGS) * Math.PI;
      const y = Math.cos(lat) * radius;
      const r = Math.sin(lat) * radius;

      ctx.beginPath();
      for (let j = 0; j <= SEGMENTS; j++) {
        const lon = (j / SEGMENTS) * Math.PI * 2;
        const x = Math.cos(lon) * r;
        const z = Math.sin(lon) * r;
        const [px, py] = rotate3D(x, y, z, cell.rotX, cell.rotY);
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = white(0.4 + (i / RINGS) * 0.4);
      ctx.stroke();
    }

    // Méridiens
    for (let j = 0; j < SEGMENTS; j++) {
      const lon = (j / SEGMENTS) * Math.PI * 2;
      ctx.beginPath();
      for (let i = 0; i <= RINGS; i++) {
        const lat = (i / RINGS) * Math.PI;
        const y = Math.cos(lat) * radius;
        const r = Math.sin(lat) * radius;
        const x = Math.cos(lon) * r;
        const z = Math.sin(lon) * r;
        const [px, py] = rotate3D(x, y, z, cell.rotX, cell.rotY);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = white(0.6);
      ctx.stroke();
    }
  }
};
