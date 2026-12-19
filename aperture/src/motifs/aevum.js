import { white } from '../core/color.js';
import { ALIEN_WORDS, buildPath, samplePath, MAX_LEN } from '../core/alien.js';

const TAU = Math.PI * 2;

// Aevum en forme : le tunnel de glyphes, mais dans une cellule.
//
// Même source que le générateur (src/generators/aevum.js) : les mots alien et
// leurs chemins viennent de core/alien.js. Ici le tunnel est une forme comme
// une autre : il est centré sur la cellule, filaire, et il se lit toujours.
//
// La cellule ne donne pas l'instant de la boucle, mais sa phase : on en
// déduit la fraction de boucle, et tous les mouvements restent en tours
// entiers.
//
// La profondeur est une échelle, pas une distance : incliner le tunnel ne
// peut donc pas se faire en tournant les coordonnées. Le point de fuite
// dérive avec la profondeur, et la cellule fait rouler la forme autour de
// l'axe de vue.

const RING_COUNT = 16;  // anneaux du tunnel
const Z_NEAR = 0.6;     // anneau le plus proche du spectateur
const Z_FAR = 3.0;      // anneau le plus lointain
const SPAN = Z_FAR - Z_NEAR;
const FOV = 0.85;

export default {
  id: 'aevum',
  label: 'Aevum',

  init(cell, rng) {
    const S = Math.min(cell.w, cell.h);
    const rings = [];

    for (let i = 0; i < RING_COUNT; i++) {
      const word = ALIEN_WORDS[rng.int(0, ALIEN_WORDS.length - 1)];
      const baseRadius = S * rng.range(0.3, 0.38);
      const stepRadius = S * rng.range(0.03, 0.05);
      const angle0 = rng.range(0, TAU);
      const radius0 = baseRadius * rng.range(0.85, 1);

      rings.push({
        z0: Z_NEAR + SPAN * ((i + rng.range(0, 0.6)) / RING_COUNT),
        path: buildPath(word, angle0, radius0, baseRadius, stepRadius),
        // Roulis, profondeur, curseur : des nombres entiers de tours.
        spinTurns: (rng.chance(0.5) ? -1 : 1) * rng.int(1, 2),
        depthTurns: rng.int(1, 2),
        pathTurns: rng.int(1, 3),
        roll0: rng.range(0, TAU),
        headOffset: rng.range(0, 1)
      });
    }

    cell.aevumRings = rings;
    // Le point de fuite dérive : le tunnel est vu de biais.
    cell.aevumTiltX = S * rng.range(0.06, 0.16);
    cell.aevumTiltY = S * rng.range(-0.16, -0.05);
  },

  draw(ctx, cell) {
    const rings = cell.aevumRings;
    if (!rings) return;

    // La phase de la cellule donne la fraction de boucle.
    const u = cell.phase / (TAU * cell.phaseCycles);

    ctx.save();
    ctx.scale(cell.zoom, cell.zoom);

    // Les anneaux, du fond vers l'avant.
    const items = rings.map((ring) => ({
      ring,
      z: Z_NEAR + ((((ring.z0 - Z_NEAR - ring.depthTurns * SPAN * u) % SPAN) + SPAN) % SPAN)
    }));
    items.sort((a, b) => b.z - a.z);

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = white(0.9);

    for (const item of items) {
      drawRing(ctx, cell, item.ring, item.z, u);
    }

    ctx.globalAlpha = 1;
    ctx.restore();
  }
};

// Un anneau : le curseur qui parcourt le mot alien, et les points qui le
// suivent. Chaque point est projeté depuis le repère du tunnel.
function drawRing(ctx, cell, ring, z, u) {
  const roll = ring.roll0 + ring.spinTurns * TAU * u;
  const head = ring.headOffset + ring.pathTurns * ring.path.length * u;

  // Les anneaux lointains se noient dans la brume ; les proches sont nets.
  const depthFade = Math.min(1, (Z_FAR - z) / 1.1 + 0.3);

  let prev = null;
  for (let j = 0; j < MAX_LEN; j++) {
    const s = samplePath(ring.path, head - j);
    const angle = s.a + roll;
    const p = project(cell, Math.cos(angle) * s.r, Math.sin(angle) * s.r, z, cell.rotZ);

    if (prev && !s.broken) {
      const fade = (1 - j / MAX_LEN) * depthFade;
      if (fade > 0.004) {
        ctx.globalAlpha = fade * 0.9;
        ctx.lineWidth = 0.8 + fade * 2.4;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }

    prev = p;
  }

  // La tête du curseur.
  if (prev && depthFade > 0.02) {
    ctx.globalAlpha = depthFade;
    ctx.fillStyle = white(1);
    ctx.beginPath();
    ctx.arc(prev.x, prev.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Projection du repère du tunnel vers l'écran. La profondeur donne
// l'échelle ; le point de fuite dérive avec elle, et la forme roule autour
// de l'axe de vue.
function project(cell, x, y, z, roll) {
  const depth = z - Z_NEAR;
  const px = cell.aevumTiltX * depth + x * (FOV / z);
  const py = cell.aevumTiltY * depth + y * (FOV / z);

  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  return {
    x: px * cr - py * sr,
    y: px * sr + py * cr
  };
}
