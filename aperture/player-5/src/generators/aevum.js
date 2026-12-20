import { hsl, hslToRgb, parseHsl } from '../core/color.js';
import { ALIEN_WORDS, buildPath, samplePath } from '../core/alien.js';

const TAU = Math.PI * 2;

// Aevum : un tunnel de glyphes. Chaque anneau porte un mot alien, tracé par
// une suite de traits ; les anneaux volent vers le spectateur et le curseur
// parcourt le mot.
//
// Adapté du sketch « Aevum ». Tout est devenu une fonction pure du temps de
// boucle : les anneaux remontent le tunnel, repartent au fond, et le curseur
// fait un nombre entier de tours par boucle. La fin et le début se rejoignent
// donc exactement.

// Alphabet alien : chaque lettre est une suite de traits de deux familles.
// 'arc' fait tourner le curseur, 'radial' le déplace en rayon.
// L'alphabet alien, les mots et le tracé des chemins sont dans
// core/alien.js : le générateur et le motif (src/motifs/aevum.js) les
// partagent.

const MAX_LEN = 20;      // longueur du corps qui suit le curseur
const RING_COUNT = 20;
const Z_NEAR = 0.12;
const Z_FAR = 5.0;
const FOV = 0.85;
const SPAN = Z_FAR - Z_NEAR;
const FLARE_STEPS = 20;  // nombre de battements deFlaie par boucle

// Profondeur de l'anneau : elle remonte le tunnel et repart au fond. Le
// nombre de traversées est entier : la profondeur est donc la même au début
// et à la fin de la boucle.
function ringDepth(ring, u) {
  const travelled = ring.z0 - Z_NEAR - ring.depthTurns * SPAN * u;
  const rest = ((travelled % SPAN) + SPAN) % SPAN;
  return Z_NEAR + rest;
}

// Projection : la profondeur donne l'échelle, le roulis tourne l'anneau, et
// la houle fait respirer le couloir.
function project(state, z, a, r, roll, swayA, swayB) {
  const scale = FOV / z;
  const ang = a + roll;
  const swayX = Math.sin(swayA + z * 0.6) * state.sway;
  const swayY = Math.cos(swayB + z * 0.5) * state.sway;
  return {
    x: state.W * 0.5 + (Math.cos(ang) * r + swayX) * scale,
    y: state.H * 0.5 + (Math.sin(ang) * r + swayY) * scale,
    scale
  };
}

function rgba(h, s, l, a) {
  const rgb = hslToRgb(hsl(h, s, l));
  return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a + ')';
}

// La couleur de l'anneau se noie dans une brume violette avec la distance.
function fogged(ring, baseHue, i, z, alpha) {
  const hue = baseHue + ring.hueOffset + i * 4;
  const rgb = hslToRgb(hsl(hue, 85, 62));
  const f = Math.min(1, Math.max(0, (z - Z_NEAR) / SPAN)) * 0.85;
  const r = Math.round(rgb[0] + (60 - rgb[0]) * f);
  const g = Math.round(rgb[1] + (40 - rgb[1]) * f);
  const b = Math.round(rgb[2] + (110 - rgb[2]) * f);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

function hueOf(palette) {
  if (!palette) return 200;
  const accent = parseHsl(palette.accent);
  if (accent) return accent.h;
  const primary = parseHsl(palette.primary);
  if (primary) return primary.h;
  return 200;
}

// Le corps de l'anneau : le curseur et les points qui le suivent.
function bodyOf(state, ring, z, u) {
  const roll = ring.roll0 + ring.spinTurns * TAU * u;
  const swayA = TAU * 2 * u;
  const swayB = TAU * 3 * u;
  const head = ring.headOffset + ring.pathTurns * ring.path.length * u;
  const body = [];
  for (let j = 0; j < MAX_LEN; j++) {
    const s = samplePath(ring.path, head - j);
    const p = project(state, z, s.a, s.r, roll, swayA, swayB);
    p.broken = s.broken;
    body.push(p);
  }
  return body;
}

export default {
  id: 'aevum',
  label: 'Aevum',

  init(rng, canvas, loopSeconds = 10) {
    const W = canvas.width;
    const H = canvas.height;
    const S = Math.min(W, H);

    const rings = [];
    for (let i = 0; i < RING_COUNT; i++) {
      const word = ALIEN_WORDS[rng.int(0, ALIEN_WORDS.length - 1)];
      const baseRadius = S * rng.range(0.36, 0.55);
      const stepRadius = S * rng.range(0.03, 0.045);
      const angle0 = rng.range(0, TAU);
      const radius0 = baseRadius * rng.range(0.85, 1);
      const path = buildPath(word, angle0, radius0, baseRadius, stepRadius);

      rings.push({
        z0: Z_NEAR + SPAN * ((i + rng.range(0, 0.6)) / RING_COUNT),
        path,
        hueOffset: rng.range(0, 360),
        // Roulis, profondeur et curseur : des nombres entiers de tours.
        spinTurns: (rng.chance(0.5) ? -1 : 1) * rng.int(1, 2),
        depthTurns: rng.int(1, 2),
        pathTurns: rng.int(1, 3),
        roll0: rng.range(0, TAU),
        headOffset: rng.range(0, 1)
      });
    }

    return {
      W,
      H,
      S,
      sway: S * 0.055,
      rings,
      loopSeconds
    };
  },

  // Zone d'influence : le point de fuite, au centre du tunnel.
  zones(state) {
    return [{
      x: state.W * 0.5,
      y: state.H * 0.5,
      radius: state.S * 0.28
    }];
  },

  draw(ctx, state, fx, loopT = 0, palette) {
    const u = state.loopSeconds > 0 ? (loopT % state.loopSeconds) / state.loopSeconds : 0;
    const baseHue = hueOf(palette);
    const cx = state.W * 0.5;
    const cy = state.H * 0.5;

    // Halo central : le fond du tunnel.
    const breath = 0.5 + 0.5 * Math.sin(TAU * 2 * u) * Math.sin(TAU * 3 * u + 1.3);
    const maxR = state.S * 0.18;
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
    core.addColorStop(0, rgba(baseHue + 40, 70, 92, 0.85));
    core.addColorStop(0.15, rgba(baseHue + 25, 90, 68, 0.6));
    core.addColorStop(0.45, rgba(baseHue, 90, 52, 0.28 + breath * 0.2));
    core.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.fill();

    // Brume : un voile violatre au point de fuite.
    const hazePulse = 0.5 + 0.5 * Math.sin(TAU * 2 * u);
    const haze = ctx.createRadialGradient(cx, cy, 0, cx, cy, state.S * 0.55);
    haze.addColorStop(0, 'rgba(90,70,170,' + (0.12 + hazePulse * 0.04) + ')');
    haze.addColorStop(0.4, 'rgba(50,40,110,0.07)');
    haze.addColorStop(1, 'rgba(20,15,50,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, state.W, state.H);

    // Les anneaux, avec leur corps projeté.
    const items = state.rings.map((ring) => {
      const z = ringDepth(ring, u);
      return { ring, z, body: bodyOf(state, ring, z, u) };
    });
    items.sort((a, b) => b.z - a.z);

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Étais : les anneaux voisins sont reliés point par point.
    for (let i = 0; i < items.length - 1; i++) {
      const far = items[i];
      const near = items[i + 1];
      if (Math.abs(far.z - near.z) > SPAN * 0.5) continue;
      const len = Math.min(far.body.length, near.body.length);
      for (let j = 0; j < len; j++) {
        const a = far.body[j];
        const b = near.body[j];
        if (a.broken || b.broken) continue;
        const mid = Math.hypot((a.x + b.x) * 0.5 - cx, (a.y + b.y) * 0.5 - cy);
        const centerDim = Math.min(1, mid / (state.S * 0.18));
        const fade = (1 - j / len) * centerDim * 0.5;
        ctx.strokeStyle = fogged(far.ring, baseHue, j, near.z, fade);
        ctx.globalAlpha = fade;
        ctx.lineWidth = 1 + b.scale;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Les anneaux eux-mêmes.
    for (const item of items) {
      const ring = item.ring;
      const z = item.z;
      const body = item.body;
      const depthFade = Math.min(1, (z - Z_NEAR) / 0.5) * Math.min(1, (Z_FAR - z) / 1.5 + 0.3);

      for (let i = 0; i < body.length - 1; i++) {
        const a = body[i + 1];
        const b = body[i];
        if (b.broken) continue;
        const cd = Math.hypot(b.x - cx, b.y - cy);
        const centerDim = Math.min(1, cd / (state.S * 0.2));
        const fade = (1 - i / body.length) * depthFade * centerDim;
        ctx.strokeStyle = fogged(ring, baseHue, i, z, fade * 0.95);
        ctx.globalAlpha = fade * 0.95;
        ctx.lineWidth = (1 + fade * 3) * b.scale * 1.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // La tête du curseur.
      const head = body[0];
      ctx.globalAlpha = depthFade;
      ctx.fillStyle = 'rgba(255,255,255,1)';
      ctx.beginPath();
      ctx.arc(head.x, head.y, 3.2 * head.scale * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Éclairs : des traits qui jaillissent du centre, par salves.
    const flareStep = Math.floor(u * FLARE_STEPS) % FLARE_STEPS;
    for (let i = 0; i < 5; i++) {
      const seed = flareStep * 7.1 + i * 131.7;
      const ang = (Math.sin(seed) * 0.5 + 0.5) * Math.PI * 2;
      const flick = Math.sin(seed * 3.3) * 0.5 + 0.5;
      if (flick < 0.7) continue;
      const len = state.S * (0.2 + flick * 0.45);
      const jitter = Math.sin(seed * 9.7) * state.S * 0.008;
      ctx.strokeStyle = fogged({ hueOffset: i * 40 }, baseHue, 0, Z_NEAR, 0.12 + flick * 0.2);
      ctx.globalAlpha = 0.12 + flick * 0.2;
      ctx.lineWidth = 1 + flick * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(
        cx + Math.cos(ang) * len + jitter,
        cy + Math.sin(ang) * len - jitter
      );
      ctx.stroke();
    }

    // Rafale : une onde de choc, de temps en temps.
    const burst = Math.sin(TAU * 3 * u) * Math.sin(TAU * 7 * u);
    if (burst > 0.93) {
      const t = (burst - 0.93) / 0.07;
      ctx.globalAlpha = t * 0.22;
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, state.S * 0.5);
      bg.addColorStop(0, 'rgba(255,255,255,0.9)');
      bg.addColorStop(0.3, rgba(baseHue + 20, 95, 62, 0.4));
      bg.addColorStop(1, 'rgba(255,60,30,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, state.W, state.H);
      for (let i = 0; i < 3; i++) {
        const ang = Math.sin(TAU * 5 * u + i * 2.1) * Math.PI * 2;
        const len = state.S * 0.45;
        ctx.strokeStyle = rgba(baseHue + i * 120, 90, 65, t * 0.6);
        ctx.globalAlpha = t * 0.6;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
        ctx.stroke();
      }
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
};
