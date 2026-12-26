import { createCellRenderer } from './cellRenderer.js';

// Les générateurs et les motifs créent leurs canevas de travail avec
// document.createElement : dans un worker, on leur donne des OffscreenCanvas.
self.document = { createElement: () => new OffscreenCanvas(1, 1) };

let renderer = null;
let token = -1;
// Les messages sont traités dans l'ordre, même quand load() attend un modèle.
let queue = Promise.resolve();

async function handle(msg) {
  if (msg.type === 'init') {
    renderer = createCellRenderer(msg);
  } else if (msg.type === 'load') {
    token = msg.token;
    await renderer.load(msg.seed);
  } else if (msg.token === token) {
    const cells = renderer.render(msg.loopT);
    self.postMessage({ token, slot: msg.slot, cells }, [cells.buffer]);
  }
}

self.onmessage = (event) => {
  queue = queue.then(() => handle(event.data)).catch((error) => {
    self.postMessage({ error: String((error && error.stack) || error) });
  });
};
