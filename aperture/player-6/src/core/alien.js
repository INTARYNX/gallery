// Alphabet alien : un mot alien est une suite de traits de deux familles.
// 'arc' fait tourner le curseur, 'radial' le déplace en rayon.
//
// Ce module est partagé par le générateur (src/generators/aevum.js) et le
// motif (src/motifs/aevum.js) : le même tunnel, en fond et en forme.

export const ALIEN_ALPHABET = {
  A: [['arc', 2], ['radial', 1], ['arc', -2], ['radial', -1]],
  B: [['radial', 1], ['arc', 3], ['radial', -1], ['arc', -3]],
  C: [['arc', 3]],
  D: [['radial', 1], ['arc', 2], ['radial', -1]],
  E: [['arc', 2], ['radial', 1], ['arc', -1], ['radial', -1]],
  F: [['radial', 1], ['arc', 1], ['radial', -1], ['arc', 1]],
  G: [['arc', 3], ['radial', 1], ['arc', -1]],
  H: [['radial', 1], ['arc', 2], ['radial', -1], ['arc', 1], ['arc', -2]],
  I: [['radial', 1], ['radial', -1]],
  J: [['radial', 1], ['arc', 2]],
  K: [['radial', 1], ['arc', 2], ['arc', -2], ['radial', -1]],
  L: [['radial', -1], ['arc', 2]],
  M: [['radial', 1], ['arc', 1], ['radial', -1], ['arc', 1], ['arc', 1], ['radial', -1]],
  N: [['radial', 1], ['arc', 2], ['radial', -1]],
  O: [['arc', 8]],
  P: [['radial', 1], ['arc', 2], ['radial', -1], ['arc', -2]],
  Q: [['arc', 8], ['radial', 1]],
  R: [['radial', 1], ['arc', 2], ['radial', -1], ['arc', 1]],
  S: [['arc', 2], ['arc', -2], ['arc', 2]],
  T: [['arc', 2], ['radial', 1]],
  U: [['radial', 1], ['arc', 2], ['radial', -1]],
  V: [['radial', 1], ['arc', 1], ['radial', -1]],
  W: [['radial', 1], ['arc', 1], ['radial', -1], ['arc', 1], ['radial', 1], ['arc', 1], ['radial', -1]],
  X: [['arc', 2], ['arc', -4], ['arc', 2]],
  Y: [['radial', 1], ['arc', 1], ['radial', 1]],
  Z: [['arc', 2], ['radial', -1], ['arc', 2]]
};

export const ALIEN_WORDS = [
  'XAR', 'VOTH', 'QIRA', 'NEX', 'KHOR', 'ZYTH', 'ARQEN', 'VEL',
  'IXOR', 'THAQ', 'ZORAN', 'VEXIL', 'KYR', 'ORTH', 'QEX'
];

export const STEP_ANGLE = Math.PI / 12;
export const MAX_LEN = 20;

// Un mot alien devient un chemin polaire : une suite de points (angle,
// rayon). Une rupture marque le passage d'un mot à l'autre : la ligne
// s'interrompt là, comme dans le sketch d'origine.
export function buildPath(word, angle0, radius0, baseRadius, stepRadius) {
  const path = [];
  let angle = angle0;
  let radius = radius0;

  for (const ch of word) {
    const letter = ALIEN_ALPHABET[ch];
    if (!letter) continue;
    for (const stroke of letter) {
      const type = stroke[0];
      const val = stroke[1];
      if (type === 'arc') {
        const dir = val < 0 ? -1 : 1;
        for (let i = 0; i < Math.abs(val); i++) {
          angle += STEP_ANGLE * dir;
          path.push({ a: angle, r: radius, breakAfter: false });
        }
      } else {
        radius = Math.max(radius0 * 0.14, Math.min(baseRadius + stepRadius, radius + stepRadius * val));
        path.push({ a: angle, r: radius, breakAfter: false });
      }
    }
    path.push({ a: angle, r: radius, breakAfter: true });
  }

  return path;
}

// Echantillonne le chemin à la position s, en unités de trait. Renvoie le
// point, et si le segment qui y arrive est rompu.
export function samplePath(path, s) {
  const len = path.length;
  const p = ((s % len) + len) % len;
  const i = Math.floor(p);
  const frac = p - i;
  const cur = path[i];
  const next = path[(i + 1) % len];
  const before = path[(i - 1 + len) % len];
  return {
    a: cur.a + (next.a - cur.a) * frac,
    r: cur.r + (next.r - cur.r) * frac,
    broken: before.breakAfter
  };
}
