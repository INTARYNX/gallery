// Registre des generateurs.
//
// Un generateur est la source de hasard qui fonde toute la composition :
// il dessine le canevas entier avant les cellules. Le Rorschach n'en est
// qu'un membre : la composition tire son generateur au sort, a chaque
// graine, et d'autres familles de hasard peuvent rejoindre le lot.
//
//   { id, label, init(rng, canvas, loopSeconds), draw(ctx, state, fx, loopT, palette), zones?(state) }
//
// init renvoie l'etat de la composition, redessine a chaque boucle.
// draw recoit cet etat, l'instant dans la boucle et la palette.

const generators = new Map();

export function registerGenerator(generator) {
  if (!generator || typeof generator.id !== 'string' || typeof generator.draw !== 'function') {
    throw new Error('Generateur invalide : il faut au moins un id et une fonction draw');
  }
  if (generators.has(generator.id)) {
    throw new Error('Generateur deja enregistre : ' + generator.id);
  }
  generators.set(generator.id, generator);
}

export function getGenerator(id) {
  const generator = generators.get(id);
  if (!generator) {
    throw new Error('Generateur inconnu : ' + id);
  }
  return generator;
}

export function hasGenerator(id) {
  return generators.has(id);
}

export function listGenerators() {
  return Array.from(generators.values());
}
