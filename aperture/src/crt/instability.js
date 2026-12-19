import { MASK_KINDS } from './triadMask.js';
import { createRng } from '../core/rng.js';

// Instabilités du tube : secousse, déchirure horizontale, inversion,
// démagnétisation, barre de roll et variations de luminosité.
//
// Tout est planifié à la construction : chaque incident est daté dans la
// boucle. Un incident se rejoue donc exactement au même moment à chaque
// tour, et la boucle se referme sans couture.

const TAU = Math.PI * 2;

export function createInstability(config, startKind = 0, loopSeconds = 10, seed = 'aperture') {
  const rng = createRng(seed + '#incidents');

  // Le masque change un nombre de fois multiple de 3 par boucle : il revient
  // donc exactement sur le masque de départ.
  const maskChanges = Math.max(3, Math.round(config.maskChanges / 3) * 3);
  const maskPeriod = loopSeconds / maskChanges;

  // Aucun incident ne doit déborder sur la boucle suivante.
  const latest = loopSeconds - 0.6;

  function start(duration) {
    return rng.range(0.1, Math.max(0.15, latest - duration));
  }

  const jitters = [];
  for (let i = 0; i < config.jitter; i++) {
    const duration = rng.range(0.04, 0.14);
    jitters.push({
      start: start(duration),
      duration,
      dx: (rng.next() - 0.5) * 12,
      dy: (rng.next() - 0.5) * 4
    });
  }

  const tears = [];
  for (let i = 0; i < config.tears; i++) {
    const duration = rng.range(0.05, 0.2);
    tears.push({
      start: start(duration),
      duration,
      y: rng.next(),
      shift: (rng.next() - 0.5) * 30
    });
  }

  const inverts = [];
  for (let i = 0; i < config.inverts; i++) {
    const duration = rng.range(0.03, 0.09);
    inverts.push({ start: start(duration), duration });
  }

  const dims = [];
  for (let i = 0; i < config.dim; i++) {
    const duration = rng.range(0.1, 0.35);
    dims.push({ start: start(duration), duration });
  }

  const state = {
    kind: MASK_KINDS[startKind % MASK_KINDS.length],
    brightness: 1,
    jx: 0,
    jy: 0,
    tearY: -1,
    tearShift: 0,
    invert: false,
    ghostAlpha: 0,
    ghostNext: false,
    roll: 0
  };

  // Calcule l'état du tube à l'instant loopT.
  // Tout est déduit de loopT : la même boucle donne donc les mêmes images,
  // et la dernière image colle exactement avec la première.
  function sample(loopT, size) {
    // Les amplitudes de triad.html sont calibrées pour un canevas de 720 px.
    const k = size / 720;
    const p = loopT / loopSeconds;

    // Le masque est décalé d'une demi-période. Sans ce décalage, le dernier
    // changement de masque tombait exactement sur le bord de la boucle :
    // le raccord passait donc par un flash sec, et la rémanence de l'image
    // précédente était armée au même instant. Les incidents restent datés
    // dans la boucle, mais le passage d'une boucle à l'autre est calme :
    // la fin et le début se rejoignent image par image.
    const phase = loopT + maskPeriod / 2;
    const beat = (phase % maskPeriod) / maskPeriod;

    state.kind = MASK_KINDS[(startKind + Math.floor(phase / maskPeriod)) % MASK_KINDS.length];
    state.brightness = 1.4 + Math.sin(TAU * config.brightnessCycles * p) * 0.2;

    // Barre de roll : elle descend d'un bout à l'autre, une seule fois par
    // boucle. Le redémarrage se fait hors cadre, donc il ne se voit pas.
    // À 0, la barre disparaît complètement.
    const barH = size * 0.18;
    const travel = (size + 2 * barH) * (config.rollCrossings * p % 1);
    state.roll = -barH + travel;

    // Rémanence de l'image précédente juste après un changement de masque.
    state.ghostAlpha = beat < 0.12 ? 0.3 : 0;
    state.ghostNext = ((phase + 1 / 60) % maskPeriod) / maskPeriod < 0.12;

    state.jx = 0;
    state.jy = 0;
    state.tearY = -1;
    state.tearShift = 0;
    state.invert = false;

    for (const ev of jitters) {
      if (loopT >= ev.start && loopT < ev.start + ev.duration) {
        state.jx += ev.dx * k;
        state.jy += ev.dy * k;
      }
    }
    for (const ev of tears) {
      if (loopT >= ev.start && loopT < ev.start + ev.duration) {
        state.tearY = ev.y * size;
        state.tearShift = ev.shift * k;
      }
    }
    for (const ev of inverts) {
      if (loopT >= ev.start && loopT < ev.start + ev.duration) state.invert = true;
    }
    for (const ev of dims) {
      if (loopT >= ev.start && loopT < ev.start + ev.duration) state.brightness += 0.5;
    }

    // Démagnétisation : l'image tremble juste après chaque changement de masque.
    const degauss = Math.exp(-beat * 9) * Math.sin(beat * 90);
    state.jx += degauss * 22 * k;
    state.jy += degauss * 7 * k;

    return state;
  }

  return {
    state,
    maskChanges,
    maskPeriod,

    update(size, loopT) {
      return sample(loopT, size);
    }
  };
}
