import { createFrameRng } from './core/rng.js';
import { createScene } from './core/scene.js';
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

// Avec la couche CRT, l'art est rendu dans un canevas de travail plus petit,
// puis agrandi en CSS : le masque travaille pixel par pixel, donc à plein
// écran le coût par image deviendrait trop lourd.
const geometry = CRT.enabled ? resolveTriadGeometry(displaySize, CRT) : null;
const size = geometry ? geometry.size : displaySize;
canvas.width = size;
canvas.height = size;

const scene = createScene(size, size, loopSeconds);

// Source : l'art est dessiné ici, la couche CRT le lit puis le rend instable.
let sourceCtx = null;
if (geometry) {
  const source = document.createElement('canvas');
  source.width = size;
  source.height = size;
  // willReadFrequently : le canevas reste en mémoire vive, la lecture par
  // image de la couche CRT ne force pas de copie depuis la carte graphique.
  sourceCtx = source.getContext('2d', { willReadFrequently: true });
}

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
  return Math.floor(Math.random() * 0xffffffff).toString(36);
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

// ?seed=maGraine fixe la composition ; sans paramètre, elle est tirée au sort.
regenerate(params.get('seed') || randomSeed());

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

function animate() {
  advance(wallTime());
  requestAnimationFrame(animate);
}

function step() {
  // Le mode piloté suit l'horloge murale : la vidéo enregistrée est donc
  // en temps réel, et la boucle se referme sur elle-même.
  advance(drive > 0 ? wallTime() : manualTime());
}

if (!MANUAL) {
  animate();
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
  scene,
  regenerate,
  // Dessine une image et rend la main : c'est ce qu'appelle l'outil de capture.
  step,
  debug: { sourceCtx, getCrt: () => crtLayer, loopSeconds, getLoopCount: () => loopCount }
};

// En mode manuel piloté : l'animation avance au rythme demandé, sans
// dépendre de requestAnimationFrame, qui est gelé en navigateur headless.
if (MANUAL && drive > 0) {
  setInterval(step, 1000 / drive);
}
