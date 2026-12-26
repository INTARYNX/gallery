import grid from './grid.js';
import surface from './surface.js';
import waves from './waves.js';
import diagonals from './diagonals.js';
import spiral from './spiral.js';
import testPattern from './testPattern.js';
import complexWaves from './complexWaves.js';
import plasma from './plasma.js';
import waveSpiral from './waveSpiral.js';
import cube from './cube.js';
import pyramid from './pyramid.js';
import sphere from './sphere.js';
import torus from './torus.js';
import circles from './circles.js';
import zoomRings from './zoomRings.js';
import ectoplasm from './ectoplasm.js';
import corridor from './corridor.js';
import aevum from './aevum.js';
import fern from './fern.js';
import models3d from './models3d.js';

// Tous les motifs disponibles. L'ordre n'a pas d'importance : c'est
// src/config.js qui décide lesquels sont tirés pour chaque rôle.
// Pour ajouter un motif : créer src/motifs/monMotif.js, l'importer ici,
// puis l'ajouter à la liste d'un rôle dans src/config.js.
export const MOTIFS = [
  grid,
  surface,
  waves,
  diagonals,
  spiral,
  testPattern,
  complexWaves,
  plasma,
  waveSpiral,
  cube,
  pyramid,
  sphere,
  torus,
  circles,
  zoomRings,
  ectoplasm,
  corridor,
  aevum,
  fern,
  ...models3d
];
