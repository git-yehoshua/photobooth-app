import type { LayoutType } from '../types';

export interface LayoutMeta {
  label: string;
  requiredSelections: number;
  minimumShotsToFinishEarly: number;
  previewFrames: number;
}

export const LAYOUT_CONFIGS: Record<LayoutType, LayoutMeta> = {
  classic: {
    label: 'Classic',
    requiredSelections: 4,
    minimumShotsToFinishEarly: 4,
    previewFrames: 4,
  },
  duo: {
    label: 'Duo',
    requiredSelections: 2,
    minimumShotsToFinishEarly: 2,
    previewFrames: 2,
  },
  solo: {
    label: 'Solo',
    requiredSelections: 1,
    minimumShotsToFinishEarly: 1,
    previewFrames: 1,
  },
  grid: {
    label: 'Grid',
    requiredSelections: 4,
    minimumShotsToFinishEarly: 4,
    previewFrames: 4,
  },
  wide: {
    label: 'Wide',
    requiredSelections: 3,
    minimumShotsToFinishEarly: 3,
    previewFrames: 3,
  },
};
