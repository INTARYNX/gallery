// Cercles concentriques qui respirent avec le zoom de la cellule.
export default {
  id: 'circles',
  label: 'Cercles',

  draw(ctx, cell) {
    ctx.save();
    ctx.scale(cell.zoom, cell.zoom);

    const numCircles = 8;
    const maxR = Math.min(cell.w, cell.h) * 0.4;
    for (let i = 0; i < numCircles; i++) {
      const r = (maxR / numCircles) * (i + 1);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
};
