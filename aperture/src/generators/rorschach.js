import { createSignature, drawSignature, computeInfluenceZones } from '../core/signature.js';

// Le Rorschach, premier des generateurs : la forme organique symetrique
// qui fonde la composition. Le dessin est celui de core/signature.js, le
// code est simplement adapte au contrat des generateurs : un etat, tire
// a la construction, et un dessin qui recoit cet etat.

export default {
  id: 'rorschach',
  label: 'Rorschach',

  init(rng, canvas, loopSeconds = 10) {
    const signature = createSignature(rng, canvas, loopSeconds);
    return {
      canvas,
      signature,
      zones: computeInfluenceZones(signature, canvas)
    };
  },

  // Zones d'influence : les cellules s'estompent autour de la signature.
  zones(state) {
    return state.zones;
  },

  draw(ctx, state, fx, loopT = 0, palette) {
    drawSignature(ctx, state.signature, state.canvas, loopT);
  }
};
