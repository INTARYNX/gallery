import { withModelShare } from '../core/scene.js';
import { CRT, LOOP_SECONDS } from '../config.js';
import { createTriadLayer, resolveTriadGeometry } from '../crt/triadLayer.js';
import { createTriadLayerGL } from '../crt/triadLayerGL.js';
import { createFrameCache } from './frameCache.js';

// Lecture dans la page. La scène, lourde, est calculée dans des workers et mise
// en cache (frameCache.js) ; la page n'exécute que la couche CRT. La résolution
// est toujours celle de la vidéo publiée : la changer changerait la composition.
//
//   ?seed=maGraine  fixe la composition
//   ?loop=10        durée de la boucle, en secondes
//   ?mask=1         masque triad de départ (0 grille, 1 delta, 2 slot)
//   ?work=720       résolution de travail forcée
//   ?readonly=1     un toucher ne change pas la composition
//   ?gpu=0          couche CRT sur le processeur (diagnostic)
const params = new URLSearchParams(window.location.search);
const loopSeconds = Math.max(1, Number(params.get('loop')) || LOOP_SECONDS);
const mask = Math.max(0, Math.min(2, Number(params.get('mask')) || 0));
const { size, cellSize } = resolveTriadGeometry(0, CRT, Number(params.get('work')) || CRT.workSize || 1080)
  || resolveTriadGeometry(0, CRT, 1080);

// Écrans à 90 Hz et plus : 60 images par seconde suffisent.
const MIN_FRAME_MS = 1000 / 60 - 3;

let canvas = document.getElementById('canvas');
canvas.width = size;
canvas.height = size;

let seed = null;
let playing = false;
let loopStart = performance.now();
let lastFrame = 0;
let layer = null;
let gpu = false;

function loopTime(now = performance.now()) {
  return playing ? (Math.max(0, now - loopStart) / 1000) % loopSeconds : 0;
}

function createCpuLayer() {
  const ctx = canvas.getContext('2d');
  let crt = null;
  return {
    load(next) {
      crt = createTriadLayer({ size, cellSize, config: CRT, mask, seed: next, loopSeconds });
    },
    render(cells, loopT) { crt.renderCells(cells, ctx, loopT); }
  };
}

function createLayer() {
  gpu = false;
  if (params.get('gpu') !== '0') {
    // failIfMajorPerformanceCaveat : un WebGL émulé serait plus lent que le CPU.
    const gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, failIfMajorPerformanceCaveat: true
    });
    if (gl) {
      try {
        const made = createTriadLayerGL({ gl, size, cellSize, config: CRT, mask, loopSeconds });
        gpu = true;
        return made;
      } catch (error) {
        console.warn('aperture: WebGL indisponible,', error);
        // Un canevas qui a servi au WebGL ne donne plus de contexte 2D.
        const fresh = canvas.cloneNode(false);
        canvas.replaceWith(fresh);
        canvas = fresh;
      }
    }
  }
  return createCpuLayer();
}

layer = createLayer();

// Mobile : le système peut reprendre la carte graphique à un onglet.
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  layer = null;
});
canvas.addEventListener('webglcontextrestored', () => {
  layer = createLayer();
  if (seed !== null) layer.load(seed);
});

const cache = createFrameCache({ size, cellSize, loopSeconds, getTime: loopTime });

async function regenerate(next) {
  seed = next;
  playing = false; // l'image en place reste affichée jusqu'à la première nouvelle

  // La graine reste dans l'URL : recharger la page rejoue la même composition.
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('seed', seed);
    window.history.replaceState(null, '', url);
  } catch (error) {
    // En ouverture locale (file://), le navigateur refuse : sans importance.
  }
  window.dispatchEvent(new CustomEvent('aperture:seed', { detail: seed }));

  await cache.load(next);
  if (seed !== next) return;
  if (layer) layer.load(next);
  loopStart = performance.now();
  lastFrame = 0;
  playing = true;
}

function animate(now) {
  requestAnimationFrame(animate);
  if (!playing || !layer || now - lastFrame < MIN_FRAME_MS) return;
  const ticks = lastFrame ? Math.max(1, Math.min(30, Math.round((now - lastFrame) * 60 / 1000))) : 1;
  lastFrame = now;
  const loopT = loopTime(now);
  const cells = cache.at(loopT);
  if (cells) layer.render(cells, loopT, ticks);
}

const randomSeed = () => withModelShare(Math.floor(Math.random() * 0xffffffff).toString(36), Math.random());

if (!params.has('readonly')) {
  document.addEventListener('click', (event) => {
    if (event.target === canvas) regenerate(randomSeed());
  });
}

requestAnimationFrame(animate);
await regenerate(params.get('seed') || randomSeed());

// Accès pratique depuis la page de la galerie ou la console.
window.aperture = {
  regenerate,
  workSize: size,
  get status() {
    return { gpu, cache: cache.mode, filled: cache.filled, total: cache.total, msPerFrame: Math.round(cache.cost) };
  }
};
