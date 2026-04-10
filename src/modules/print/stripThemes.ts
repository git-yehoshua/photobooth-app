import type { FilterPreset, FramePreset } from '../../types';

export interface StripTheme {
  key: 'classic' | 'signature' | 'film';
  previewBackgroundColor: string;
  previewCellBorderColor: string;
  previewCellBorderWidth: number;
  previewFooterColor: string;
  previewHeaderColor: string;
  previewPerforationColor?: string;
  previewRailColor?: string;
  previewTextColor: string;
  thermalBackground: number;
  thermalBottomPadding: number;
  thermalCellBorderColor: number;
  thermalCellBorderWidth: number;
  thermalFooterHeight: number;
  thermalGap: number;
  thermalHeaderColor: number;
  thermalHeaderHeight: number;
  thermalOuterPadding: number;
  thermalPerforationColor?: number;
  thermalRailColor?: number;
  thermalRailWidth: number;
  thermalTextColor: number;
}

export const STRIP_STYLE_OPTIONS = [
  { framePreset: 'white', labelKey: 'finalize.styles.classic' },
  { framePreset: 'minimal', labelKey: 'finalize.styles.signature' },
  { framePreset: 'black', labelKey: 'finalize.styles.film' },
] as const satisfies readonly { framePreset: FramePreset; labelKey: string }[];

const CLASSIC_THEME: StripTheme = {
  key: 'classic',
  previewBackgroundColor: '#FCFCFD',
  previewCellBorderColor: 'rgba(15,23,42,0.08)',
  previewCellBorderWidth: 1,
  previewFooterColor: '#FCFCFD',
  previewHeaderColor: '#FCFCFD',
  previewTextColor: '#111827',
  thermalBackground: 255,
  thermalBottomPadding: 8,
  thermalCellBorderColor: 255,
  thermalCellBorderWidth: 0,
  thermalFooterHeight: 64,
  thermalGap: 6,
  thermalHeaderColor: 255,
  thermalHeaderHeight: 4,
  thermalOuterPadding: 4,
  thermalRailWidth: 0,
  thermalTextColor: 0,
};

const SIGNATURE_THEME: StripTheme = {
  key: 'signature',
  previewBackgroundColor: '#FEFEFE',
  previewCellBorderColor: 'rgba(17,24,39,0.12)',
  previewCellBorderWidth: 1,
  previewFooterColor: '#FFFFFF',
  previewHeaderColor: '#FFFFFF',
  previewTextColor: '#111827',
  thermalBackground: 255,
  thermalBottomPadding: 10,
  thermalCellBorderColor: 255,
  thermalCellBorderWidth: 0,
  thermalFooterHeight: 82,
  thermalGap: 6,
  thermalHeaderColor: 255,
  thermalHeaderHeight: 4,
  thermalOuterPadding: 6,
  thermalRailWidth: 0,
  thermalTextColor: 0,
};

const FILM_THEME: StripTheme = {
  key: 'film',
  previewBackgroundColor: '#FFFFFF',
  previewCellBorderColor: '#111827',
  previewCellBorderWidth: 2,
  previewFooterColor: '#FFFFFF',
  previewHeaderColor: '#111827',
  previewPerforationColor: '#FFFFFF',
  previewRailColor: '#111827',
  previewTextColor: '#111827',
  thermalBackground: 255,
  thermalBottomPadding: 10,
  thermalCellBorderColor: 0,
  thermalCellBorderWidth: 2,
  thermalFooterHeight: 56,
  thermalGap: 6,
  thermalHeaderColor: 0,
  thermalHeaderHeight: 8,
  thermalOuterPadding: 6,
  thermalPerforationColor: 255,
  thermalRailColor: 0,
  thermalRailWidth: 14,
  thermalTextColor: 0,
};

export function resolveStripTheme(framePreset: FramePreset | undefined): StripTheme {
  switch (framePreset) {
    case 'black':
      return FILM_THEME;
    case 'minimal':
      return SIGNATURE_THEME;
    default:
      return CLASSIC_THEME;
  }
}

export function getStripStyleLabelKey(framePreset: FramePreset | undefined): string {
  switch (framePreset) {
    case 'black':
      return 'finalize.styles.film';
    case 'minimal':
      return 'finalize.styles.signature';
    default:
      return 'finalize.styles.classic';
  }
}

export function getThermalTuneLabelKey(filterPreset: FilterPreset): string {
  switch (filterPreset) {
    case 'bright':
      return 'finalize.tuning.brightFaces';
    case 'film':
      return 'finalize.tuning.punchy';
    case 'glow':
      return 'finalize.tuning.softLight';
    default:
      return 'finalize.tuning.balanced';
  }
}
