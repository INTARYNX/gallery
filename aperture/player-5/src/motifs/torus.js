import { white } from '../core/color.js';
import { rotate3D } from '../core/math3d.js';

const SEGMENTS = 32;
const TUBES = 20;

// Tore filaire en rotation.
export default {
  id: 'torus',
  label: 'Tore',

  draw(ctx, cell) {
    const R = Math.min(cell.w, cell.h) * 0.3;
    const r = R * 0.45;
    const scale = 1 + Math.sin(cell.morphPhase * 2) * 0.2;

    ctx.lineWidth = 1.5;

    // Anneaux autour du tube
    for (let i = 0; i < SEGMENTS; i++) {
      const u = (i / SEGMENTS) * Math.PI * 2;
      ctx.beginPath();
      for (let j = 0; j <= TUBES; j++) {
        const v = (j / TUBES) * Math.PI * 2;
        const x = (R + r * Math.cos(v)) * Math.cos(u) * scale;
        const y = (R + r * Math.cos(v)) * Math.sin(u) * scale;
        const z = r * Math.sin(v) * scale;
        const [px, py] = rotate3D(x, y, z, cell.rotX, cell.rotY);
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = white(0.4 + (i / SEGMENTS) * 0.4);
      ctx.stroke();
    }

    // Cercles le long du tore
    for (let j = 0; j < TUBES; j++) {
      const v = (j / TUBES) * Math.PI * 2;
      ctx.beginPath();
      for (let i = 0; i <= SEGMENTS; i++) {
        const u = (i / SEGMENTS) * Math.PI * 2;
        const x = (R + r * Math.cos(v)) * Math.cos(u) * scale;
        const y = (R + r * Math.cos(v)) * Math.sin(u) * scale;
        const z = r * Math.sin(v) * scale;
        const [px, py] = rotate3D(x, y, z, cell.rotX, cell.rotY);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = white(0.6);
      ctx.stroke();
    }
  }
};
