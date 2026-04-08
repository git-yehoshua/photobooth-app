export type LayoutType = 'classic' | 'duo' | 'solo' | 'grid' | 'wide';

export type FilterPreset =
  | 'original'
  | 'bright'
  | 'warm'
  | 'bw'
  | 'cool'
  | 'haze'
  | 'film'
  | 'glow';

export type ThermalTone = 'grayscale' | 'bw';

export type FramePreset =
  | 'none'
  | 'white'
  | 'black'
  | 'navy'
  | 'cream'
  | 'moon'
  | 'bloom'
  | 'minimal';

export interface LayoutConfig {
  cols: number;
  rows: number;
  photoW: number;
  photoH: number;
  padding: number;
  labelHeight: number;
}

export interface CapturedPhoto {
  uri: string;
  width: number;
  height: number;
  timestamp: number;
}

export interface ComposeParams {
  photos: string[];
  layout: LayoutConfig;
  frame: FramePreset;
  message: string;
  eventName: string;
  paperWidthMM: 57 | 80;
}
