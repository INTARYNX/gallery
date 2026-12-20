// Onde sinusoïdale simple, tracée avec la couleur de la cellule.
export default {
  id: 'waves',
  label: 'Ondes',

  draw(ctx, cell) {
    const amplitude = 20;
    const frequency = 0.1;

    ctx.beginPath();
    for (let x = -cell.w / 2; x < cell.w / 2; x += 2) {
      const y = Math.sin(x * frequency + cell.phase) * amplitude;
      if (x === -cell.w / 2) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
};
