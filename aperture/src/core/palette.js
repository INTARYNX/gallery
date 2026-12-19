import { hsl } from './color.js';

// Cinq familles de palettes, tirées au sort à chaque composition.
// Chaque palette expose primary, secondary, accent, dark et son type.
export function generatePalette(rng) {
  const paletteType = rng.int(0, 4);
  const baseHue = rng.range(0, 360);

  switch (paletteType) {
    case 0: // Monochromatique
      return {
        primary: hsl(baseHue, 70, 60),
        secondary: hsl(baseHue, 50, 40),
        accent: hsl(baseHue, 90, 80),
        dark: hsl(baseHue, 30, 20),
        type: 'mono'
      };

    case 1: { // Complémentaire
      const complement = (baseHue + 180) % 360;
      return {
        primary: hsl(baseHue, 70, 60),
        secondary: hsl(complement, 70, 60),
        accent: hsl(baseHue, 90, 80),
        dark: hsl(baseHue, 40, 25),
        type: 'complement'
      };
    }

    case 2: // Analogue
      return {
        primary: hsl(baseHue, 70, 60),
        secondary: hsl((baseHue + 30) % 360, 70, 60),
        accent: hsl((baseHue - 30 + 360) % 360, 70, 60),
        dark: hsl(baseHue, 40, 25),
        type: 'analog'
      };

    case 3: // Triadique
      return {
        primary: hsl(baseHue, 70, 60),
        secondary: hsl((baseHue + 120) % 360, 70, 60),
        accent: hsl((baseHue + 240) % 360, 70, 60),
        dark: hsl(baseHue, 40, 25),
        type: 'triadic'
      };

    default: // Noir et blanc avec accent coloré
      return {
        primary: hsl(0, 0, 90),
        secondary: hsl(0, 0, 60),
        accent: hsl(baseHue, 80, 60),
        dark: hsl(0, 0, 15),
        type: 'bw'
      };
  }
}
