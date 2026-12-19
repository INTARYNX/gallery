import { parseHsl } from '../core/color.js';

const TAU = Math.PI * 2;

// Points traces le long d'un bras de flamme.
const ARM_STEPS = 40;

// Le masque des metaballes et la distorsion des vagues sont calcules a
// demi-resolution, puis agrandis : le cout par image baisse de quatre fois,
// et le tube triad lisse de toute facon les details fins.
const MASK_SCALE = 0.5;
const WARP_SCALE = 0.5;

// Etendue du degrade de teintes autour de la teinte de la palette : la
// flamme reste dans la famille de la composition au lieu de faire un arc
// en entier.
const HUE_SPREAD = 0.35;

// La flamme est additionnee sur le noir du tube : elle est donc plus
// faible que dans sa version d'origine, ou elle remplissait l'ecran.
const FLAME_GAIN = 0.6;

// Ondes de la distorsion finale : amplitude, frequence, phase et nombre de
// tours par boucle. Les tours sont entiers, donc la boucle se referme.
const WAVES = [
  { amp: 10, freq: 0.025, cycles: 1, cyclesY: 1, phase: 0 },
  { amp: 7, freq: 0.04, cycles: 1, cyclesY: 1, phase: 2 },
  { amp: 5, freq: 0.06, cycles: 1, cyclesY: 2, phase: 5 },
  { amp: 4, freq: 0.09, cycles: 2, cyclesY: 2, phase: 1 }
];

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

// La teinte de base vient de la palette : la flamme est donc de la meme
// famille que le reste de la composition.
function baseHue(palette) {
  const accent = palette ? parseHsl(palette.accent) : null;
  return accent ? accent.h : 0;
}

// Position des bulles a l'instant u de la boucle (u = fraction de boucle).
function bubblePositions(state, u) {
  return state.bubbles.map((b, i) => ({
    x: (0.5 + (b.x - 0.5) * 0.4 + Math.sin(TAU * b.cyclesX * u + b.ph) * b.ax) * state.W,
    y: (0.5 + (b.y - 0.5) * 0.4 + Math.cos(TAU * b.cyclesY * u + b.ph) * b.ay) * state.H,
    rr: Math.min(state.W, state.H) * b.r,
    hue: b.hue,
    cycles: b.cyclesX,
    i
  }));
}

// Bras de flamme, noeuds brillants, etincelles et singularite centrale.
function drawFlame(canvas, state, u, hue) {
  const c = canvas.getContext('2d');
  const { W, H, R, arms, sparks } = state;

  c.clearRect(0, 0, W, H);
  c.globalCompositeOperation = 'lighter';

  const cx = W * 0.5;
  const cy = H * 0.5;

  for (const arm of arms) {
    for (let s = 0; s < ARM_STEPS; s++) {
      const frac = s / ARM_STEPS;

      const ang = arm.baseAngle
        + TAU * arm.turns * u
        + frac * TAU * arm.twist
        + Math.sin(TAU * arm.drift * u + arm.baseAngle) * 0.6;
      const dist = frac * arm.r * R * (0.9 + 0.1 * Math.sin(TAU * arm.drift * u + frac * 5));
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const sr = arm.width * R * (1 - frac * 0.5) * (0.7 + 0.3 * Math.sin(TAU * arm.drift * u + s));

      const h = (hue + arm.hueOffset * HUE_SPREAD + 360 * arm.drift * u + frac * 80 * HUE_SPREAD) % 360;
      const alpha = 0.06 * (1 - frac * 0.5) * FLAME_GAIN;

      const g = c.createRadialGradient(x, y, 0, x, y, sr);
      g.addColorStop(0, `hsla(${h},100%,80%,${alpha})`);
      g.addColorStop(0.4, `hsla(${(h + 30) % 360},100%,55%,${alpha * 0.6})`);
      g.addColorStop(1, `hsla(${(h + 60) % 360},100%,30%,0)`);
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, sr, 0, TAU);
      c.fill();
    }
  }

  // Noeuds brillants le long des bras : l'auto-similarite de la flamme.
  for (let pass = 0; pass < 3; pass++) {
    for (const arm of arms) {
      const frac = pass / 3 + 0.1 + Math.sin(TAU * arm.turns * u + arm.baseAngle) * 0.1;
      const ang = arm.baseAngle + TAU * arm.turns * u + frac * TAU * arm.twist;
      const dist = frac * arm.r * R;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const nr = arm.width * R * 0.55;

      const h = (hue + arm.hueOffset * HUE_SPREAD + 360 * arm.drift * u + pass * 40 * HUE_SPREAD) % 360;
      const g = c.createRadialGradient(x, y, 0, x, y, nr);
      g.addColorStop(0, `hsla(${h},100%,95%,${0.18 * FLAME_GAIN})`);
      g.addColorStop(0.3, `hsla(${h},100%,65%,${0.10 * FLAME_GAIN})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, nr, 0, TAU);
      c.fill();
    }
  }

  // Etincelles.
  for (const sp of sparks) {
    const ang = sp.ang + TAU * sp.cycles * u;
    const dist = sp.dist * R * (0.8 + 0.2 * Math.sin(TAU * sp.cycles * u + sp.phase));
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist;
    const sr = sp.size * Math.min(W, H) * (0.7 + 0.3 * Math.sin(TAU * sp.cycles * u + sp.phase));

    const h = (hue + sp.hue * HUE_SPREAD + 360 * sp.cycles * u) % 360;
    const g = c.createRadialGradient(x, y, 0, x, y, sr);
    g.addColorStop(0, `hsla(${h},100%,95%,${0.22 * FLAME_GAIN})`);
    g.addColorStop(0.5, `hsla(${h},100%,60%,${0.10 * FLAME_GAIN})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, sr, 0, TAU);
    c.fill();
  }

  // Singularite centrale.
  const cg = c.createRadialGradient(cx, cy, 0, cx, cy, R * 0.18);
  const ch = (hue + 360 * state.centerCycles * u) % 360;
  cg.addColorStop(0, `hsla(${ch},100%,98%,${0.35 * FLAME_GAIN})`);
  cg.addColorStop(0.3, `hsla(${ch},100%,70%,${0.15 * FLAME_GAIN})`);
  cg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = cg;
  c.fillRect(cx - R * 0.18, cy - R * 0.18, R * 0.36, R * 0.36);

  c.globalCompositeOperation = 'source-over';
}

// Champ des metaballes : des degradees additifs, puis un seuil qui creuse
// le masque (coeur net, ponts entre les bulles).
function buildMask(canvas, state, positions) {
  const c = canvas.getContext('2d');
  const s = MASK_SCALE;

  c.clearRect(0, 0, canvas.width, canvas.height);
  c.globalCompositeOperation = 'lighter';

  for (const p of positions) {
    const x = p.x * s;
    const y = p.y * s;
    const r = p.rr * 2.4 * s;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.28)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }

  c.globalCompositeOperation = 'source-over';

  const field = c.getImageData(0, 0, canvas.width, canvas.height);
  const fd = field.data;
  const HI = 165, HIS = 22, LO = 95, LOS = 45;
  for (let p = 3; p < fd.length; p += 4) {
    const a = fd[p];
    const core = a < HI ? 0 : a > HI + HIS ? 255 : ((a - HI) / HIS) * 255;
    const bridge = a < LO ? 0 : a > LO + LOS ? 255 : ((a - LO) / LOS) * 255;
    fd[p] = core > bridge ? core : bridge;
  }
  c.putImageData(field, 0, 0);
}

// Bandes d'huile dans une bulle.
function oilFill(c, x, y, rr, hue, shift) {
  const bands = [
    { cx: x - rr * 0.25, cy: y - rr * 0.20, hOff: 0, a: 0.55 },
    { cx: x + rr * 0.15, cy: y - rr * 0.10, hOff: 55, a: 0.45 },
    { cx: x - rr * 0.10, cy: y + rr * 0.25, hOff: 120, a: 0.40 },
    { cx: x + rr * 0.20, cy: y + rr * 0.10, hOff: 190, a: 0.38 },
    { cx: x - rr * 0.05, cy: y - rr * 0.30, hOff: 265, a: 0.35 }
  ];

  c.globalCompositeOperation = 'screen';
  for (const b of bands) {
    const gr = c.createRadialGradient(b.cx, b.cy, 0, b.cx, b.cy, rr * 1.3);
    const h0 = (hue + b.hOff * HUE_SPREAD + shift) % 360;
    gr.addColorStop(0, `hsla(${h0},100%,55%,${b.a * FLAME_GAIN})`);
    gr.addColorStop(0.35, `hsla(${(h0 + 40) % 360},100%,35%,${b.a * 0.7 * FLAME_GAIN})`);
    gr.addColorStop(0.65, `hsla(${(h0 + 90) % 360},100%,55%,${b.a * 0.5 * FLAME_GAIN})`);
    gr.addColorStop(1, `hsla(${h0},100%,35%,0)`);
    c.fillStyle = gr;
    c.fillRect(x - rr * 1.3, y - rr * 1.3, rr * 2.6, rr * 2.6);
  }

  const gs = c.createRadialGradient(x - rr * 0.3, y - rr * 0.35, 0, x - rr * 0.3, y - rr * 0.35, rr * 0.38);
  gs.addColorStop(0, 'rgba(255,255,255,0.20)');
  gs.addColorStop(0.4, 'rgba(255,255,255,0.05)');
  gs.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gs;
  c.fillRect(x - rr, y - rr, rr * 2, rr * 2);

  c.globalCompositeOperation = 'source-over';
}

// Distorsion des vagues : la flamme et les bulles sont composees a
// demi-resolution, deformees pixel par pixel, puis agrandies.
function warpImage(state, u) {
  const WS = Math.max(1, Math.round(state.W * WARP_SCALE));
  const HS = Math.max(1, Math.round(state.H * WARP_SCALE));
  const wctx = state.offs.warp.getContext('2d');

  wctx.clearRect(0, 0, WS, HS);
  wctx.drawImage(state.offs.flame, 0, 0, WS, HS);
  wctx.drawImage(state.offs.oil, 0, 0, WS, HS);

  const src = wctx.getImageData(0, 0, WS, HS);
  const dst = wctx.createImageData(WS, HS);
  const sd = src.data;
  const dd = dst.data;

  for (let y = 0; y < HS; y++) {
    let dxRow = 0;
    for (const w of WAVES) {
      dxRow += w.amp * WARP_SCALE * Math.sin((y / WARP_SCALE) * w.freq + TAU * w.cycles * u + w.phase);
    }
    for (let x = 0; x < WS; x++) {
      let dy = 0;
      for (const w of WAVES) {
        dy += w.amp * WARP_SCALE * Math.cos((x / WARP_SCALE) * w.freq * 0.8 + TAU * w.cyclesY * u + w.phase + 1);
      }

      const fx = x + dxRow;
      const fy = y + dy;
      const x0 = Math.max(0, Math.min(WS - 2, fx | 0));
      const x1 = x0 + 1;
      const y0 = Math.max(0, Math.min(HS - 2, fy | 0));
      const y1 = y0 + 1;
      const tx = fx - x0;
      const ty = fy - y0;

      const di = (y * WS + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const tl = sd[(y0 * WS + x0) * 4 + ch];
        const tr = sd[(y0 * WS + x1) * 4 + ch];
        const bl = sd[(y1 * WS + x0) * 4 + ch];
        const br = sd[(y1 * WS + x1) * 4 + ch];
        dd[di + ch] = (tl * (1 - tx) * (1 - ty) + tr * tx * (1 - ty) + bl * (1 - tx) * ty + br * tx * ty) | 0;
      }
      dd[di + 3] = 255;
    }
  }

  wctx.putImageData(dst, 0, 0);
}

export default {
  id: 'flame',
  label: 'Flamme',

  init(rng, canvas, loopSeconds = 10) {
    const W = canvas.width;
    const H = canvas.height;
    const R = Math.min(W, H) * 0.42;

    const arms = [];
    for (let i = 0; i < 6; i++) {
      arms.push({
        baseAngle: (i / 6) * TAU,
        // Un tour entier par boucle : la flamme est exactement la meme au
        // debut et a la fin de la boucle.
        turns: rng.int(1, 2),
        drift: 1,
        twist: 1.2 + i * 0.3,
        hueOffset: (i / 6) * 360,
        r: 0.28 + (i % 3) * 0.06,
        width: 0.10 + (i % 2) * 0.05
      });
    }

    const sparks = [];
    for (let i = 0; i < 22; i++) {
      sparks.push({
        ang: rng.range(0, TAU),
        dist: 0.05 + rng.range(0, 0.38),
        cycles: rng.int(1, 2),
        size: 0.012 + rng.range(0, 0.03),
        hue: rng.range(0, 360),
        phase: rng.range(0, TAU)
      });
    }

    const bubbles = [];
    for (let i = 0; i < 7; i++) {
      bubbles.push({
        x: rng.next(),
        y: rng.next(),
        r: 0.06 + rng.range(0, 0.07),
        // Une seule traversee par boucle : les bulles glissent lentement
        // au lieu de battre la mesure.
        cyclesX: 1,
        cyclesY: 1,
        ax: 0.18 + rng.range(0, 0.14),
        ay: 0.18 + rng.range(0, 0.14),
        ph: rng.range(0, TAU),
        hue: rng.range(0, 360)
      });
    }

    return {
      W,
      H,
      R,
      arms,
      sparks,
      bubbles,
      loopSeconds,
      centerCycles: rng.int(1, 3),
      offs: {
        flame: makeCanvas(W, H),
        oil: makeCanvas(W, H),
        mask: makeCanvas(W * MASK_SCALE, H * MASK_SCALE),
        warp: makeCanvas(W * WARP_SCALE, H * WARP_SCALE)
      }
    };
  },

  // Zones d'influence : les cellules s'estompent autour des bulles et du
  // centre, comme elles s'estompent autour de la signature du Rorschach.
  zones(state) {
    const zones = [{
      x: state.W * 0.5,
      y: state.H * 0.5,
      radius: Math.min(state.W, state.H) * 0.28
    }];
    for (const p of bubblePositions(state, 0)) {
      zones.push({ x: p.x, y: p.y, radius: p.rr * 2.6 });
    }
    return zones;
  },

  draw(ctx, state, fx, loopT = 0, palette) {
    const u = state.loopSeconds > 0 ? (loopT % state.loopSeconds) / state.loopSeconds : 0;
    const hue = baseHue(palette);

    drawFlame(state.offs.flame, state, u, hue);

    const positions = bubblePositions(state, u);
    buildMask(state.offs.mask, state, positions);

    const oil = state.offs.oil;
    const octx = oil.getContext('2d');
    octx.clearRect(0, 0, state.W, state.H);
    octx.globalCompositeOperation = 'source-over';
    for (const p of positions) {
      const h = (hue + p.hue * HUE_SPREAD + p.i * 45 * HUE_SPREAD + 360 * p.cycles * u) % 360;
      oilFill(octx, p.x, p.y, p.rr, h, p.i * 73 * HUE_SPREAD);
    }
    octx.globalCompositeOperation = 'destination-in';
    octx.drawImage(state.offs.mask, 0, 0, state.W, state.H);
    octx.globalCompositeOperation = 'source-over';

    warpImage(state, u);
    ctx.drawImage(state.offs.warp, 0, 0, state.W, state.H);
  }
};
