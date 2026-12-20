import { getModel } from './store.js';
import { hslToRgb } from '../core/color.js';

// Rendu d'un modèle 3D fait de points (src/models/data/), en rotation sur
// un plateau tournant : un tour par boucle autour de l'axe vertical, donc la
// boucle se referme sans couture.
//
// Chaque image :
//   1. les points sont tournés dans le repère de la caméra ;
//   2. une carte d'ombre est dessinée depuis le soleil (tampon de profondeur) ;
//   3. les points visibles sont projetés dans un tampon de profondeur, le
//      plus proche gagne ;
//   4. chaque pixel retenu est éclairé (diffus, ombre, appoint, contre-jour)
//      puis teinté par la couleur d'accent de la palette ;
//   5. le tampon est posé sur le canevas, étiré à la taille de la cellule.
//
// Le rendu interne vaut la moitié de la taille écran : la couche CRT moyenne
// des blocs de 6 px, le détail en dessous n'existerait pas.

const INTERNAL = 0.5;
const LIGHT_MAP = 256;
const FILL = normalize([0.6, 0.2, -0.7]);

function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

// Tampons réutilisés d'une image à l'autre, un jeu par cellule.
// Neige d'écran TV, celle de la page d'origine : grains gris étirés à l'horizontale
// (4 x 3 puis 2 x 2 pixels écran), retirés à chaque image à 30 i/s. Le numéro
// d'image vient de cell.glitchTime, périodique sur la boucle : la boucle reste parfaite.
function snowHash(ix, iy, seed) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// Plancher de la neige : le grain reste net mais ne mange plus le modelé de la forme.
const SNOW_FLOOR = 0.1;
// Le gain ne doit pas saturer les faces claires, sinon le grain disparaît.
const SNOW_GAIN = 1.75;
// La couche CRT moyenne l'image par blocs de 6 px : des grains plus fins que
// cela seraient lissés avant d'arriver à l'écran. Ils sont donc de l'ordre du
// pas, comme la neige de la page d'origine l'est de son écran.
const SNOW_GRAINS = [[9, 5, 0.45], [6, 6, 0.35], [3, 3, 0.2]];
function tvSnow(sx, sy, frame) {
  let snow = 0;
  for (let k = 0; k < SNOW_GRAINS.length; k++) {
    const [cw, ch, weight] = SNOW_GRAINS[k];
    const gx = sx / cw, row = Math.floor(sy / ch), ix = Math.floor(gx);
    const f = gx - ix, t = f * f * (3 - 2 * f);
    const seed = frame * 7919 + k * 104729;
    const a = snowHash(ix, row, seed), b = snowHash(ix + 1, row, seed);
    snow += weight * (a + (b - a) * t);
  }
  return smoothstep(0.3, 0.75, snow);
}

function buffersFor(cell, model, width, height) {
  let b = cell.solidBuffers;
  if (!b || b.width !== width || b.height !== height || b.count !== model.count) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    b = {
      width, height, count: model.count,
      canvas, ctx, image: ctx.createImageData(width, height),
      depth: new Float32Array(width * height),
      owner: new Int32Array(width * height),
      light: new Float32Array(LIGHT_MAP * LIGHT_MAP),
      vx: new Float32Array(model.count), vy: new Float32Array(model.count), vz: new Float32Array(model.count),
      nx: new Float32Array(model.count), ny: new Float32Array(model.count), nz: new Float32Array(model.count)
    };
    cell.solidBuffers = b;
  }
  return b;
}

export function drawSolid(ctx, cell, env, modelId) {
  const model = getModel(modelId);
  const width = Math.max(48, Math.round(cell.w * INTERNAL));
  const height = Math.max(48, Math.round(cell.h * INTERNAL));
  const b = buffersFor(cell, model, width, height);
  const { count, pos, nrm } = model;
  const R = model.radius;

  // Plateau tournant : un tour par boucle, autour de Y.
  const cycles = Math.max(1, cell.rotCyclesY || 1);
  const yaw = cell.rotY0 + (cell.rotY - cell.rotY0) / cycles;
  // Léger balancement de la caméra (entier de cycles par boucle).
  const pitch = model.pitch + 0.05 * Math.sin(cell.morphPhase);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);

  // 1. Repère caméra.
  const { vx, vy, vz, nx, ny, nz } = b;
  for (let i = 0, k = 0; i < count; i++, k += 3) {
    const x = pos[k], y = pos[k + 1], z = pos[k + 2];
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    vx[i] = x1;
    vy[i] = y * cp - z1 * sp;
    vz[i] = y * sp + z1 * cp;
    const ax = nrm[k], ay = nrm[k + 1], az = nrm[k + 2];
    const ax1 = ax * cy + az * sy, az1 = -ax * sy + az * cy;
    nx[i] = ax1;
    ny[i] = ay * cp - az1 * sp;
    nz[i] = ay * sp + az1 * cp;
  }

  // 2. Carte d'ombre : le soleil est fixe dans le repère de la caméra.
  const L = normalize(model.sun);
  const lx = normalize(Math.abs(L[1]) > 0.95 ? cross(L, [1, 0, 0]) : cross([0, 1, 0], L));
  const ly = cross(L, lx);
  const lightSpan = R * 2.1;
  const texel = lightSpan / LIGHT_MAP;
  const light = b.light;
  light.fill(-1e9);
  for (let i = 0; i < count; i++) {
    if (nx[i] * L[0] + ny[i] * L[1] + nz[i] * L[2] < -0.3) continue;
    const u = (vx[i] * lx[0] + vy[i] * lx[1] + vz[i] * lx[2]) / lightSpan + 0.5;
    const w = (vx[i] * ly[0] + vy[i] * ly[1] + vz[i] * ly[2]) / lightSpan + 0.5;
    const d = vx[i] * L[0] + vy[i] * L[1] + vz[i] * L[2];
    const tx = Math.floor(u * LIGHT_MAP), ty = Math.floor(w * LIGHT_MAP);
    // Taches de 3 x 3 texels : le nuage est clairsemé, sans cela la lumière fuit.
    for (let oy = -1; oy <= 1; oy++) {
      const yy = ty + oy;
      if (yy < 0 || yy >= LIGHT_MAP) continue;
      for (let ox = -1; ox <= 1; ox++) {
        const xx = tx + ox;
        if (xx < 0 || xx >= LIGHT_MAP) continue;
        const j = yy * LIGHT_MAP + xx;
        if (d > light[j]) light[j] = d;
      }
    }
  }

  // 3. Projection : tampon de profondeur, le plus proche gagne.
  const D = R * 4;                                   // distance de la caméra : perspective douce
  const ppu = 0.5 * Math.min(width, height) / R;    // pixels internes par unité, au plan z = 0
  const splat = Math.max(1, Math.min(4, Math.ceil(model.step * ppu * 1.15)));
  const cx = width / 2, cyy = height / 2;
  const { depth, owner } = b;
  depth.fill(-1e9);
  owner.fill(-1);
  for (let i = 0; i < count; i++) {
    if (nz[i] < -0.12) continue;                     // dos tourné
    const s = ppu * D / (D - vz[i]);
    const sx = cx + vx[i] * s - splat / 2;
    const sy = cyy - vy[i] * s - splat / 2;
    const x0 = Math.floor(sx), y0 = Math.floor(sy);
    const z = vz[i];
    for (let oy = 0; oy < splat; oy++) {
      const yy = y0 + oy;
      if (yy < 0 || yy >= height) continue;
      for (let ox = 0; ox < splat; ox++) {
        const xx = x0 + ox;
        if (xx < 0 || xx >= width) continue;
        const j = yy * width + xx;
        if (z > depth[j]) { depth[j] = z; owner[j] = i; }
      }
    }
  }

  // 4. Éclairage et teinte.
  const accent = hslToRgb(env.palette.accent);
  const lut = new Uint8ClampedArray(256 * 3);
  for (let v = 0; v < 256; v++) {
    const level = v / 255;
    // Presque neutre, tirant vers la couleur d'accent ; les hautes lumières blanchissent.
    for (let c = 0; c < 3; c++) {
      const base = 255 * 0.55 + accent[c] * 0.45;
      lut[v * 3 + c] = base * level * (0.85 + 0.15 * level) + 255 * level * level * level * 0.15;
    }
  }

  const data = b.image.data;
  const frame = Math.floor((cell.glitchTime || 0) / 2);   // 30 images par seconde
  const unit = 1 / INTERNAL;                               // pixel interne -> pixel écran
  const bias = texel * 2.5 + R * 0.01;
  for (let j = 0, p = 0; j < owner.length; j++, p += 4) {
    const i = owner[j];
    if (i < 0) { data[p + 3] = 0; continue; }

    let lum;
    if (model.emissive[i]) {
      lum = 1.5;
    } else {
      const ndl = nx[i] * L[0] + ny[i] * L[1] + nz[i] * L[2];
      let lit = 0;
      if (ndl > 0) {
        const u = (vx[i] * lx[0] + vy[i] * lx[1] + vz[i] * lx[2]) / lightSpan + 0.5;
        const w = (vx[i] * ly[0] + vy[i] * ly[1] + vz[i] * ly[2]) / lightSpan + 0.5;
        const d = vx[i] * L[0] + vy[i] * L[1] + vz[i] * L[2] + bias;   // le biais remonte le point vers le soleil
        const tx = Math.floor(u * LIGHT_MAP), ty = Math.floor(w * LIGHT_MAP);
        let hit = 0;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const xx = tx + ox, yy = ty + oy;
            if (xx < 0 || yy < 0 || xx >= LIGHT_MAP || yy >= LIGHT_MAP) { hit++; continue; }
            if (d >= light[yy * LIGHT_MAP + xx]) hit++;
          }
        }
        lit = hit / 9;
      }
      const diff = Math.max(ndl, 0) * lit;
      const fill = 0.25 * Math.max(nx[i] * FILL[0] + ny[i] * FILL[1] + nz[i] * FILL[2], 0);
      const ao = 0.35 + 0.65 * model.ao[i];
      const ambient = (0.05 + 0.17 * (ny[i] * 0.5 + 0.5)) * ao;
      const rim = 0.2 * Math.pow(1 - Math.max(nz[i], 0), 3) * ao;
      lum = model.albedo[i] * (ambient + 1.15 * diff * (0.6 + 0.4 * ao) + fill * ao) + rim;
    }
    // Compression des hautes lumières : le blanc ne s'écrase pas, le modelé reste lisible.
    const toned = clamp01((1 - Math.exp(-lum * 1.5)) * 1.12 - 0.02);
    const sx = (j % width) * unit, sy = Math.floor(j / width) * unit;
    const level = Math.round(clamp01(toned * (SNOW_FLOOR + (1 - SNOW_FLOOR) * tvSnow(sx, sy, frame)) * SNOW_GAIN) * 255);
    data[p] = lut[level * 3];
    data[p + 1] = lut[level * 3 + 1];
    data[p + 2] = lut[level * 3 + 2];
    data[p + 3] = 255;
  }

  // 5. Pose sur le canevas.
  b.ctx.putImageData(b.image, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(b.canvas, -cell.w / 2, -cell.h / 2, cell.w, cell.h);
}
