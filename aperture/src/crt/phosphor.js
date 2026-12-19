// Persistance du phosphore : chaque canal s'éteint à sa propre vitesse
// (tube P22 : le bleu meurt plus vite que le vert, le vert plus vite que le rouge).
// Un pixel reste donc visible un court instant après avoir disparu, ce qui
// laisse des traînées dès que l'image bouge ou saute.

const KR = 239; // ×/256 : 0.933
const KG = 230; // ×/256 : 0.898
const KB = 222; // ×/256 : 0.867

export function createPhosphor(size) {
  const persist = new Uint8ClampedArray(size * size * 4);

  return {
    // data est l'ImageData du masque, modifié sur place.
    apply(data) {
      for (let i = 0, n = size * size * 4; i < n; i += 4) {
        const pr = (persist[i] * KR) >> 8;
        const pg = (persist[i + 1] * KG) >> 8;
        const pb = (persist[i + 2] * KB) >> 8;
        const r = data[i] > pr ? data[i] : pr;
        const g = data[i + 1] > pg ? data[i + 1] : pg;
        const b = data[i + 2] > pb ? data[i + 2] : pb;
        data[i] = persist[i] = r;
        data[i + 1] = persist[i + 1] = g;
        data[i + 2] = persist[i + 2] = b;
      }
    },

    reset() {
      persist.fill(0);
    }
  };
}
