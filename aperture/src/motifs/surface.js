import { withAlpha } from '../core/color.js';

// Surfaces mathématiques en fil de fer, portées depuis wireframe.html.
// La cellule tire une surface parmi douze, avec sa forme, son amplitude,
// sa fréquence et la finesse de son maillage.

const SIZE = 4; // demi-étendue de la grille, en x et en y

export const SURFACES = [
  {
    name: 'Ondes radiales décroissantes',
    func: (x, y, amp, freq) => {
      const r = Math.sqrt(x * x + y * y);
      return amp * Math.sin(r * freq) * Math.exp(-r * 0.3);
    }
  },
  {
    name: 'Paraboloïde hyperbolique',
    func: (x, y, amp, freq) => amp * (x * x - y * y) * freq * 0.1
  },
  {
    name: 'Courbe de Gauss',
    func: (x, y, amp, freq) => amp * 2 * Math.exp(-(x * x + y * y) * freq * 0.3)
  },
  {
    name: 'Interférence d’ondulations',
    func: (x, y, amp, freq) => amp * (Math.sin(x * freq) + Math.cos(y * freq)) * 0.5
  },
  {
    name: 'Tore modulé',
    func: (x, y, amp, freq) => {
      const r = Math.sqrt(x * x + y * y);
      const theta = Math.atan2(y, x);
      return amp * Math.sin(r * freq) * Math.cos(theta * 3);
    }
  },
  {
    name: 'Hélice conique',
    func: (x, y, amp, freq) => {
      const r = Math.sqrt(x * x + y * y);
      const theta = Math.atan2(y, x);
      return amp * r * 0.5 + amp * Math.sin(theta * freq);
    }
  },
  {
    name: 'Bande de Möbius',
    func: (x, y, amp, freq) => {
      const r = Math.sqrt(x * x + y * y);
      const theta = Math.atan2(y, x);
      return amp * Math.sin(theta * 0.5) * Math.sin(r * freq);
    }
  },
  {
    name: 'Ondes stationnaires',
    func: (x, y, amp, freq) => amp * Math.sin(x * freq) * Math.sin(y * freq)
  },
  {
    name: 'Spirale logarithmique',
    func: (x, y, amp, freq) => {
      const r = Math.sqrt(x * x + y * y);
      return amp * Math.log(1 + r) * Math.sin(r * freq);
    }
  },
  {
    name: 'Surface d’Enneper',
    func: (x, y, amp, freq) => amp * freq * 0.3 * (x * x * x / 3 - x * y * y)
  },
  {
    name: 'Caténoïde',
    func: (x, y, amp, freq) => {
      const r = Math.sqrt(x * x + y * y);
      return amp * Math.cosh(r * freq * 0.5);
    }
  },
  {
    name: 'Harmoniques sphériques',
    func: (x, y, amp, freq) => {
      const r = Math.sqrt(x * x + y * y);
      const theta = Math.atan2(y, x);
      return amp * Math.sin(r * freq) * Math.cos(theta * 4);
    }
  }
];

export default {
  id: 'surface',
  label: 'Surface 3D',

  init(cell, rng) {
    cell.surfaceIndex = rng.int(0, SURFACES.length - 1);
    cell.surfaceAmp = rng.range(0.4, 1.8);
    cell.surfaceFreq = rng.range(0.5, 4);
    cell.surfaceRes = rng.int(9, 15);
  },

  draw(ctx, cell, env) {
    const surface = SURFACES[cell.surfaceIndex];
    const res = cell.surfaceRes;
    const step = (SIZE * 2) / res;
    const scale = Math.min(cell.w, cell.h) * 0.55;

    // La surface tourne avec la cellule, plus une rotation propre : les
    // deux font un nombre entier de tours par boucle.
    const rotX = cell.rotX + cell.spinPhase1;
    const rotY = cell.rotY + cell.spinPhase2;
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);

    const points = [];
    for (let i = 0; i <= res; i++) {
      const row = [];
      const x = -SIZE + i * step;
      for (let j = 0; j <= res; j++) {
        const y = -SIZE + j * step;
        const z = surface.func(x, y, cell.surfaceAmp, cell.surfaceFreq);

        const y1 = y * cosX - z * sinX;
        const z1 = y * sinX + z * cosX;
        const x2 = x * cosY + z1 * sinY;
        const z2 = -x * sinY + z1 * cosY;

        // Projection avec perspective : une profondeur minimale évite que le
        // maillage file vers le bord quand la surface passe sous l’horizon.
        const depth = Math.max(3.5, z2 + 5);
        row.push({ x: (x2 * scale) / depth, y: (y1 * scale) / depth });
      }
      points.push(row);
    }

    const base = env.palette[cell.colorScheme];
    ctx.lineWidth = 1;

    // Rangées
    ctx.strokeStyle = withAlpha(base, 0.28);
    for (let i = 0; i <= res; i++) {
      ctx.beginPath();
      for (let j = 0; j <= res; j++) {
        const p = points[i][j];
        if (j === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // Colonnes, plus discrètes
    ctx.strokeStyle = withAlpha(base, 0.12);
    for (let j = 0; j <= res; j++) {
      ctx.beginPath();
      for (let i = 0; i <= res; i++) {
        const p = points[i][j];
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
  }
};
