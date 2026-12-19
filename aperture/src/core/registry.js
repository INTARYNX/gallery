// Registre des motifs. Chaque motif est un objet :
//   { id, label, init?(cell, rng), draw(ctx, cell, env) }
// draw dessine autour de l'origine, qui est le centre de la cellule.
// env contient { palette, zones, fx } : la palette courante, les zones
// d'influence du Rorschach et le générateur aléatoire d'animation.

const motifs = new Map();

export function registerMotif(motif) {
  if (!motif || typeof motif.id !== 'string' || typeof motif.draw !== 'function') {
    throw new Error('Motif invalide : il faut au moins un id et une fonction draw');
  }
  if (motifs.has(motif.id)) {
    throw new Error('Motif déjà enregistré : ' + motif.id);
  }
  motifs.set(motif.id, motif);
}

export function getMotif(id) {
  const motif = motifs.get(id);
  if (!motif) {
    throw new Error('Motif inconnu : ' + id);
  }
  return motif;
}

export function hasMotif(id) {
  return motifs.has(id);
}

export function listMotifs() {
  return Array.from(motifs.values());
}
