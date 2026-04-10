import type { FilterPreset, ThermalTone } from '../../../types';
import type { OperatorSettings } from '../../../types/settings.types';
import type { ThermalBitmap } from './types';
import { resolveThermalTuningProfile } from './tuning';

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
  const tuning = resolveThermalTuningProfile(filterPreset, thermalTone, printQuality);
  const baseBlackPoint = printQuality === 'high' ? 0.025 : printQuality === 'draft' ? 0.055 : 0.04;
  const baseWhitePoint = printQuality === 'high' ? 0.985 : printQuality === 'draft' ? 0.965 : 0.975;
  const blackPoint = percentileValue(histogram, totalPixels, Math.max(0.01, baseBlackPoint + tuning.blackPointShift));
  const whitePoint = percentileValue(histogram, totalPixels, Math.min(0.995, baseWhitePoint + tuning.whitePointShift));

  const baseGamma = printQuality === 'high' ? 0.92 : printQuality === 'draft' ? 1.01 : 0.96;
  const baseContrast = printQuality === 'high' ? 1.14 : printQuality === 'draft' ? 1.0 : 1.08;
  const baseSharpenAmount = printQuality === 'high' ? 0.32 : printQuality === 'draft' ? 0 : 0.18;
  const gamma = baseGamma * tuning.gammaMultiplier;
  const contrast = baseContrast + tuning.contrastDelta;
  const sharpenAmount = Math.max(0, baseSharpenAmount + tuning.sharpenDelta);
  const brightnessLift = tuning.brightnessLift;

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
