import { parseHsl } from '../core/color.js';

const TAU = Math.PI * 2;

// Colonnes tordues, en fond, avec une transition en damier.
//
// Le sketch d origine pre-calcule chaque diapositive dans un canevas hors
// ecran, puis la revele par morceaux. Ici c est la meme chose, mais les
// diapositives sont preparees une fois pour toutes : elles sont donc toujours
// les memes, et la boucle se referme.
//
// La transition est un damier : un tirage melange l ordre des cases, et la
// transition avance case par case. Trois diapositives, trois transitions par
// boucle : on revient donc a la diapositive de depart.

const SLIDES = 3;          // diapositives preparees
const PIXEL_SIZE = 30;     // cote d une case du damier, en pixels
const WIPE_PERIOD = 1 / 3; // fraction de boucle entre deux transitions
const WIPE_LENGTH = 0.16;  // duree d une transition, en fraction de boucle
const WIPE_OFFSET = 0.08;  // la premiere transition commence apres ce delai

const SEGMENTS = 24;       // troncons d une colonne
const SIDES = 10;          // faces d une colonne
const PERSPECTIVE = 200;

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function baseHue(palette) {
  const accent = palette ? parseHsl(palette.accent) : null;
  if (accent) return accent.h;
  const primary = palette ? parseHsl(palette.primary) : null;
  return primary ? primary.h : 200;
}

function project3D(x, y, z) {
  const scale = PERSPECTIVE / (PERSPECTIVE + z);
  return { x: x * scale, y: y * scale, scale };
}

// Une colonne : une grille de troncons de cercle, tordue le long de la
// hauteur. Le halo est fait de deux traits superposes : c est moins cher
// qu une ombre portee, et le rendu est le meme.
function drawColumn(ctx, W, H, col, hueBase) {
  for (let i = 0; i < SEGMENTS; i++) {
    const y1 = (i / SEGMENTS) * col.height - col.height / 2;
    const y2 = ((i + 1) / SEGMENTS) * col.height - col.height / 2;
    const twist1 = col.twist + (i / SEGMENTS) * Math.PI * 4;
    const twist2 = col.twist + ((i + 1) / SEGMENTS) * Math.PI * 4;
    const r1 = col.baseRadius * (1 + Math.sin(col.sinPhase + i * 0.3) * 0.3);
    const r2 = col.baseRadius * (1 + Math.sin(col.sinPhase + (i + 1) * 0.3) * 0.3);

    for (let j = 0; j < SIDES; j++) {
      const a1 = (j / SIDES) * TAU + twist1;
      const a2 = ((j + 1) / SIDES) * TAU + twist1;
      const a3 = (j / SIDES) * TAU + twist2;

      const p1 = project3D(col.x + Math.cos(a1) * r1, y1, col.z + Math.sin(a1) * r1);
      const p2 = project3D(col.x + Math.cos(a2) * r1, y1, col.z + Math.sin(a2) * r1);
      const p3 = project3D(col.x + Math.cos(a3) * r2, y2, col.z + Math.sin(a3) * r2);

      const hue = hueBase + col.hueOffset + (i / SEGMENTS) * 180;
      const lightness = Math.min(92, 38 + p1.scale * 45);

      for (const q of [p2, p3]) {
        ctx.beginPath();
        ctx.moveTo(W / 2 + p1.x, H / 2 + p1.y);
        ctx.lineTo(W / 2 + q.x, H / 2 + q.y);

        ctx.strokeStyle = 'hsl(' + hue + ', 100%, ' + lightness + '%)';
        ctx.globalAlpha = 0.04;
        ctx.lineWidth = 3 * p1.scale;
        ctx.stroke();

        ctx.globalAlpha = 0.32;
        ctx.lineWidth = 1 * p1.scale;
        ctx.stroke();
      }
    }
  }
}

// Une diapositive : quelques colonnes, pre-calculees.
function renderSlide(canvas, rng, hueBase) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  ctx.globalCompositeOperation = 'lighter';
  const count = rng.int(3, 5);
  for (let i = 0; i < count; i++) {
    drawColumn(ctx, W, H, {
      x: 0,
      z: 0,
      baseRadius: 40 + i * 20,
      height: H * 0.85,
      twist: rng.range(0, TAU),
      hueOffset: i * 37,
      sinPhase: i * Math.PI / 3
    }, hueBase);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

export default {
  id: 'columns',
  label: 'Colonnes',

  init(rng, canvas, loopSeconds = 10) {
    const W = canvas.width;
    const H = canvas.height;

    // L ordre des cases du damier : melange une fois pour toutes.
    const cols = Math.ceil(W / PIXEL_SIZE);
    const rows = Math.ceil(H / PIXEL_SIZE);
    const order = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        order.push({ x: x * PIXEL_SIZE, y: y * PIXEL_SIZE });
      }
    }
    for (let i = order.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }

    return {
      W,
      H,
      loopSeconds,
      order,
      slides: null,
      mask: makeCanvas(W, H),
      tmp: makeCanvas(W, H),
      slideRng: rng
    };
  },

  // La palette n arrive qu au moment du dessin : les diapositives sont donc
  // preparees au premier appel, et plus jamais changees.
  draw(ctx, state, fx, loopT = 0, palette) {
    if (!state.slides) {
      const hue = baseHue(palette);
      state.slides = [];
      for (let i = 0; i < SLIDES; i++) {
        const slide = makeCanvas(state.W, state.H);
        renderSlide(slide, state.slideRng, hue + i * 47);
        state.slides.push(slide);
      }
    }

    const u = state.loopSeconds > 0 ? (loopT % state.loopSeconds) / state.loopSeconds : 0;

    // Quelle transition, et ou en est-elle ?
    const shifted = (((u - WIPE_OFFSET) % 1) + 1) % 1;
    const k = Math.floor(shifted / WIPE_PERIOD);
    const local = shifted - k * WIPE_PERIOD;
    const from = ((k % SLIDES) + SLIDES) % SLIDES;
    const to = (from + 1) % SLIDES;

    ctx.save();

    // La diapositive respire, un peu.
    const breathe = 1 + Math.sin(TAU * 2 * u) * 0.008;
    ctx.translate(state.W / 2, state.H / 2);
    ctx.scale(breathe, breathe);
    ctx.translate(-state.W / 2, -state.H / 2);

    if (local < WIPE_LENGTH) {
      // Les cases deja revelees montrent la nouvelle diapositive.
      const total = state.order.length;
      const revealed = Math.floor((local / WIPE_LENGTH) * total);

      const mask = state.mask;
      const mctx = mask.getContext('2d');
      mctx.clearRect(0, 0, state.W, state.H);
      mctx.fillStyle = '#fff';
      for (let i = 0; i < revealed; i++) {
        mctx.fillRect(state.order[i].x, state.order[i].y, PIXEL_SIZE, PIXEL_SIZE);
      }

      const tmp = state.tmp;
      const tctx = tmp.getContext('2d');
      tctx.globalCompositeOperation = 'source-over';
      tctx.clearRect(0, 0, state.W, state.H);
      tctx.drawImage(state.slides[to], 0, 0);
      tctx.globalCompositeOperation = 'destination-in';
      tctx.drawImage(mask, 0, 0);
      tctx.globalCompositeOperation = 'source-over';

      ctx.drawImage(state.slides[from], 0, 0);
      ctx.drawImage(tmp, 0, 0);
    } else {
      ctx.drawImage(state.slides[to], 0, 0);
    }

    ctx.restore();
  }
};
