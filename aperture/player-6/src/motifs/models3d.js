import { drawSolid } from '../models/solid.js';

// Héros « modèles 3D » : six objets, chacun un nuage de points en rotation sur
// un plateau tournant (voir src/models/solid.js).
//
// Ils ne sont JAMAIS dans ROLE_MOTIFS : l'ajouter à la liste des héros
// changerait le tirage de toutes les graines existantes, donc l'aspect des
// pièces déjà publiées. Ils sont choisis uniquement pour les graines qui
// commencent par MODEL_SEED_PREFIX (src/config.js), voir scene.js.

const MODELS = [
  ['viaduct', 'Viaduc romain'],
  ['temple', 'Temple romain en ruine'],
  ['colosseum', 'Colisée'],
  ['skull', 'Crâne humain'],
  ['apeSkull', 'Crâne de singe'],
  ['alienSkull', "Crâne d'alien"]
];

export default MODELS.map(([id, label]) => ({
  id,
  label,
  draw(ctx, cell, env) {
    drawSolid(ctx, cell, env, id);
  }
}));
