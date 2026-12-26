import { createRng } from './rng.js';
import { generatePalette } from './palette.js';
import { generateLayout } from './layout.js';
import { Cell } from './cell.js';
import { getGenerator } from './generatorRegistry.js';
import { GENERATORS, HERO_MODELS, MODEL_SEED_PREFIX, MODEL_SHARE } from '../config.js';

// Une scène = tout l'état d'une composition : palette, générateur de fond,
// zones d'influence et cellules. regenerate() la reconstruit de zéro à partir
// d'une graine ; update() et draw() la font vivre sur une boucle de durée
// fixe, si bien que la même boucle se rejoue à l'identique.

// Modèle 3D du héros, pour les graines qui l'ont demandé (préfixe), sinon null.
// Le tirage utilise son propre flux de hasard, dérivé de la graine : il ne
// consomme rien du flux principal, donc le reste de la composition est celui
// que la même graine donnerait sans modèle.
// Transforme une graine ordinaire en graine « modèle » avec la probabilité
// MODEL_SHARE. u est un tirage uniforme dans [0, 1[. Les graines existantes ne
// passent jamais par ici : seules les graines nouvelles sont concernées.
export function withModelShare(seed, u) {
  return u < MODEL_SHARE ? MODEL_SEED_PREFIX + seed : seed;
}

export function heroModelFor(seed) {
  if (typeof seed !== 'string' || !seed.startsWith(MODEL_SEED_PREFIX)) return null;
  return createRng(seed + '#hero-model').pick(HERO_MODELS);
}

export function createScene(width, height, loopSeconds = 10) {
  const canvas = { width, height };

  const scene = {
    width,
    height,
    loopSeconds,
    seed: null,
    palette: null,
    generator: null,
    generatorState: null,
    zones: [],
    cells: [],

    regenerate(seed) {
      const rng = createRng(seed + '#composition');

      scene.seed = seed;
      scene.palette = generatePalette(rng);

      // Le générateur est tiré au sort : la composition n'a pas toujours la
      // même famille de hasard. Le Rorschach n'en est qu'un membre.
      scene.generator = getGenerator(rng.pick(GENERATORS));
      scene.generatorState = scene.generator.init(rng, canvas, loopSeconds);
      scene.zones = scene.generator.zones
        ? scene.generator.zones(scene.generatorState, canvas)
        : [];
      const heroModel = heroModelFor(seed);
      scene.cells = generateLayout(width, height, rng)
        .map((rect) => new Cell(rect, rect.role, rng, loopSeconds, heroModel));
    },

    // loopT : temps écoulé dans la boucle, en secondes.
    // fx : le générateur propre à l'image (voir createFrameRng).
    update(loopT, fx) {
      for (const cell of scene.cells) {
        cell.update(loopT);
      }
    },

    draw(ctx, fx, loopT = 0) {
      // Le générateur d'abord : c'est la fondation.
      scene.generator.draw(ctx, scene.generatorState, fx, loopT, scene.palette);

      const env = { palette: scene.palette, zones: scene.zones, fx };
      for (const cell of scene.cells) {
        cell.draw(ctx, env);
      }
    }
  };

  return scene;
}
