// Rotation d'un point 3D autour des axes X, puis Y, puis Z.
// rz vaut 0 par défaut : la rotation Z est alors ignorée, comme dans le code
// d'origine pour la sphère et le tore.

export function rotate3D(x, y, z, rx, ry, rz = 0) {
  let temp = y;
  y = y * Math.cos(rx) - z * Math.sin(rx);
  z = temp * Math.sin(rx) + z * Math.cos(rx);

  temp = x;
  x = x * Math.cos(ry) + z * Math.sin(ry);
  z = -temp * Math.sin(ry) + z * Math.cos(ry);

  if (rz !== 0) {
    temp = x;
    x = x * Math.cos(rz) - y * Math.sin(rz);
    y = temp * Math.sin(rz) + y * Math.cos(rz);
  }

  return [x, y, z];
}
