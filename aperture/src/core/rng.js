// Générateur pseudo-aléatoire déterministe (mulberry32).
// Une même graine redonne exactement la même composition, image après image.

const UINT32 = 0x100000000;

// Transforme une graine (texte ou nombre) en entier 32 bits bien mélangé.
export function hashSeed(input) {
  const text = String(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

export function createRng(seed) {
  let state = hashSeed(seed);

  // Flottant uniforme dans [0, 1).
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32;
  };

  return {
    next,
    range: (min, max) => min + next() * (max - min),
    // Entier dans [min, max], bornes incluses.
    int: (min, max) => Math.floor(min + next() * (max - min + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (probability) => next() < probability
  };
}

// Générateur propre à une image de la boucle.
// Le numéro de tranche est pris modulo la durée de la boucle : la même
// tranche rend donc toujours la même image, boucle après boucle. C'est ce
// qui rend la boucle reproductible, image par image.
export function createFrameRng(seed, loopT, loopSeconds, slotsPerSecond = 60) {
  const total = Math.max(1, Math.round(loopSeconds * slotsPerSecond));
  // La marge absorbe les arrondis : 4.2 et 14.2 % 10 (4.19999...) sont le meme
  // instant et doivent donner le meme tirage.
  let slot = Math.floor(loopT * slotsPerSecond + 1e-6);
  slot = ((slot % total) + total) % total;
  return createRng(seed + '#f' + slot);
}
