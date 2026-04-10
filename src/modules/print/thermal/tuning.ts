import type { FilterPreset, ThermalTone } from '../../../types';
import type { OperatorSettings } from '../../../types/settings.types';

type PrintQuality = OperatorSettings['printQuality'];

export interface ThermalTuningProfile {
  blackPointShift: number;
  brightnessLift: number;
  contrastDelta: number;
  gammaMultiplier: number;
  grayscaleThreshold: number;
  sharpenDelta: number;
  whitePointShift: number;
  bwThreshold: number;
}

function getBaseThresholds(printQuality: PrintQuality): { bw: number; grayscale: number } {
  switch (printQuality) {
    case 'high':
      return { bw: 120, grayscale: 114 };
    case 'draft':
      return { bw: 126, grayscale: 120 };
    default:
      return { bw: 123, grayscale: 117 };
  }
}

export function resolveThermalTuningProfile(
  filterPreset: FilterPreset = 'original',
  tone: ThermalTone = 'bw',
  printQuality: PrintQuality = 'standard'
): ThermalTuningProfile {
  const baseThresholds = getBaseThresholds(printQuality);

  switch (filterPreset) {
    case 'bright':
      return {
        blackPointShift: -0.02,
        brightnessLift: tone === 'bw' ? 48 : 38,
        contrastDelta: 0.02,
        gammaMultiplier: 0.8,
        grayscaleThreshold: baseThresholds.grayscale - 16,
        sharpenDelta: -0.02,
        whitePointShift: 0.02,
        bwThreshold: baseThresholds.bw - 18,
      };
    case 'film':
      return {
        blackPointShift: 0.018,
        brightnessLift: tone === 'bw' ? -4 : 0,
        contrastDelta: 0.28,
        gammaMultiplier: 1.12,
        grayscaleThreshold: baseThresholds.grayscale + 16,
        sharpenDelta: 0.14,
        whitePointShift: -0.012,
        bwThreshold: baseThresholds.bw + 18,
      };
    case 'glow':
      return {
        blackPointShift: -0.012,
        brightnessLift: tone === 'bw' ? 34 : 26,
        contrastDelta: -0.18,
        gammaMultiplier: 0.84,
        grayscaleThreshold: baseThresholds.grayscale - 12,
        sharpenDelta: -0.12,
        whitePointShift: 0.014,
        bwThreshold: baseThresholds.bw - 10,
      };
    default:
      return {
        blackPointShift: -0.002,
        brightnessLift: tone === 'bw' ? 12 : 10,
        contrastDelta: 0,
        gammaMultiplier: tone === 'grayscale' ? 1.02 : 1,
        grayscaleThreshold: baseThresholds.grayscale,
        sharpenDelta: 0,
        whitePointShift: 0,
        bwThreshold: baseThresholds.bw,
      };
  }
}

export function resolveThermalDitherThreshold(
  filterPreset: FilterPreset = 'original',
  tone: ThermalTone = 'bw',
  printQuality: PrintQuality = 'standard'
): number {
  const profile = resolveThermalTuningProfile(filterPreset, tone, printQuality);
  return tone === 'bw' ? profile.bwThreshold : profile.grayscaleThreshold;
}
