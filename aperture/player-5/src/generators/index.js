import rorschach from './rorschach.js';
import flame from './flame.js';
import lights from './lights.js';
import aevum from './aevum.js';
import columns from './columns.js';

// Tous les generateurs disponibles. Pour en ajouter un : creer
// src/generators/monGenerateur.js, l'importer ici, puis l'ajouter a la
// liste des generateurs dans src/config.js.

export const GENERATOR_MODULES = [
  rorschach,
  flame,
  lights,
  aevum,
  columns
];
