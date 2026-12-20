// Spirale d'Archimède qui tourne avec la phase de la cellule.
export default {
  id: 'spiral',
  label: 'Spirale',

  draw(ctx, cell) {
    ctx.save();
    ctx.scale(cell.zoom, cell.zoom);

    const turns = 5;
    const maxR = Math.min(cell.w, cell.h) * 0.4;

    ctx.beginPath();
    for (let a = 0; a < turns * Math.PI * 2; a += 0.1) {
      const r = (a / (turns * Math.PI * 2)) * maxR;
      const x = Math.cos(a + cell.phase) * r;
      const y = Math.sin(a + cell.phase) * r;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.restore();
  }
};
