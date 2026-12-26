import { createFrameRng } from '../core/rng.js';
import { createScene, heroModelFor } from '../core/scene.js';
import { registerMotif } from '../core/registry.js';
import { registerGenerator } from '../core/generatorRegistry.js';
import { MOTIFS } from '../motifs/index.js';
import { GENERATOR_MODULES } from '../generators/index.js';
import { hasModelData } from '../models/store.js';

// Rend l'art d'un instant de la boucle, réduit en cellules triad (3 octets par
// cellule). C'est tout ce que la couche CRT lit de la scène. Le module tourne
// dans un Web Worker, ou dans la page si les workers ne conviennent pas.

let registered = false;

// Un héros « modèle 3D » (graine m3d-...) a besoin de son nuage de points,
// de 260 Ko à 1 Mo : il n'est chargé que pour les graines qui le demandent.
export async function loadModelFor(seed) {
  const id = heroModelFor(seed);
  if (id && !hasModelData(id)) await import('../models/data/' + id + '.js');
}

export function createCellRenderer({ size, cellSize, loopSeconds }) {
  if (!registered) {
    MOTIFS.forEach(registerMotif);
    GENERATOR_MODULES.forEach(registerGenerator);
    registered = true;
  }
  const res = size / cellSize;
  const area = cellSize * cellSize;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const scene = createScene(size, size, loopSeconds);
  const sums = new Uint32Array(res * 3);

  return {
    async load(seed) {
      await loadModelFor(seed);
      scene.regenerate(seed);
    },

    // Moyenne de chaque bloc, arrondie comme dans triadLayer.reduce().
    render(loopT) {
      const fx = createFrameRng(scene.seed, loopT, loopSeconds);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, size, size);
      scene.update(loopT, fx);
      scene.draw(ctx, fx, loopT);

      const data = ctx.getImageData(0, 0, size, size).data;
      const cells = new Uint8Array(res * res * 3);
      let o = 0;
      for (let cy = 0; cy < res; cy++) {
        sums.fill(0);
        for (let ty = 0; ty < cellSize; ty++) {
          for (let cx = 0, s = 0; cx < res; cx++, s += 3) {
            for (let tx = 0; tx < cellSize; tx++, o += 4) {
              sums[s] += data[o];
              sums[s + 1] += data[o + 1];
              sums[s + 2] += data[o + 2];
            }
          }
        }
        const base = cy * res * 3;
        for (let i = 0; i < res * 3; i++) cells[base + i] = sums[i] / area;
      }
      return cells;
    }
  };
}
