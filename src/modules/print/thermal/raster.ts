import type { ThermalBitmap } from './types';

const GS = 0x1d;

function concatUint8Arrays(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const merged = new Uint8Array(total);

  let offset = 0;
  for (const part of parts) {
    merged.set(part, offset);
    offset += part.length;
  }

  return merged;
}

export function encodeEscPosRaster(bitmap: ThermalBitmap): Uint8Array {
  const { width, height, pixels } = bitmap;
  const bytesPerRow = Math.ceil(width / 8);
  const imageData = new Uint8Array(bytesPerRow * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sourceIndex = y * width + x;
      const isBlack = pixels[sourceIndex] < 128;
      if (!isBlack) {
        continue;
      }

      const targetIndex = y * bytesPerRow + (x >> 3);
      imageData[targetIndex] |= 0x80 >> (x & 7);
    }
  }

  const header = new Uint8Array([
    GS,
    0x76,
    0x30,
    0x00,
    bytesPerRow & 0xff,
    (bytesPerRow >> 8) & 0xff,
    height & 0xff,
    (height >> 8) & 0xff,
  ]);

  return concatUint8Arrays([header, imageData]);
}

export function concatRasterCommands(commands: Uint8Array[]): Uint8Array {
  return concatUint8Arrays(commands);
}
