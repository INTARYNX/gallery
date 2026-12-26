// Aides de couleur. Les palettes sont exprimées en HSL ; withAlpha les rend
// translucides sans passer par un remplacement de chaîne fragile.

const HSL_PATTERN = /^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*(?:,\s*[\d.]+\s*)?\)$/;

export function hsl(hue, saturation, lightness) {
  return 'hsl(' + hue + ', ' + saturation + '%, ' + lightness + '%)';
}

export function white(alpha) {
  return 'rgba(255,255,255,' + alpha + ')';
}

export function grey(level) {
  return 'rgb(' + level + ',' + level + ',' + level + ')';
}

// Découpe une couleur HSL en ses composantes. Renvoie null si la couleur
// n'est pas au format HSL.
export function parseHsl(color) {
  const match = HSL_PATTERN.exec(color);
  if (!match) return null;
  return { h: Number(match[1]), s: Number(match[2]), l: Number(match[3]) };
}

// Couleur HSL en RGB : un generateur a besoin des composantes pour
// construire des degrades et des traces.
export function hslToRgb(color) {
  const parts = parseHsl(color);
  if (!parts) return [255, 255, 255];

  const h = ((((parts.h % 360) + 360) % 360) / 360);
  const s = parts.s / 100;
  const l = parts.l / 100;

  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;

  function channel(t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  return [
    Math.round(channel(h + 1 / 3) * 255),
    Math.round(channel(h) * 255),
    Math.round(channel(h - 1 / 3) * 255)
  ];
}

// Renvoie la couleur avec l'opacité demandée. Une couleur non HSL est
// renvoyée telle quelle : on ne casse jamais une valeur déjà valide.
export function withAlpha(color, alpha) {
  const match = HSL_PATTERN.exec(color);
  if (!match) return color;
  return 'hsla(' + match[1] + ', ' + match[2] + '%, ' + match[3] + '%, ' + alpha + ')';
}
