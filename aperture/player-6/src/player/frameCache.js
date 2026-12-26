import { createCellRenderer } from './cellRenderer.js';

// Cache des images de la boucle. La boucle se rejoue à l'identique : chaque
// image de l'art n'est donc calculée qu'une fois (environ 100 Ko en cellules,
// 30 Mo pour 10 s), puis relue. Le calcul se fait dans des workers, l'affichage
// n'attend jamais. Un appareil lent saute des images au premier passage et
// comble les trous aux suivants.

export const SLOTS_PER_SECOND = 30;

function workerCount() {
  const cores = navigator.hardwareConcurrency || 2;
  return cores >= 8 ? 3 : cores >= 4 ? 2 : 1;
}

export function createFrameCache({ size, cellSize, loopSeconds, getTime }) {
  const total = Math.max(1, Math.round(loopSeconds * SLOTS_PER_SECOND));
  let frames = new Array(total).fill(null);
  let requested = new Uint8Array(total);
  let token = 0;
  let seed = null;
  let filled = 0;
  let cost = 40; // durée moyenne de calcul d'une image, en ms
  let onFirst = null;
  let onFail = null;
  let workers = [];
  let inline = null;
  let inlineTimer = 0;

  const slotTime = (slot) => slot / SLOTS_PER_SECOND;
  const slotAt = (loopT) => Math.floor(loopT * SLOTS_PER_SECOND + 1e-6) % total;

  // Prochaine image utile : la première qui manque, assez loin devant la
  // lecture pour être prête à temps.
  function nextSlot() {
    const lead = filled === 0 ? 0 : 1 + Math.ceil(cost * SLOTS_PER_SECOND / 1000);
    const from = slotAt(getTime()) + lead;
    for (let i = 0; i < total; i++) {
      const slot = (from + i) % total;
      if (!requested[slot]) return slot;
    }
    return -1;
  }

  function store(slot, cells, ms) {
    frames[slot] = cells;
    filled++;
    cost += (ms - cost) * 0.2;
    if (onFirst) {
      const done = onFirst;
      onFirst = null;
      onFail = null;
      done();
    }
  }

  function feed(worker) {
    const slot = nextSlot();
    if (slot < 0) return;
    requested[slot] = 1;
    worker.sentAt = performance.now();
    worker.postMessage({ type: 'render', token, slot, loopT: slotTime(slot) });
  }

  // Repli sans worker : une image à la fois, entre deux affichages.
  function pumpInline() {
    clearTimeout(inlineTimer);
    const mine = token;
    const run = () => {
      if (mine !== token) return;
      const slot = nextSlot();
      if (slot < 0) return;
      requested[slot] = 1;
      const start = performance.now();
      const cells = inline.render(slotTime(slot));
      store(slot, cells, performance.now() - start);
      inlineTimer = setTimeout(run, 4);
    };
    return inline.load(seed).then(run);
  }

  function useInline() {
    if (inline) return;
    workers.forEach((w) => w.terminate());
    workers = [];
    inline = createCellRenderer({ size, cellSize, loopSeconds });
    // Les images demandées aux workers et jamais reçues sont à refaire.
    for (let i = 0; i < total; i++) requested[i] = frames[i] ? 1 : 0;
    if (seed !== null) pumpInline().catch((error) => { if (onFail) onFail(error); });
  }

  function startWorkers() {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return false;
    try {
      // Safari avant 16.4 : OffscreenCanvas sans contexte 2D.
      if (!new OffscreenCanvas(1, 1).getContext('2d')) return false;
      for (let i = 0; i < workerCount(); i++) {
        const worker = new Worker(new URL('./cellWorker.js', import.meta.url), { type: 'module' });
        worker.onmessage = (event) => {
          const msg = event.data;
          if (msg.error) {
            console.warn('aperture worker:', msg.error);
            useInline();
            return;
          }
          if (msg.token !== token) return;
          store(msg.slot, msg.cells, performance.now() - worker.sentAt);
          feed(worker);
        };
        worker.onerror = () => useInline();
        worker.postMessage({ type: 'init', size, cellSize, loopSeconds });
        workers.push(worker);
      }
      return true;
    } catch (error) {
      workers.forEach((w) => w.terminate());
      workers = [];
      return false;
    }
  }

  if (!startWorkers()) useInline();

  return {
    total,
    get filled() { return filled; },
    get cost() { return cost; },
    get mode() { return inline ? 'inline' : workers.length + ' workers'; },

    // Nouvelle graine ; la promesse se résout quand la première image est prête.
    load(nextSeed) {
      seed = nextSeed;
      token++;
      frames = new Array(total).fill(null);
      requested = new Uint8Array(total);
      filled = 0;
      return new Promise((resolve, reject) => {
        onFirst = resolve;
        onFail = reject;
        if (inline) {
          pumpInline().catch(reject);
        } else {
          for (const worker of workers) {
            worker.postMessage({ type: 'load', token, seed });
            feed(worker);
          }
        }
      });
    },

    // Image à afficher : celle de l'instant, sinon la dernière disponible avant.
    at(loopT) {
      const slot = slotAt(loopT);
      for (let i = 0; i < total; i++) {
        const cells = frames[(slot - i + total) % total];
        if (cells) return cells;
      }
      return null;
    }
  };
}
