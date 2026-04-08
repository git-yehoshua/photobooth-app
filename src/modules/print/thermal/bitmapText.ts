import type { ThermalBitmap } from './types';

const FONT: Record<string, readonly string[]> = {
  ' ': ['000', '000', '000', '000', '000'],
  '&': ['010', '101', '010', '101', '011'],
  "'": ['010', '010', '000', '000', '000'],
  ',': ['000', '000', '000', '010', '100'],
  '-': ['000', '000', '111', '000', '000'],
  '.': ['000', '000', '000', '000', '010'],
  '/': ['001', '001', '010', '100', '100'],
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '001', '001', '001'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  ':': ['000', '010', '000', '010', '000'],
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '111'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['101', '111', '111', '111', '101'],
  O: ['111', '101', '101', '101', '111'],
  P: ['111', '101', '111', '100', '100'],
  Q: ['111', '101', '101', '111', '001'],
  R: ['111', '101', '111', '101', '101'],
  S: ['111', '100', '111', '001', '111'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
};

interface DrawBitmapTextOptions {
  color: number;
  scale: number;
  x: number;
  y: number;
}

function drawPixel(target: ThermalBitmap, x: number, y: number, color: number): void {
  if (x < 0 || y < 0 || x >= target.width || y >= target.height) {
    return;
  }

  target.pixels[y * target.width + x] = color;
}

function getGlyph(character: string): readonly string[] {
  return FONT[character] ?? FONT[' '];
}

export function measureBitmapText(text: string, scale: number): number {
  if (!text) {
    return 0;
  }

  const glyphWidth = 3 * scale;
  const spacing = scale;
  return text.length * glyphWidth + Math.max(0, text.length - 1) * spacing;
}

export function drawBitmapText(target: ThermalBitmap, text: string, options: DrawBitmapTextOptions): void {
  const normalizedText = text.toUpperCase();
  const glyphWidth = 3 * options.scale;
  const spacing = options.scale;

  Array.from(normalizedText).forEach((character, characterIndex) => {
    const glyph = getGlyph(character);
    const originX = options.x + characterIndex * (glyphWidth + spacing);

    glyph.forEach((row, rowIndex) => {
      Array.from(row).forEach((bit, columnIndex) => {
        if (bit !== '1') {
          return;
        }

        for (let scaleY = 0; scaleY < options.scale; scaleY += 1) {
          for (let scaleX = 0; scaleX < options.scale; scaleX += 1) {
            drawPixel(
              target,
              originX + columnIndex * options.scale + scaleX,
              options.y + rowIndex * options.scale + scaleY,
              options.color
            );
          }
        }
      });
    });
  });
}

export function pickBitmapTextScale(text: string, maxWidth: number, preferredScale: number): number {
  for (let scale = preferredScale; scale >= 1; scale -= 1) {
    if (measureBitmapText(text, scale) <= maxWidth) {
      return scale;
    }
  }

  return 1;
}

export function measureBitmapTextHeight(scale: number): number {
  return 5 * scale;
}
