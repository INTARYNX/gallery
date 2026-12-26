import { makeTile, MASK_KINDS } from './triadMask.js';
import { createPhosphor } from './phosphor.js';
import { createInstability } from './instability.js';

// Couche CRT « triad », portée depuis triad.html.
// L'art du générateur est réduit en cellules, chaque cellule est redessinée
// à travers un masque triad (3 géométries en rotation), puis l'image est
// rendue instable : sauts, déchirures, inversion, démagnétisation, roll,
// persistance du phosphore, halo et vignette.

function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

// Géométrie de travail : la taille doit être un multiple de la cellule pour
// que le masque tombe juste, et elle est plafonnée car le coût par image
// croît avec le nombre de pixels.
// Renvoie null si la fenêtre est trop petite pour être découpée.
export function resolveTriadGeometry(displaySize, config, workSize = config.workSize) {
  // Résolution fixe : celle de la vidéo publiée. Le canevas garde toujours le
  // même nombre de cellules (180) ; la page l'ajuste à l'écran en CSS. Sans
  // workSize, ancien comportement : taille de la fenêtre, plafonnée.
  if (workSize) {
    const pitch = config.pitch || 6;
    const size = Math.floor(workSize / pitch) * pitch;
    return size < pitch * 4 ? null : { size, cellSize: pitch };
  }
  const capped = Math.min(config.maxSize, displaySize);
  // La cellule est calculée sur la taille de travail, pas sur la taille affichée :
  // la finesse du masque reste la même quel que soit l'écran.
  const cellSize = Math.max(6, Math.round(capped / config.cellsAcross / 6) * 6);
  const size = Math.floor(capped / cellSize) * cellSize;
  if (size < cellSize * 4) return null;
  return { size, cellSize };
}

// Pour chaque ligne de la tuile, les colonnes qui portent de la lumière.
// Le masque saute ainsi les gaps sans tester chaque pixel.
function activeColumns(tile) {
  const rows = [];
  for (let ty = 0; ty < tile.ps; ty++) {
    const columns = [];
    for (let tx = 0; tx < tile.ps; tx++) {
      const i = ty * tile.ps + tx;
      if (tile.amb[i] !== 0 || tile.sw[i] !== 0) columns.push(tx);
    }
    rows.push(Uint8Array.from(columns));
  }
  return rows;
}

// mask : type de masque au départ (0 grille, 1 delta, 2 slot). Le masque
// change un nombre de fois multiple de 3 par boucle : il revient donc
// exactement sur le masque de départ, et la boucle reste continue.
export function createTriadLayer({ size, cellSize, config, mask = 0, seed = 'aperture', loopSeconds = 10 }) {
  const S = size;
  const ps = cellSize;
  const RES = S / ps;
  const half = ps >> 1;
  const tearHeight = Math.max(1, Math.round(30 * S / 720));

  const tiles = {};
  for (const kind of MASK_KINDS) {
    const tile = makeTile(ps, kind);
    tile.rows = activeColumns(tile);
    tiles[kind] = tile;
  }

  const triad = makeCanvas(S);
  const tctx = triad.getContext('2d');
  const triadImg = tctx.createImageData(S, S);

  const ghost = makeCanvas(S);
  const gctx = ghost.getContext('2d');

  const glowC = makeCanvas(S >> 3);
  const glctx = glowC.getContext('2d');

  const BLANK = new Uint8ClampedArray(S * S * 4);
  for (let i = 3, n = S * S * 4; i < n; i += 4) BLANK[i] = 255;

  const rgb = new Uint8Array(RES * RES * 3);
  const phosphor = createPhosphor(S);
  const instability = createInstability(config, mask, loopSeconds, seed);

  // Réduit l'art en cellules : moyenne de chaque bloc de ps×ps pixels.
  // La moyenne évite le scintillement des traits fins, qu'un simple
  // échantillonnage ferait clignoter d'une image à l'autre.
  function reduce(sourceData) {
    const area = ps * ps;
    for (let cy = 0; cy < RES; cy++) {
      for (let cx = 0; cx < RES; cx++) {
        let r = 0;
        let g = 0;
        let b = 0;
        for (let ty = 0; ty < ps; ty++) {
          let o = ((cy * ps + ty) * S + cx * ps) * 4;
          for (let tx = 0; tx < ps; tx++, o += 4) {
            r += sourceData[o];
            g += sourceData[o + 1];
            b += sourceData[o + 2];
          }
        }
        const i = (cy * RES + cx) * 3;
        rgb[i] = r / area;
        rgb[i + 1] = g / area;
        rgb[i + 2] = b / area;
      }
    }
  }

  // Redessine chaque cellule à travers le masque, avec les instabilités.
  function drawTriads(state) {
    const D = triadImg.data;
    D.set(BLANK);

    const bright = state.brightness * config.gain;
    const inv = state.invert;
    const jx = state.jx | 0;
    const jy = state.jy | 0;
    const tearY = state.tearY;
    const tearShift = state.tearShift | 0;
    const { chan, sw, amb, stagX, stagY, rows } = tiles[state.kind];

    for (let cy = 0; cy < RES; cy++) {
      const py0r = cy * ps + jy;
      if (py0r >= S || py0r + ps + half < 0) continue;
      const inTear = tearY >= 0 && py0r > tearY && py0r < tearY + tearHeight;
      const rowOff = (stagX && (cy & 1)) ? half : 0;

      for (let cx = 0; cx < RES; cx++) {
        const ci = (cy * RES + cx) * 3;
        let r = rgb[ci];
        let g = rgb[ci + 1];
        let b = rgb[ci + 2];
        if (r === 0 && g === 0 && b === 0 && !inv) continue;
        if (inv) {
          r = 255 - r;
          g = 255 - g;
          b = 255 - b;
        }
        r = Math.min(255, r * bright);
        g = Math.min(255, g * bright);
        b = Math.min(255, b * bright);

        let px0 = cx * ps + jx + rowOff;
        const py0 = py0r + ((stagY && (cx & 1)) ? half : 0);
        if (py0 >= S) continue;
        if (inTear) px0 += tearShift;
        if (px0 >= S || px0 + ps < 0) continue;

        // Lignes du bloc qui tombent dans le canevas.
        const tyMin = py0 < 0 ? -py0 : 0;
        const tyMax = py0 + ps > S ? S - py0 : ps;

        for (let ty = tyMin; ty < tyMax; ty++) {
          const columns = rows[ty];
          const tBase = ty * ps;
          const rowBase = (py0 + ty) * S + px0;
          for (let k = 0; k < columns.length; k++) {
            const tx = columns[k];
            const x = px0 + tx;
            if (x < 0 || x >= S) continue;
            const ti = tBase + tx;
            const a = amb[ti];
            const w = sw[ti];
            const o = (rowBase + tx) * 4;
            const c = chan[ti];
            D[o] = c === 0 ? r * (a + w) : r * a;
            D[o + 1] = c === 1 ? g * (a + w) : g * a;
            D[o + 2] = c === 2 ? b * (a + w) : b * a;
          }
        }
      }
    }

    phosphor.apply(D);
    tctx.putImageData(triadImg, 0, 0);
  }

  // Assemble l'image finale sur le canevas visible.
  function compose(ctx, state) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, S, S);

    if (state.ghostAlpha > 0) {
      ctx.globalAlpha = state.ghostAlpha;
      ctx.drawImage(ghost, 0, 0);
      ctx.globalAlpha = 1;
    }

    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(triad, 0, 0);

    // Halo : l'image réduite puis agrandie, ajoutée par-dessus.
    glctx.clearRect(0, 0, glowC.width, glowC.height);
    glctx.drawImage(triad, 0, 0, glowC.width, glowC.height);
    ctx.globalAlpha = config.glow;
    ctx.drawImage(glowC, 0, 0, S, S);
    ctx.globalAlpha = 1;

    // Barre de roll qui descend lentement.
    const rollY = state.roll;
    const barH = S * 0.18;
    const rollGradient = ctx.createLinearGradient(0, rollY - barH, 0, rollY + barH);
    rollGradient.addColorStop(0, 'rgba(255,255,255,0)');
    rollGradient.addColorStop(0.5, 'rgba(255,255,255,0.07)');
    rollGradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rollGradient;
    ctx.fillRect(0, rollY - barH, S, barH * 2);

    ctx.globalCompositeOperation = 'source-over';

    // Vignette du tube.
    const vignette = ctx.createRadialGradient(S / 2, S / 2, S * 0.35, S / 2, S / 2, S * 0.74);
    vignette.addColorStop(0, 'transparent');
    vignette.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, S, S);

    // Mémoire de l'image précédente : elle ne sert que pendant la rémanence qui
    // suit un changement de masque, inutile de la copier le reste du temps.
    if (state.ghostAlpha > 0 || state.ghostNext) {
      gctx.drawImage(ctx.canvas, 0, 0);
    }
  }

  return {
    size: S,
    cellSize: ps,
    cells: RES,
    state: instability.state,

    // sourceCtx : le canevas où l'art vient d'être dessiné.
    // ctx : le canevas visible.
    // fx : le générateur propre à l'image.
    // loopT : instant dans la boucle, en secondes.
    render(sourceCtx, ctx, fx, loopT) {
      const state = instability.update(S, loopT);
      reduce(sourceCtx.getImageData(0, 0, S, S).data);
      drawTriads(state);
      compose(ctx, state);
    },

    // Même rendu, l'art étant déjà réduit en cellules (player/cellRenderer.js).
    renderCells(cells, ctx, loopT) {
      const state = instability.update(S, loopT);
      rgb.set(cells);
      drawTriads(state);
      compose(ctx, state);
    },

    // Nouvelle composition : on repart d'un tube propre, sans traînées.
    reset() {
      phosphor.reset();
      gctx.fillStyle = '#000';
      gctx.fillRect(0, 0, S, S);
    }
  };
}
