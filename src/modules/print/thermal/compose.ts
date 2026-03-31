import { toByteArray } from 'base64-js';
import { decode } from 'jpeg-js';

import type { FilterPreset, LayoutType, PaperWidthMM } from '../../../types';
import type { ThermalBitmap } from './types';

interface ComposeStripOptions {
  photoUris: string[];
  layout: LayoutType;
  paperWidthMM: PaperWidthMM;
  filterPreset?: FilterPreset;
}

interface FrameGridSpec {
  cols: number;
  rows: number;
  frames: number;
  aspectRatio: number;
}

const PAPER_WIDTH_DOTS: Record<PaperWidthMM, number> = {
  57: 384,
  80: 576,
};

const LAYOUT_SPEC: Record<LayoutType, FrameGridSpec> = {
  classic: { cols: 1, rows: 4, frames: 4, aspectRatio: 1.25 },
  duo: { cols: 1, rows: 2, frames: 2, aspectRatio: 1.25 },
  solo: { cols: 1, rows: 1, frames: 1, aspectRatio: 1.25 },
  grid: { cols: 2, rows: 2, frames: 4, aspectRatio: 1 },
  wide: { cols: 1, rows: 3, frames: 3, aspectRatio: 0.75 },
};

const MARGIN = 16;
const GAP = 8;

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function createWhiteBitmap(width: number, height: number): ThermalBitmap {
  return {
    width,
    height,
    pixels: new Uint8Array(width * height).fill(255),
  };
}

function drawBitmap(source: ThermalBitmap, target: ThermalBitmap, offsetX: number, offsetY: number): void {
  for (let y = 0; y < source.height; y += 1) {
    const targetY = offsetY + y;
    if (targetY < 0 || targetY >= target.height) {
      continue;
    }

    for (let x = 0; x < source.width; x += 1) {
      const targetX = offsetX + x;
      if (targetX < 0 || targetX >= target.width) {
        continue;
      }

      target.pixels[targetY * target.width + targetX] = source.pixels[y * source.width + x];
    }
  }
}

export function rgbToFilteredGrayscale(
  r: number,
  g: number,
  b: number,
  filterPreset: FilterPreset,
  x: number,
  y: number
): number {
  const weightedLuma = (() => {
    switch (filterPreset) {
      case 'warm':
        return 0.36 * r + 0.53 * g + 0.11 * b;
      case 'cool':
        return 0.26 * r + 0.55 * g + 0.19 * b;
      default:
        return 0.299 * r + 0.587 * g + 0.114 * b;
    }
  })();

  switch (filterPreset) {
    case 'bright':
      return clampByte(weightedLuma * 1.14 + 10);
    case 'warm':
      return clampByte(weightedLuma * 1.08 + 6);
    case 'bw':
      return weightedLuma < 128 ? 30 : 225;
    case 'cool':
      return clampByte(weightedLuma * 0.95 + 6);
    case 'haze':
      return clampByte(weightedLuma * 1.2 + 24);
    case 'film': {
      const grain = ((x * 17 + y * 29) % 11) - 5;
      return clampByte((weightedLuma - 128) * 1.08 + 128 + grain);
    }
    case 'glow':
      return clampByte(weightedLuma * 1.24 + 28);
    default:
      return clampByte(weightedLuma);
  }
}

function convertRgbaToGrayscale(
  rgba: Uint8Array,
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number,
  filterPreset: FilterPreset
): ThermalBitmap {
  const target = new Uint8Array(dstWidth * dstHeight);
  const srcAspect = srcWidth / srcHeight;
  const dstAspect = dstWidth / dstHeight;

  let cropX = 0;
  let cropY = 0;
  let cropWidth = srcWidth;
  let cropHeight = srcHeight;

  if (srcAspect > dstAspect) {
    cropWidth = Math.floor(srcHeight * dstAspect);
    cropX = Math.floor((srcWidth - cropWidth) / 2);
  } else {
    cropHeight = Math.floor(srcWidth / dstAspect);
    cropY = Math.floor((srcHeight - cropHeight) / 2);
  }

  for (let y = 0; y < dstHeight; y += 1) {
    const srcY = Math.min(srcHeight - 1, cropY + Math.floor((y * cropHeight) / dstHeight));
    for (let x = 0; x < dstWidth; x += 1) {
      const srcX = Math.min(srcWidth - 1, cropX + Math.floor((x * cropWidth) / dstWidth));
      const srcIndex = (srcY * srcWidth + srcX) * 4;
      const r = rgba[srcIndex];
      const g = rgba[srcIndex + 1];
      const b = rgba[srcIndex + 2];
      target[y * dstWidth + x] = rgbToFilteredGrayscale(r, g, b, filterPreset, x, y);
    }
  }

  return {
    width: dstWidth,
    height: dstHeight,
    pixels: target,
  };
}

function fallbackPattern(width: number, height: number, seed = 0): ThermalBitmap {
  const pixels = new Uint8Array(width * height).fill(255);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const stripe = ((x + y + seed * 13) % 24) < 4;
      pixels[index] = stripe ? 180 : 240;
    }
  }

  return {
    width,
    height,
    pixels,
  };
}

async function readBase64FromFile(uri: string): Promise<string> {
  const fileSystem = await import('expo-file-system/legacy');
  return fileSystem.readAsStringAsync(uri, { encoding: fileSystem.EncodingType.Base64 });
}

async function decodePhotoToBitmap(
  uri: string,
  width: number,
  height: number,
  filterPreset: FilterPreset
): Promise<ThermalBitmap> {
  try {
    const base64 = await readBase64FromFile(uri);
    const bytes = toByteArray(base64);
    const decoded = decode(bytes, { useTArray: true });
    return convertRgbaToGrayscale(decoded.data, decoded.width, decoded.height, width, height, filterPreset);
  } catch {
    return fallbackPattern(width, height);
  }
}

export async function composeThermalStripBitmap({
  photoUris,
  layout,
  paperWidthMM,
  filterPreset = 'original',
}: ComposeStripOptions): Promise<ThermalBitmap> {
  const layoutSpec = LAYOUT_SPEC[layout];
  const stripWidth = PAPER_WIDTH_DOTS[paperWidthMM];
  const frameWidth = Math.floor((stripWidth - MARGIN * 2 - GAP * (layoutSpec.cols - 1)) / layoutSpec.cols);
  const frameHeight = Math.max(48, Math.floor(frameWidth * layoutSpec.aspectRatio));
  const stripHeight = MARGIN * 2 + layoutSpec.rows * frameHeight + GAP * (layoutSpec.rows - 1);
  const strip = createWhiteBitmap(stripWidth, stripHeight);

  const frameUris = photoUris.slice(0, layoutSpec.frames);
  while (frameUris.length < layoutSpec.frames) {
    frameUris.push(frameUris[frameUris.length - 1] ?? '');
  }

  const frameBitmaps = await Promise.all(
    frameUris.map((uri, index) =>
      uri
        ? decodePhotoToBitmap(uri, frameWidth, frameHeight, filterPreset)
        : Promise.resolve(fallbackPattern(frameWidth, frameHeight, index))
    )
  );

  frameBitmaps.forEach((bitmap, frameIndex) => {
    const row = Math.floor(frameIndex / layoutSpec.cols);
    const col = frameIndex % layoutSpec.cols;
    const x = MARGIN + col * (frameWidth + GAP);
    const y = MARGIN + row * (frameHeight + GAP);
    drawBitmap(bitmap, strip, x, y);
  });

  return strip;
}
