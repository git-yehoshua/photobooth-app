import type { ThermalBitmap } from './types';

export function floydSteinbergDither(bitmap: ThermalBitmap, threshold = 128): ThermalBitmap {
  const { width, height, pixels } = bitmap;
  const working = Float32Array.from(pixels);
  const out = new Uint8Array(width * height);

  const indexAt = (x: number, y: number) => y * width + x;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = indexAt(x, y);
      const oldValue = working[index];
      const newValue = oldValue < threshold ? 0 : 255;
      out[index] = newValue;

      const error = oldValue - newValue;

      if (x + 1 < width) {
        working[indexAt(x + 1, y)] += (error * 7) / 16;
      }
      if (x - 1 >= 0 && y + 1 < height) {
        working[indexAt(x - 1, y + 1)] += (error * 3) / 16;
      }
      if (y + 1 < height) {
        working[indexAt(x, y + 1)] += (error * 5) / 16;
      }
      if (x + 1 < width && y + 1 < height) {
        working[indexAt(x + 1, y + 1)] += error / 16;
      }
    }
  }

  return {
    width,
    height,
    pixels: out,
  };
}

export function thresholdBitmap(bitmap: ThermalBitmap, threshold = 128): ThermalBitmap {
  const { width, height, pixels } = bitmap;
  const out = new Uint8Array(width * height);

  for (let index = 0; index < pixels.length; index += 1) {
    out[index] = pixels[index] < threshold ? 0 : 255;
  }

  return {
    width,
    height,
    pixels: out,
  };
}
