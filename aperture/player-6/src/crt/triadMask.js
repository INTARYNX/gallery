// Tuiles de masque triad, portées depuis triad.html.
// Chaque tuile décrit un bloc de ps×ps pixels : quel canal colorer (chan),
// avec quelle intensité (sw) et quelle part d'ambiance (amb).
// chan vaut -1 dans les gaps, qui restent noirs.

export const APERTURE_GRILLE = 0;
export const DELTA_SHADOW_MASK = 1;
export const SLOT_MASK = 2;

export const MASK_KINDS = [APERTURE_GRILLE, DELTA_SHADOW_MASK, SLOT_MASK];
export const MASK_LABELS = ['Aperture grille', 'Delta shadow mask', 'Slot mask'];

export function makeTile(ps, kind) {
  const chan = new Int8Array(ps * ps).fill(-1);
  const sw = new Float32Array(ps * ps);
  const amb = new Float32Array(ps * ps);
  const third = ps / 3;

  if (kind === DELTA_SHADOW_MASK) {
    // Pastilles pleines à bord net : cœur plat, chute rapide sur le bord.
    const dots = [[0.25, 0.27, 0], [0.75, 0.27, 1], [0.5, 0.77, 2]];
    const rad = ps * 0.27;
    const rim = 0.82; // au-delà : transition de bord
    for (let y = 0; y < ps; y++) {
      for (let x = 0; x < ps; x++) {
        const i = y * ps + x;
        let best = 0;
        let bc = -1;
        for (const [dx, dy, c] of dots) {
          const ddx = (x + 0.5) - dx * ps;
          const ddy = (y + 0.5) - dy * ps;
          const d = Math.sqrt(ddx * ddx + ddy * ddy) / rad;
          if (d < 1) {
            const w = d < rim ? 1 : (1 - d) / (1 - rim);
            if (w > best) {
              best = w;
              bc = c;
            }
          }
        }
        chan[i] = bc;
        sw[i] = best;
      }
    }
    return { ps, chan, sw, amb, stagX: true, stagY: false };
  }

  if (kind === APERTURE_GRILLE) {
    // Bandes continues pleine hauteur, gaps noirs francs.
    const g = 0.13;
    const e = 0.07;
    for (let y = 0; y < ps; y++) {
      for (let x = 0; x < ps; x++) {
        const i = y * ps + x;
        const s = Math.min(2, (x / third) | 0);
        const u = (x + 0.5) / third - s;
        if (u < g || u > 1 - g) continue;
        let w = 1;
        if (u < g + e) w = (u - g) / e;
        else if (u > 1 - g - e) w = (1 - g - u) / e;
        chan[i] = s;
        sw[i] = w;
        amb[i] = 0.22;
      }
    }
    return { ps, chan, sw, amb, stagX: false, stagY: false };
  }

  // Slot mask : pilules verticales, colonnes décalées d'un demi-slot.
  const g = 0.10;
  const e = 0.06;
  const vg = 0.07;
  const vEdge = 0.18;
  for (let y = 0; y < ps; y++) {
    const yn = (y + 0.5) / ps;
    if (yn < vg || yn > 1 - vg) continue;
    const ya = (yn - vg) / (1 - 2 * vg);
    let vy = 1;
    if (ya < vEdge) vy = Math.sin(ya / vEdge * Math.PI / 2);
    else if (ya > 1 - vEdge) vy = Math.sin((1 - ya) / vEdge * Math.PI / 2);
    for (let x = 0; x < ps; x++) {
      const i = y * ps + x;
      const s = Math.min(2, (x / third) | 0);
      const u = (x + 0.5) / third - s;
      if (u < g || u > 1 - g) continue;
      let hx = 1;
      if (u < g + e) hx = (u - g) / e;
      else if (u > 1 - g - e) hx = (1 - g - u) / e;
      chan[i] = s;
      sw[i] = hx * vy;
      amb[i] = 0.18 * vy;
    }
  }
  return { ps, chan, sw, amb, stagX: false, stagY: true };
}
