// Plasma pixelisé : chaque carré de 8 px prend une couleur calculée.
export default {
  id: 'plasma',
  label: 'Plasma',

  draw(ctx, cell) {
    const pixelSize = 8;
    const cols = Math.floor(cell.w / pixelSize);
    const rows = Math.floor(cell.h / pixelSize);

    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = -cell.w / 2 + i * pixelSize;
        const y = -cell.h / 2 + j * pixelSize;

        const v1 = Math.sin(i * 0.1 + cell.phase);
        const v2 = Math.cos(j * 0.1 + cell.phase);
        const v3 = Math.sin((i + j) * 0.05 + cell.phase);

        const r = Math.floor((Math.sin(v1 + cell.phase) * 0.5 + 0.5) * 255);
        const g = Math.floor((Math.cos(v2 + cell.phase) * 0.5 + 0.5) * 255);
        const b = Math.floor((Math.sin(v3 + cell.phase) * 0.5 + 0.5) * 255);

        ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
        ctx.fillRect(x, y, pixelSize, pixelSize);
      }
    }
  }
};
