// Compositions : découpe le canevas en rectangles, chacun porteur d'un rôle.
//   hero    : sujet principal de la composition
//   support : motif complémentaire
//   breath  : zone de respiration, presque vide

export function generateLayout(width, height, rng) {
  const cells = [];
  const compositionType = rng.int(0, 3);

  if (compositionType === 0) {
    // Règle des tiers : point focal décalé et contre-poids.
    const focalX = width * (rng.chance(0.5) ? 0.33 : 0.66);
    const focalY = height * (rng.chance(0.5) ? 0.33 : 0.66);

    const w = width * rng.range(0.4, 0.6);
    const h = height * rng.range(0.4, 0.6);
    cells.push({ x: focalX - w / 2, y: focalY - h / 2, w, h, role: 'hero' });

    const w2 = width * rng.range(0.25, 0.4);
    const h2 = height * rng.range(0.25, 0.4);
    const offsetX = focalX < width / 2 ? width * 0.75 : width * 0.25;
    const offsetY = focalY < height / 2 ? height * 0.75 : height * 0.25;
    cells.push({ x: offsetX - w2 / 2, y: offsetY - h2 / 2, w: w2, h: h2, role: 'support' });

  } else if (compositionType === 1) {
    // Nombre d'or (0.618).
    const golden = 0.618;

    if (rng.chance(0.5)) {
      const split = width * golden;
      cells.push({ x: 0, y: 0, w: split, h: height, role: 'hero' });

      const splitY = height * rng.range(0.4, 0.6);
      cells.push({ x: split, y: 0, w: width - split, h: splitY, role: 'support' });
      cells.push({ x: split, y: splitY, w: width - split, h: height - splitY, role: 'breath' });
    } else {
      const split = height * golden;
      cells.push({ x: 0, y: 0, w: width, h: split, role: 'hero' });

      const splitX = width * rng.range(0.4, 0.6);
      cells.push({ x: 0, y: split, w: splitX, h: height - split, role: 'support' });
      cells.push({ x: splitX, y: split, w: width - splitX, h: height - split, role: 'breath' });
    }

  } else if (compositionType === 2) {
    // Diagonale dynamique.
    const w1 = width * 0.6;
    const h1 = height * 0.7;
    const w2 = width - w1;
    const h2 = height * 0.5;

    if (rng.chance(0.5)) {
      cells.push({ x: 0, y: height - h1, w: w1, h: h1, role: 'hero' });
      cells.push({ x: w1, y: 0, w: w2, h: h2, role: 'support' });
      cells.push({ x: w1, y: h2, w: w2, h: height - h2, role: 'breath' });
    } else {
      cells.push({ x: width - w1, y: height - h1, w: w1, h: h1, role: 'hero' });
      cells.push({ x: 0, y: 0, w: w2, h: h2, role: 'support' });
      cells.push({ x: 0, y: h2, w: w2, h: height - h2, role: 'breath' });
    }

  } else {
    // Spirale de Fibonacci simplifiée.
    const ratios = [0.55, 0.34, 0.21];
    const x1 = width * ratios[0];
    const y1 = height * ratios[1];

    cells.push({ x: 0, y: 0, w: x1, h: height, role: 'hero' });
    cells.push({ x: x1, y: 0, w: width - x1, h: y1, role: 'support' });
    cells.push({ x: x1, y: y1, w: width - x1, h: height - y1, role: 'breath' });
  }

  return cells;
}
