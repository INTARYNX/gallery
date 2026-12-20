// Signature Rorschach : la forme organique symétrique qui sert de fondation
// à la composition. Elle est entièrement décrite par son objet de signature,
// donc une même graine redonne exactement la même forme.

export function createSignature(rng, canvas, loopSeconds = 10) {
  const minDimension = Math.min(canvas.width, canvas.height);

  // La respiration fait un nombre entier de tours par boucle : la signature
  // est donc exactement la même au début et à la fin de la boucle.
  const animCycles = rng.int(1, 3);

  return {
    x: 0.5,
    y: 0.5,
    // Réduit pour éviter que le flou ne déborde du canevas.
    size: Math.max(minDimension * 0.6, 350),
    // 6 à 10 % : très subtil.
    opacity: rng.range(0.06, 0.1),
    rotation: (rng.chance(0.5) ? 0 : Math.PI / 2) + (rng.next() - 0.5) * 0.3,
    seed: rng.range(0, 1000),
    animPhase: 0,
    animCycles,
    animSpeed: (Math.PI * 2 * animCycles) / loopSeconds
  };
}

// Zones d'influence approximatives du Rorschach : les cellules s'y estompent.
export function computeInfluenceZones(sig, canvas) {
  const zones = [];
  const x = canvas.width * sig.x;
  const y = canvas.height * sig.y;
  const halfSize = sig.size / 2;

  const numSamples = 12;
  for (let i = 0; i < numSamples; i++) {
    const angle = (i / numSamples) * Math.PI * 2;
    const r = halfSize * 0.6;

    zones.push({
      x: x + Math.cos(angle) * r,
      y: y + Math.sin(angle) * r,
      radius: halfSize * 0.4
    });
  }

  return zones;
}

export function drawSignature(ctx, sig, canvas, loopT = 0) {
  const x = canvas.width * sig.x;
  const y = canvas.height * sig.y;

  // Animation lente : la phase découle du temps de boucle, elle n'est pas
  // cumulée image après image.
  sig.animPhase = sig.animSpeed * loopT;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sig.rotation);
  ctx.globalAlpha = sig.opacity;

  // Flou léger pour un effet organique
  ctx.shadowBlur = 6;
  ctx.shadowColor = '#fff';

  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;

  const halfSize = sig.size / 2;
  const numBlobs = 8 + Math.floor(sig.seed % 10);

  // Seule la moitié gauche est construite : la droite sera son miroir.
  const leftPath = new Path2D();

  for (let i = 0; i < numBlobs; i++) {
    const angle = (i / numBlobs) * Math.PI; // 180° seulement

    const breathe = Math.sin(sig.animPhase + i * 0.5) * 0.2;
    const baseRadius = halfSize * (0.25 + Math.sin(sig.seed + i * 2.1) * 0.6) * (1 + breathe);

    const numPoints = 12;
    const points = [];

    for (let j = 0; j <= numPoints; j++) {
      const a = angle + (j / numPoints - 0.5) * Math.PI * 0.6;

      const wobble = Math.sin(sig.animPhase * 2 + j * 0.8 + i) * 0.2;
      const wobble2 = Math.cos(sig.animPhase * 3 + j * 1.2) * 0.15;
      const r = baseRadius * (0.6 + Math.sin(sig.seed * j + i * 1.7) * 0.4 + wobble + wobble2);

      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r + (i - numBlobs / 2) * (sig.size / numBlobs) * 0.9;

      points.push({ x: px, y: py });
    }

    // Forme fermée en courbes de Bézier, pour plus de fluidité
    if (points.length > 0) {
      leftPath.moveTo(points[0].x, points[0].y);
      for (let j = 1; j < points.length; j++) {
        const p0 = points[j - 1];
        const p1 = points[j];
        const cp1x = p0.x + (p1.x - p0.x) * 0.4 + Math.sin(sig.seed + j) * 10;
        const cp1y = p0.y + (p1.y - p0.y) * 0.4 + Math.cos(sig.seed + j) * 10;
        const cp2x = p0.x + (p1.x - p0.x) * 0.6 + Math.cos(sig.seed - j) * 10;
        const cp2y = p0.y + (p1.y - p0.y) * 0.6 + Math.sin(sig.seed - j) * 10;
        leftPath.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p1.x, p1.y);
      }
    }
  }

  // Moitié gauche
  ctx.fill(leftPath);

  // Moitié droite, en miroir
  ctx.save();
  ctx.scale(-1, 1);
  ctx.fill(leftPath);
  ctx.restore();

  // Taches organiques supplémentaires, stables car liées à la graine
  for (let i = 0; i < 6; i++) {
    const blobX = (Math.sin(sig.seed + i * 2.7) * 0.5) * halfSize * 1.2;
    const blobY = (Math.cos(sig.seed + i * 3.1) * 0.5) * sig.size * 0.8;
    const blobSize = 15 + Math.sin(sig.seed * i) * 20 + 20;
    const blobWobble = Math.sin(sig.animPhase + i) * 3;

    for (const mirror of [1, -1]) {
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 2; a += 0.3) {
        const r = blobSize * (0.8 + Math.sin(a * 3 + sig.seed + i) * 0.2) + blobWobble;
        const px = mirror * blobX + Math.cos(a) * r;
        const py = blobY + Math.sin(a) * r;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // Lignes de connexion organiques
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const y = (i - 1.5) * halfSize * 0.5;
    const wave = Math.sin(sig.seed + i + sig.animPhase) * halfSize * 0.4;
    const wave2 = Math.cos(sig.seed - i + sig.animPhase * 3) * halfSize * 0.2;

    ctx.beginPath();
    ctx.moveTo(-halfSize * 0.8, y);
    ctx.bezierCurveTo(
      -halfSize * 0.3, y + wave,
      halfSize * 0.3, y + wave2,
      halfSize * 0.8, y
    );
    ctx.stroke();
  }

  ctx.restore();
}
