import type { FilterPreset, ThermalTone } from '../../../types';
import type { OperatorSettings } from '../../../types/settings.types';
import type { ThermalBitmap } from './types';

type PrintQuality = OperatorSettings['printQuality'];

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function buildHistogram(pixels: Uint8Array): Uint32Array {
  const histogram = new Uint32Array(256);

  pixels.forEach((pixel) => {
    histogram[pixel] += 1;
  });

  return histogram;
}

function percentileValue(histogram: Uint32Array, total: number, percentile: number): number {
  const target = Math.max(0, Math.min(total - 1, Math.floor(total * percentile)));
  let cumulative = 0;

  for (let index = 0; index < histogram.length; index += 1) {
    cumulative += histogram[index];
    if (cumulative > target) {
      return index;
    }
  }

  return histogram.length - 1;
}

function remapLevels(
  value: number,
  blackPoint: number,
  whitePoint: number,
  gamma: number,
  contrast: number
): number {
  const safeRange = Math.max(8, whitePoint - blackPoint);
  const normalized = Math.max(0, Math.min(1, (value - blackPoint) / safeRange));
  const contrastAdjusted = Math.max(0, Math.min(1, (normalized - 0.5) * contrast + 0.5));
  const gammaAdjusted = Math.pow(contrastAdjusted, gamma);
  return gammaAdjusted * 255;
}

export function optimizeThermalPhoto(
  bitmap: ThermalBitmap,
  printQuality: PrintQuality = 'standard',
  filterPreset: FilterPreset = 'original',
  thermalTone: ThermalTone = 'bw'
): ThermalBitmap {
  const { width, height, pixels } = bitmap;
  if (pixels.length === 0) {
    return bitmap;
  }

  const histogram = buildHistogram(pixels);
  const totalPixels = pixels.length;
  const baseBlackPoint = printQuality === 'high' ? 0.05 : 0.07;
  const baseWhitePoint = printQuality === 'high' ? 0.975 : 0.955;
  const blackPointShift = filterPreset === 'film' ? -0.01 : filterPreset === 'bright' ? 0.015 : 0;
  const whitePointShift = filterPreset === 'bright' || filterPreset === 'glow' ? 0.015 : 0;
  const blackPoint = percentileValue(histogram, totalPixels, Math.max(0.01, baseBlackPoint + blackPointShift));
  const whitePoint = percentileValue(histogram, totalPixels, Math.min(0.995, baseWhitePoint + whitePointShift));

  const baseGamma = printQuality === 'high' ? 0.88 : printQuality === 'draft' ? 0.98 : 0.92;
  const baseContrast = printQuality === 'high' ? 1.26 : printQuality === 'draft' ? 1.06 : 1.16;
  const baseSharpenAmount = printQuality === 'high' ? 0.32 : printQuality === 'draft' ? 0 : 0.18;
  const gamma =
    filterPreset === 'bright' || filterPreset === 'glow'
      ? baseGamma * 0.92
      : filterPreset === 'film'
        ? baseGamma * 0.96
        : thermalTone === 'grayscale'
          ? baseGamma * 1.02
          : baseGamma;
  const contrast =
    filterPreset === 'film'
      ? baseContrast + 0.18
      : filterPreset === 'bright'
        ? baseContrast + 0.04
        : filterPreset === 'glow'
          ? baseContrast - 0.08
          : baseContrast;
  const sharpenAmount =
    filterPreset === 'film'
      ? baseSharpenAmount + 0.1
      : filterPreset === 'glow'
        ? Math.max(0, baseSharpenAmount - 0.08)
        : baseSharpenAmount;
  const brightnessLift =
    filterPreset === 'bright' ? 16 : filterPreset === 'glow' ? 10 : filterPreset === 'film' ? -6 : 0;

  const leveled = new Float32Array(pixels.length);
  for (let index = 0; index < pixels.length; index += 1) {
    leveled[index] = remapLevels(pixels[index], blackPoint, whitePoint, gamma, contrast) + brightnessLift;
  }

  if (sharpenAmount <= 0) {
    return {
      width,
      height,
      pixels: Uint8Array.from(leveled, clampByte),
    };
  }

  const sharpened = new Uint8Array(pixels.length);
  const indexAt = (x: number, y: number) => y * width + x;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = indexAt(x, y);
      const current = leveled[index];
      const left = leveled[indexAt(Math.max(0, x - 1), y)];
      const right = leveled[indexAt(Math.min(width - 1, x + 1), y)];
      const up = leveled[indexAt(x, Math.max(0, y - 1))];
      const down = leveled[indexAt(x, Math.min(height - 1, y + 1))];
      const neighborhoodAverage = (current + left + right + up + down) / 5;
      const boosted = current + (current - neighborhoodAverage) * sharpenAmount;
      sharpened[index] = clampByte(boosted);
    }
  }

  return {
    width,
    height,
    pixels: sharpened,
  };
}
