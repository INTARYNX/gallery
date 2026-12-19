import { hslToRgb, parseHsl } from '../core/color.js';

const TAU = Math.PI * 2;

// Nombre de lumieres, et longueur de leur trace.
const NUM = 60;
const SEG = 40;
const TRAIL_LEN = 32;
// Pas de la trace, en secondes. La trace est calculee et non memorisee :
// chaque point est la position du passe, donc la boucle se referme.
const TRAIL_STEP = 1 / 15;

// Les lumieres sont dessinees a demi-resolution puis agrandies : le bord
// devient doux, comme le flou de la version d'origine, et le cout baisse.
const LIGHT_SCALE = 0.5;

// Plaques de bruit pretes, tirees par la graine : le grain change d'une
// image a l'autre sans que l'image cesse d'etre reproductible.
const GRAIN_TILES = 4;

// Cosinus et sinus des 40 segments d'une lumiere, calcules une fois.
const SEG_COS = new Float64Array(SEG + 1);
const SEG_SIN = new Float64Array(SEG + 1);
for (let i = 0; i <= SEG; i++) {
  const a = (i / SEG) * TAU;
  SEG_COS[i] = Math.cos(a);
  SEG_SIN[i] = Math.sin(a);
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

// Plaque de bruit gris, tiree par la graine.
function makeNoise(rng, width, height) {
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(canvas.width, canvas.height);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = 128 + ((rng.next() - 0.5) * 12 | 0);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

// Position d'une lumiere a l'instant time, en secondes dans la boucle.
// La lumiere est sur une rose : elle glisse le long de la courbe, avec un
// rayon, une rotation et une derive qui respirent une fois par boucle.
function lightAt(state, circle, time) {
  const u = (((time / state.loopSeconds) % 1) + 1) % 1;
  const k = state.k;
  const norm = circle.norm;

  const angle = circle.baseAngle + 0.35 * Math.sin(TAU * circle.swayCycles * u + circle.swayPhase);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const rose = Math.exp(cosA) - 2 * Math.cos(4 * angle);

  const lx = Math.sin(norm * Math.PI * 5 + TAU * u + circle.phase);
  const ly = Math.sin(norm * Math.PI * 8 + TAU * u + circle.phase);

  const scale = (120 + 50 * Math.sin(TAU * u + circle.swayPhase) + 15 * Math.sin(TAU * u + circle.index * 0.2)) * k;
  const rot = 0.18 * Math.sin(TAU * u + circle.index * 0.1);
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);

  const x = cosA * rose * scale + lx * 40 * k + Math.sin(TAU * u + circle.index * 0.6) * 12 * k;
  const y = sinA * rose * scale + ly * 40 * k + Math.cos(TAU * u + circle.index * 0.4) * 12 * k;

  return {
    x: state.W / 2 + x * cr - y * sr,
    y: state.H / 2 + x * sr + y * cr
      + Math.sin(TAU * u) * 30 * k
      + Math.sin(TAU * u + circle.index) * 15 * k,
    r: (circle.rBase
      + 8 * Math.sin(norm * Math.PI * 3 + TAU * u + circle.rPhase)
      + 4 * Math.sin(TAU * u + circle.index * 0.5)) * k
  };
}

// Opacite d'une lumiere : elle palpite, et le scintillement vient du
// generateur de l'image, donc il est reproductible.
function lightOpacity(state, circle, time, fx) {
  const u = (((time / state.loopSeconds) % 1) + 1) % 1;

  let flicker = 1;
  if (fx.next() > 0.95) flicker = 0.75 + fx.next() * 0.15;

  const shimmer = (0.93 + 0.07 * Math.sin(TAU * u + circle.index * 2.3))
    * (0.95 + 0.05 * Math.sin(TAU * 2 * u + circle.index * 1.7));
  const pulse = (0.6 + 0.4 * Math.sin(TAU * u + circle.phase))
    * (0.85 + 0.15 * Math.sin(TAU * 3 * u + circle.index * 0.8));

  return circle.baseOpacity * pulse * shimmer * flicker;
}

// Rayon d'un segment de la lumiere : la forme ondule, et elle se gonfle
// la ou deux lumieres se touchent.
function wobbleRadius(state, circle, radius, segment, time, overlaps) {
  const u = (((time / state.loopSeconds) % 1) + 1) % 1;
  const angle = (segment / SEG) * TAU;
  const w = circle.wobble;

  let wobble = 1
    + Math.sin(angle * 3 + w[0] + TAU * u) * 0.025
    + Math.sin(angle * 7 + w[1] + TAU * u) * 0.015
    + Math.sin(angle * 13 + w[2] + TAU * u) * 0.01;

  for (let k = 0; k < overlaps.length; k++) {
    const o = overlaps[k];
    const ad = angle - o.dirAngle;
    const cosAD = Math.cos(ad);
    if (cosAD > 0) wobble += cosAD * o.strength * (1 + 0.3 * Math.sin(angle * 5 + TAU * u));
    wobble -= Math.abs(Math.sin(ad)) * o.strength * 0.1;
  }

  return radius * wobble;
}

// La trace : une suite de segments entre la position d'il y a un pas et
// celle d'il y a deux pas, avec un tremblement.
function drawTrail(dc, state, circle, current, time, fx) {
  const u = (((time / state.loopSeconds) % 1) + 1) % 1;
  const idx = circle.index;
  const cs = current.rgb;

  dc.lineWidth = (3 + Math.sin(TAU * u + idx) * 1.2) * state.k;

  let previous = lightAt(state, circle, time);
  for (let i = 1; i < TRAIL_LEN; i++) {
    const point = lightAt(state, circle, time - i * TRAIL_STEP);
    const age = 1 - i / TRAIL_LEN;

    const alphaPulse = 0.7 + 0.3 * Math.sin(TAU * u + i * 0.5 + idx * 0.3);
    dc.globalAlpha = 0.95 * age * current.opacity * alphaPulse;

    const s1 = 6 * Math.sin(TAU * 3 * u + i * 1.2 + idx * 0.7);
    const s2 = 4 * Math.sin(TAU * 5 * u + i * 0.8 + idx * 1.1);
    const s3 = 3 * Math.sin(TAU * 9 * u + i * 2.1);
    const shk1 = (s1 + s2) * fx.next() + s3;
    const shk2 = (5 * Math.cos(TAU * 5 * u + i * 1.3 + idx * 0.5) + s3) * fx.next();

    const hueShift = Math.sin(TAU * u + i * 0.15 + idx * 0.4);
    const rc = Math.min(255, current.rgb[0] + hueShift * 30) | 0;
    const gc = Math.min(255, current.rgb[1] + hueShift * 20) | 0;
    const bc = Math.min(255, current.rgb[2] - hueShift * 25) | 0;

    dc.strokeStyle = 'rgb(' + rc + ',' + gc + ',' + bc + ')';
    dc.beginPath();
    dc.moveTo(previous.x + shk1, previous.y + shk2);
    dc.lineTo(point.x + shk1 * 0.7, point.y + shk2 * 0.7);
    dc.stroke();

    previous = point;
  }

  dc.globalAlpha = 1;
}

// La lumiere : un disque au contour ondule, plus trois braises a l'interieur.
function drawLight(dc, state, circle, current, time, fx, overlaps) {
  const u = (((time / state.loopSeconds) % 1) + 1) % 1;
  const idx = circle.index;
  const cs = current.rgb.join(',');

  const grad = dc.createRadialGradient(current.x, current.y, 0, current.x, current.y, current.r * 1.15);
  grad.addColorStop(0, 'rgba(' + cs + ',' + current.opacity + ')');
  grad.addColorStop(0.85, 'rgba(' + cs + ',' + current.opacity + ')');
  grad.addColorStop(1, 'rgba(' + cs + ',0)');

  dc.beginPath();
  const r0 = wobbleRadius(state, circle, current.r, 0, time, overlaps);
  dc.moveTo(current.x + SEG_COS[0] * r0, current.y + SEG_SIN[0] * r0);
  for (let i = 1; i <= SEG; i++) {
    const rd = wobbleRadius(state, circle, current.r, i, time, overlaps);
    dc.lineTo(current.x + SEG_COS[i] * rd, current.y + SEG_SIN[i] * rd);
  }
  dc.closePath();
  dc.fillStyle = grad;
  dc.fill();

  for (let s = 0; s < 3; s++) {
    const angle = Math.sin(TAU * 2 * u + idx * 1.7 + s * 2.1) * Math.PI * 2;
    const dist = current.r * (0.15 + 0.35 * (0.5 + 0.5 * Math.sin(TAU * 3 * u + s * 3.3 + idx)));
    const sx = current.x + Math.cos(angle) * dist;
    const sy = current.y + Math.sin(angle) * dist;
    const sr = current.r * (0.15 + 0.12 * Math.sin(TAU * 4 * u + s * 1.9 + idx * 0.8));

    let sparkAlpha = current.opacity
      * (0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(TAU * 6 * u + s * 2.7 + idx * 1.3), 3));
    if (fx.next() > 0.85) sparkAlpha *= 0.4 + fx.next() * 0.4;

    const ig = dc.createRadialGradient(sx, sy, 0, sx, sy, sr);
    ig.addColorStop(0, 'rgba(255,255,255,' + sparkAlpha * 0.6 + ')');
    ig.addColorStop(0.4, 'rgba(' + cs + ',' + sparkAlpha * 0.4 + ')');
    ig.addColorStop(1, 'rgba(' + cs + ',0)');
    dc.beginPath();
    dc.arc(sx, sy, sr, 0, TAU);
    dc.fillStyle = ig;
    dc.fill();
  }
}

// Quand deux lumieres se touchent, un spectre rouge et bleu apparait entre
// elles : c'est l'aberration chromatique.
function drawAberration(dc, state, lights, pairs) {
  for (let k = 0; k < pairs.length; k++) {
    const pair = pairs[k];
    const a = lights[pair.a];
    const b = lights[pair.b];
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const sz = Math.min(a.r, b.r) * pair.strength * 1.5;

    dc.globalAlpha = pair.strength * 0.15 * (a.opacity + b.opacity);
    dc.beginPath();
    dc.arc(mx - pair.dx * 0.05, my - pair.dy * 0.05, sz, 0, TAU);
    dc.fillStyle = 'rgba(255,80,60,0.5)';
    dc.fill();

    dc.beginPath();
    dc.arc(mx + pair.dx * 0.05, my + pair.dy * 0.05, sz, 0, TAU);
    dc.fillStyle = 'rgba(60,200,255,0.4)';
    dc.fill();
  }
  dc.globalAlpha = 1;
}

export default {
  id: 'lights',
  label: 'Lumieres',

  init(rng, canvas, loopSeconds = 10) {
    const W = canvas.width;
    const H = canvas.height;
    const k = W / 720;

    const circles = [];
    for (let i = 0; i < NUM; i++) {
      const norm = i / NUM;
      const wobble = [];
      for (let w = 0; w < 8; w++) wobble.push(rng.range(0, TAU));

      circles.push({
        index: i,
        norm,
        // Chaque lumiere a son propre point sur la rose.
        baseAngle: norm * Math.PI * 12,
        swayPhase: rng.range(0, TAU),
        swayCycles: 1,
        rBase: 20 + rng.range(0, 15),
        rPhase: rng.range(0, TAU),
        baseOpacity: rng.range(0.16, 0.55),
        phase: rng.range(0, TAU),
        // La couleur vient de la palette : lumiere 0, 1 ou 2.
        colorIndex: rng.int(0, 2),
        wobble
      });
    }

    const grain = [];
    for (let i = 0; i < GRAIN_TILES; i++) {
      grain.push(makeNoise(rng, Math.round(W * 0.5), Math.round(H * 0.5)));
    }

    return {
      W,
      H,
      k,
      loopSeconds,
      circles,
      grain,
      offs: {
        light: makeCanvas(W * LIGHT_SCALE, H * LIGHT_SCALE)
      }
    };
  },

  // Zones d'influence : les cellules s'estompent autour des lumieres.
  zones(state) {
    const zones = [];
    for (const circle of state.circles) {
      const p = lightAt(state, circle, 0);
      zones.push({ x: p.x, y: p.y, radius: p.r * 2.4 });
    }
    return zones;
  },

  draw(ctx, state, fx, loopT = 0, palette) {
    const { W, H } = state;

    // Les trois couleurs de la palette, en RGB.
    const paletteRgb = [
      hslToRgb(palette.primary),
      hslToRgb(palette.secondary),
      hslToRgb(palette.accent)
    ];
    const accent = parseHsl(palette.accent);
    const hue = accent ? accent.h : 0;

    // Position et opacite des lumieres a cet instant.
    const lights = [];
    for (const circle of state.circles) {
      const p = lightAt(state, circle, loopT);
      p.opacity = lightOpacity(state, circle, loopT, fx);
      p.rgb = paletteRgb[circle.colorIndex];
      lights.push(p);
    }

    // Rencontres : les lumieres qui se touchent se gonflent l'une l'autre.
    const overlaps = state.circles.map(() => []);
    const pairs = [];
    for (let i = 0; i < lights.length; i++) {
      for (let j = i + 1; j < lights.length; j++) {
        const a = lights[i];
        const b = lights[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const overlap = (a.r + b.r) - dist;
        if (overlap > 0 && dist > 1) {
          const strength = (overlap / (a.r + b.r)) * 0.12;
          const dirAngle = Math.atan2(dy, dx);
          overlaps[i].push({ strength, dirAngle });
          overlaps[j].push({ strength, dirAngle: dirAngle + Math.PI });
          pairs.push({ a: i, b: j, dx, dy, strength: overlap / (a.r + b.r) });
        }
      }
    }

    // Couche des lumieres, a demi-resolution.
    const light = state.offs.light;
    const lctx = light.getContext('2d');
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, light.width, light.height);
    lctx.scale(LIGHT_SCALE, LIGHT_SCALE);
    lctx.globalCompositeOperation = 'screen';

    for (let i = 0; i < state.circles.length; i++) {
      drawTrail(lctx, state, state.circles[i], lights[i], loopT, fx);
    }
    for (let i = 0; i < state.circles.length; i++) {
      drawLight(lctx, state, state.circles[i], lights[i], loopT, fx, overlaps[i]);
    }
    drawAberration(lctx, state, lights, pairs);

    lctx.globalCompositeOperation = 'source-over';

    // Fond : le noir bleute de la version d'origine, teinte par la palette.
    ctx.fillStyle = 'hsl(' + hue + ', 45%, 4%)';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Halo ambiant.
    const amb = ctx.createRadialGradient(W * 0.3, H * 0.15, 0, W * 0.3, H * 0.15, W * 0.4);
    amb.addColorStop(0, 'hsla(' + hue + ', 70%, 45%, 0.06)');
    amb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = amb;
    ctx.fillRect(0, 0, W, H);

    // Les lumieres, agrandies : le bord devient doux.
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(light, 0, 0, W, H);
    ctx.restore();

    // Grain : une plaque change toutes les quatre images.
    const tile = state.grain[Math.floor(loopT * 60) % state.grain.length];
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.04;
    ctx.drawImage(tile, 0, 0, W, H);
    ctx.restore();
  }
};
