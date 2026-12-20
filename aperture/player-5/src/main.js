import { createFrameRng } from './core/rng.js';
import { createScene, heroModelFor, withModelShare } from './core/scene.js';
import { hasModelData } from './models/store.js';
import { drawScanlines, drawNoise } from './core/postfx.js';
import { registerMotif } from './core/registry.js';
import { registerGenerator } from './core/generatorRegistry.js';
import { MOTIFS } from './motifs/index.js';
import { GENERATOR_MODULES } from './generators/index.js';
import { CRT, LOOP_SECONDS } from './config.js';
import { createTriadLayer, resolveTriadGeometry } from './crt/triadLayer.js';

// Point d'entrée : met en place le canevas, la boucle d'animation et les
// interactions. Toute la logique de composition vit dans src/core et src/motifs,
// la couche CRT dans src/crt.
//
// L'animation est une boucle : elle dure LOOP_SECONDS secondes et se rejoue
// ensuite à l'identique. Chaque image est une fonction pure du temps de
// boucle, la fin et le début se rejoignent donc exactement.

MOTIFS.forEach(registerMotif);
GENERATOR_MODULES.forEach(registerGenerator);

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// Paramètres de la page.
//   ?seed=maGraine  fixe la composition
//   ?loop=10        durée de la boucle, en secondes
//   ?mask=1         masque triad de départ (0 grille, 1 delta, 2 slot)
//   ?manual=1       la boucle ne démarre pas : un outil pilote les images
//   ?fps=30         pas d'une image en mode manuel
//   ?drive=30       en mode manuel, l'animation avance à 30 images par seconde
//   ?preroll=100    images de pré-roll (avant la capture, pour la rémanence)
const params = new URLSearchParams(window.location.search);
const MANUAL = params.has('manual');
const READONLY = params.has('readonly');
const drive = Number(params.get('drive'));
const loopSeconds = Math.max(1, Number(params.get('loop')) || LOOP_SECONDS);
const fps = Math.max(1, Number(params.get('fps')) || 60);
const dt = 1 / fps;
const startMask = Math.max(0, Math.min(2, Number(params.get('mask')) || 0));
const prerollFrames = Math.max(0, Number(params.get('preroll')) || 30);

// Canevas carré : il prend la plus petite dimension de la fenêtre.
const displaySize = Math.min(window.innerWidth, window.innerHeight);

// Avec la couche CRT, l'art est rendu dans un canevas de travail, puis ajusté
// à l'écran en CSS. Cette résolution est celle de la vidéo publiée (1080 px,
// 180 cellules par côté) : la page montre alors le même masque que la vidéo,
// quelle que soit la taille de la fenêtre. Le masque travaille pixel par
// pixel : si l'appareil ne tient pas la cadence, la page redescend d'un cran
// (CRT.fallbackSizes) au lieu de saccader.
//   ?work=720  résolution de travail forcée, sans repli automatique
// En mode manuel (outils de capture), la taille suit la fenêtre, comme avant.
const workOverride = Number(params.get('work')) || undefined;
const fixedWork = MANUAL ? undefined : (workOverride || CRT.workSize);
const adaptive = !MANUAL && !workOverride && !!CRT.workSize && CRT.enabled;
const fallbackSizes = (CRT.fallbackSizes || []).slice();

let geometry = null;
let size = displaySize;
let scene = null;
// Source : l'art est dessiné ici, la couche CRT le lit puis le rend instable.
let sourceCtx = null;

// Installe le canevas, la scène et la source pour une résolution de travail.
function configure(workSize) {
  geometry = CRT.enabled ? resolveTriadGeometry(displaySize, CRT, workSize) : null;
  size = geometry ? geometry.size : displaySize;
  canvas.width = size;
  canvas.height = size;
  scene = createScene(size, size, loopSeconds);
  sourceCtx = null;
  if (geometry) {
    const source = document.createElement('canvas');
    source.width = size;
    source.height = size;
    // willReadFrequently : le canevas reste en mémoire vive, la lecture par
    // image de la couche CRT ne force pas de copie depuis la carte graphique.
    sourceCtx = source.getContext('2d', { willReadFrequently: true });
  }
}

configure(fixedWork);

let seed = null;
let crtLayer = null;

// Horloge de boucle.
let frameIndex = 0;
let loopStart = performance.now();

// Compteur de tours de boucle. Un outil d'enregistrement s'en sert pour
// démarrer sa capture exactement sur une bascule : la vidéo commence alors
// au début d'une boucle et se termine au début de la suivante.
let loopCount = 0;
let lastLoopT = 0;

// Nouvelle graine à chaque toucher. Ce tirage n'a pas besoin d'être
// reproductible : c'est lui qui choisit la composition suivante.
function randomSeed() {
  return withModelShare(Math.floor(Math.random() * 0xffffffff).toString(36), Math.random());
}

// La rémanence du phosphore a besoin d'un peu d'historique : on rend les
// dernières images de la boucle avant de démarrer, pour que la première
// image affichée soit déjà dans le régime établi, comme si la boucle
// tournait depuis toujours.
const PREROLL = 30;

function preroll() {
  if (!crtLayer) return;
  const count = prerollFrames;
  for (let i = 0; i < count; i++) {
    renderFrame(loopSeconds - (count - i) * dt);
  }
}

function regenerate(newSeed) {
  seed = newSeed;
  scene.regenerate(seed);
  if (geometry) {
    crtLayer = createTriadLayer({
      size: geometry.size,
      cellSize: geometry.cellSize,
      config: CRT,
      mask: startMask,
      seed,
      loopSeconds
    });
  }

  preroll();
  frameIndex = 0;
  loopStart = performance.now();

  // La graine reste dans l'URL : recharger la page rejoue la même composition.
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('seed', seed);
    window.history.replaceState(null, '', url);
  } catch (error) {
    // En ouverture locale (file://), le navigateur refuse : sans importance.
  }

  // Previent l'interface (la galerie) de la graine affichee.
  try {
    window.dispatchEvent(new CustomEvent('aperture:seed', { detail: seed }));
  } catch (error) {
    // CustomEvent absent (environnement de test minimal) : sans importance.
  }
}

// Un héros « modèle 3D » (graine m3d-...) a besoin de son nuage de points,
// de 260 Ko à 1 Mo : il n'est chargé que pour les graines qui le demandent.
async function loadModelFor(wanted) {
  const id = heroModelFor(wanted);
  if (id && !hasModelData(id)) await import('./models/data/' + id + '.js');
}

// ?seed=maGraine fixe la composition ; sans paramètre, elle est tirée au sort.
const firstSeed = params.get('seed') || randomSeed();
await loadModelFor(firstSeed);
regenerate(firstSeed);

// Dessine l'image de la boucle située à l'instant loopT.
function renderFrame(loopT) {
  const fx = createFrameRng(seed, loopT, loopSeconds);
  if (crtLayer) {
    sourceCtx.fillStyle = '#000';
    sourceCtx.fillRect(0, 0, size, size);
    scene.update(loopT, fx);
    scene.draw(sourceCtx, fx, loopT);
    crtLayer.render(sourceCtx, ctx, fx, loopT);
  } else {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, size, size);
    scene.update(loopT, fx);
    scene.draw(ctx, fx, loopT);
    drawScanlines(ctx, size, size);
    drawNoise(ctx, size, size, fx);
  }
}

// En mode manuel, chaque appel avance d'un pas fixe : la capture est donc
// déterministe. Sinon l'horloge suit le temps réel.
function manualTime() {
  const t = (frameIndex * dt) % loopSeconds;
  frameIndex++;
  return t;
}

function wallTime() {
  return ((performance.now() - loopStart) / 1000) % loopSeconds;
}

// Une image de la boucle, en comptant les bascules.
function advance(loopT) {
  if (loopT < lastLoopT) loopCount++;
  lastLoopT = loopT;
  renderFrame(loopT);
}

// Surveillance de la cadence : après un temps de chauffe, la médiane de
// l'intervalle entre deux images dit si l'appareil suit. Trop lent : on
// descend d'un cran et on recompose avec la même graine.
const SLOW_MS = 40;      // médiane au-delà : moins de 25 images par seconde
const WARMUP_FRAMES = 6; // images ignorées après chaque (re)construction
const SAMPLE_FRAMES = 20;
const SAMPLE_MIN_FRAMES = 6;  // décision anticipée si l'appareil est très lent...
const SAMPLE_MAX_MS = 3000;   // ...après ce temps d'observation
const HIDDEN_GAP_MS = 1000;   // au-delà : onglet masqué, pas une cadence
let lastStamp = 0;
let intervals = [];
let sampleStart = 0;
let warmup = WARMUP_FRAMES;

function watchSpeed(now) {
  const gap = now - lastStamp;
  lastStamp = now;
  if (!adaptive || fallbackSizes.length === 0) return;
  // Onglet masqué (rAF suspendu) : ce n'est pas la cadence.
  if (!(gap > 0) || gap > HIDDEN_GAP_MS) return;
  if (warmup > 0) {
    warmup--;
    return;
  }
  if (intervals.length === 0) sampleStart = now;
  intervals.push(gap);
  const enough = intervals.length >= SAMPLE_FRAMES
    || (intervals.length >= SAMPLE_MIN_FRAMES && now - sampleStart >= SAMPLE_MAX_MS);
  if (!enough) return;
  intervals.sort((a, b) => a - b);
  const median = intervals[intervals.length >> 1];
  intervals = [];
  if (median <= SLOW_MS) return;
  configure(fallbackSizes.shift());
  regenerate(seed);
  warmup = WARMUP_FRAMES;
}

function animate(now) {
  advance(wallTime());
  watchSpeed(now);
  requestAnimationFrame(animate);
}

function step() {
  // Le mode piloté suit l'horloge murale : la vidéo enregistrée est donc
  // en temps réel, et la boucle se referme sur elle-même.
  advance(drive > 0 ? wallTime() : manualTime());
}

if (!MANUAL) {
  animate(performance.now());
}

function handleTap(event) {
  event.preventDefault();
  regenerate(randomSeed());
}

if (!READONLY) {
  canvas.addEventListener('click', handleTap);
  canvas.addEventListener('touchstart', handleTap);
}

// Accès pratique depuis la console ou un script de capture.
window.aperture = {
  get scene() { return scene; },
  // Pour une graine « modèle 3D » dont les données ne sont pas encore là,
  // la nouvelle pièce s'affiche dès qu'elles sont chargées.
  regenerate(next) {
    const id = heroModelFor(next);
    if (id && !hasModelData(id)) loadModelFor(next).then(() => regenerate(next));
    else regenerate(next);
  },
  // Résolution de travail actuelle (peut baisser si l'appareil est lent).
  get workSize() { return size; },
  // Dessine une image et rend la main : c'est ce qu'appelle l'outil de capture.
  step,
  debug: { get sourceCtx() { return sourceCtx; }, getCrt: () => crtLayer, loopSeconds, getLoopCount: () => loopCount }
};

// En mode manuel piloté : l'animation avance au rythme demandé, sans
// dépendre de requestAnimationFrame, qui est gelé en navigateur headless.
if (MANUAL && drive > 0) {
  setInterval(step, 1000 / drive);
}
