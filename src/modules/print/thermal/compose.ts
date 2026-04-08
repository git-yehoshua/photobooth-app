import { toByteArray } from 'base64-js';
import { decode } from 'jpeg-js';

import type { FilterPreset, FramePreset, LayoutType, PaperWidthMM, ThermalTone } from '../../../types';
import type { OperatorSettings } from '../../../types/settings.types';
import { resolveStripTheme } from '../stripThemes';
import { drawBitmapText, measureBitmapTextHeight, measureBitmapText, pickBitmapTextScale } from './bitmapText';
import { optimizeThermalPhoto } from './enhance';
import type { ThermalBitmap } from './types';

interface ComposeStripOptions {
  photoUris: string[];
  layout: LayoutType;
  paperWidthMM: PaperWidthMM;
  filterPreset?: FilterPreset;
  framePreset?: FramePreset;
  thermalTone?: ThermalTone;
  layoutScalePercent?: number;
  printQuality?: OperatorSettings['printQuality'];
  brandingLines?: string[];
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

const MIN_FRAME_HEIGHT = 56;
const MIN_SCALE_PERCENT = 88;
const MAX_SCALE_PERCENT = 100;
const SCALE_STEP = 8;
const MAX_COMPOSE_CACHE_ENTRIES = 6;
const composeCache = new Map<string, Promise<ThermalBitmap>>();

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function clampScalePercent(value?: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 96;
  }

  return Math.max(MIN_SCALE_PERCENT, Math.min(MAX_SCALE_PERCENT, Math.round(value)));
}

function floorToStep(value: number, step: number): number {
  return Math.max(step, Math.floor(value / step) * step);
}

function createBitmap(width: number, height: number, fill: number): ThermalBitmap {
  return {
    width,
    height,
    pixels: new Uint8Array(width * height).fill(fill),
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

function drawRect(target: ThermalBitmap, x: number, y: number, width: number, height: number, color: number): void {
  for (let drawY = Math.max(0, y); drawY < Math.min(target.height, y + height); drawY += 1) {
    for (let drawX = Math.max(0, x); drawX < Math.min(target.width, x + width); drawX += 1) {
      target.pixels[drawY * target.width + drawX] = color;
    }
  }
}

function drawHorizontalLine(target: ThermalBitmap, y: number, xStart: number, xEnd: number, color: number): void {
  if (y < 0 || y >= target.height) {
    return;
  }

  for (let x = Math.max(0, xStart); x < Math.min(target.width, xEnd); x += 1) {
    target.pixels[y * target.width + x] = color;
  }
}

function drawFilmPerforations(target: ThermalBitmap, railWidth: number, color: number): void {
  const cellWidth = Math.max(6, Math.floor(railWidth * 0.45));
  const cellHeight = 5;
  const gap = 7;
  const inset = Math.max(3, Math.floor((railWidth - cellWidth) / 2));

  for (let y = 6; y < target.height - cellHeight - 6; y += cellHeight + gap) {
    drawRect(target, inset, y, cellWidth, cellHeight, color);
    drawRect(target, target.width - railWidth + inset, y, cellWidth, cellHeight, color);
  }
}

function drawBranding(strip: ThermalBitmap, lines: string[], footerStartY: number, textColor: number, isSignature: boolean): void {
  if (lines.length === 0) {
    return;
  }

  const maxTextWidth = strip.width - 28;
  let cursorY = footerStartY + (isSignature ? 12 : 10);

  lines.forEach((line, index) => {
    const preferredScale = isSignature && index === 0 ? 3 : 2;
    const scale = pickBitmapTextScale(line, maxTextWidth, preferredScale);
    const lineWidth = measureBitmapText(line, scale);
    drawBitmapText(strip, line, {
      color: textColor,
      scale,
      x: Math.max(4, Math.floor((strip.width - lineWidth) / 2)),
      y: cursorY,
    });
    cursorY += measureBitmapTextHeight(scale) + scale * (isSignature ? 2 : 1);
  });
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
      return clampByte(weightedLuma * 1.08 + 18);
    case 'warm':
      return clampByte(weightedLuma * 1.08 + 6);
    case 'bw':
      return weightedLuma < 128 ? 30 : 225;
    case 'cool':
      return clampByte(weightedLuma * 0.95 + 6);
    case 'haze':
      return clampByte(weightedLuma * 1.12 + 24);
    case 'film': {
      const grain = ((x * 17 + y * 29) % 9) - 4;
      return clampByte((weightedLuma - 128) * 1.18 + 128 + grain);
    }
    case 'glow':
      return clampByte(weightedLuma * 1.04 + 22);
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
      target[y * dstWidth + x] = rgbToFilteredGrayscale(
        rgba[srcIndex],
        rgba[srcIndex + 1],
        rgba[srcIndex + 2],
        filterPreset,
        x,
        y
      );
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
  filterPreset: FilterPreset,
  printQuality: OperatorSettings['printQuality'],
  thermalTone: ThermalTone
): Promise<ThermalBitmap> {
  try {
    const base64 = await readBase64FromFile(uri);
    const bytes = toByteArray(base64);
    const decoded = decode(bytes, { useTArray: true });
    return optimizeThermalPhoto(
      convertRgbaToGrayscale(decoded.data, decoded.width, decoded.height, width, height, filterPreset),
      printQuality,
      filterPreset,
      thermalTone
    );
  } catch {
    return fallbackPattern(width, height);
  }
}

function buildComposeCacheKey(options: ComposeStripOptions): string {
  return JSON.stringify({
    brandingLines: options.brandingLines ?? [],
    filterPreset: options.filterPreset ?? 'original',
    framePreset: options.framePreset ?? 'white',
    layout: options.layout,
    layoutScalePercent: clampScalePercent(options.layoutScalePercent),
    paperWidthMM: options.paperWidthMM,
    photoUris: options.photoUris,
    printQuality: options.printQuality ?? 'standard',
    thermalTone: options.thermalTone ?? 'bw',
  });
}

function pruneComposeCache(): void {
  while (composeCache.size > MAX_COMPOSE_CACHE_ENTRIES) {
    const oldestKey = composeCache.keys().next().value;
    if (!oldestKey) {
      return;
    }

    composeCache.delete(oldestKey);
  }
}

export async function composeThermalStripBitmap({
  photoUris,
  layout,
  paperWidthMM,
  filterPreset = 'original',
  framePreset = 'white',
  thermalTone = 'bw',
  layoutScalePercent,
  printQuality = 'standard',
  brandingLines = [],
}: ComposeStripOptions): Promise<ThermalBitmap> {
  const cacheKey = buildComposeCacheKey({
    brandingLines,
    filterPreset,
    framePreset,
    layout,
    layoutScalePercent,
    paperWidthMM,
    photoUris,
    printQuality,
    thermalTone,
  });

  const cached = composeCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const composedPromise = (async () => {
    const layoutSpec = LAYOUT_SPEC[layout];
    const stripWidth = PAPER_WIDTH_DOTS[paperWidthMM];
    const contentWidth = floorToStep((stripWidth * clampScalePercent(layoutScalePercent)) / 100, SCALE_STEP);
    const theme = resolveStripTheme(framePreset);
    const innerInset = theme.thermalOuterPadding + theme.thermalRailWidth;
    const usableWidth = Math.max(96, contentWidth - innerInset * 2);
    const frameWidth = Math.floor((usableWidth - theme.thermalGap * (layoutSpec.cols - 1)) / layoutSpec.cols);
    const frameHeight = Math.max(MIN_FRAME_HEIGHT, Math.floor(frameWidth * layoutSpec.aspectRatio));
    const footerHeight = brandingLines.length > 0 ? theme.thermalFooterHeight : Math.floor(theme.thermalFooterHeight * 0.45);
    const stripHeight =
      theme.thermalHeaderHeight +
      theme.thermalOuterPadding +
      layoutSpec.rows * frameHeight +
      theme.thermalGap * (layoutSpec.rows - 1) +
      theme.thermalBottomPadding +
      footerHeight;
    const strip = createBitmap(contentWidth, stripHeight, theme.thermalBackground);

    if (theme.thermalRailWidth > 0 && typeof theme.thermalPerforationColor === 'number') {
      drawFilmPerforations(strip, theme.thermalRailWidth, theme.thermalPerforationColor);
    }

    const frameUris = photoUris.slice(0, layoutSpec.frames);
    while (frameUris.length < layoutSpec.frames) {
      frameUris.push(frameUris[frameUris.length - 1] ?? '');
    }

    const photoWidth = Math.max(24, frameWidth - theme.thermalCellBorderWidth * 2);
    const photoHeight = Math.max(24, frameHeight - theme.thermalCellBorderWidth * 2);
    const frameBitmaps = await Promise.all(
      frameUris.map((uri, index) =>
        uri
          ? decodePhotoToBitmap(uri, photoWidth, photoHeight, filterPreset, printQuality, thermalTone)
          : Promise.resolve(fallbackPattern(photoWidth, photoHeight, index))
      )
    );

    frameBitmaps.forEach((bitmap, frameIndex) => {
      const row = Math.floor(frameIndex / layoutSpec.cols);
      const col = frameIndex % layoutSpec.cols;
      const shellX = innerInset + col * (frameWidth + theme.thermalGap);
      const shellY = theme.thermalHeaderHeight + theme.thermalOuterPadding + row * (frameHeight + theme.thermalGap);

      if (theme.thermalCellBorderWidth > 0) {
        drawRect(strip, shellX, shellY, frameWidth, frameHeight, theme.thermalCellBorderColor);
      }

      drawBitmap(bitmap, strip, shellX + theme.thermalCellBorderWidth, shellY + theme.thermalCellBorderWidth);
    });

    if (theme.key === 'signature') {
      drawHorizontalLine(
        strip,
        stripHeight - footerHeight - 4,
        theme.thermalOuterPadding + 10,
        strip.width - theme.thermalOuterPadding - 10,
        110
      );
    }

    drawBranding(strip, brandingLines, stripHeight - footerHeight, theme.thermalTextColor, theme.key === 'signature');
    return strip;
  })();

  composeCache.set(cacheKey, composedPromise);
  pruneComposeCache();

  try {
    return await composedPromise;
  } catch (error) {
    composeCache.delete(cacheKey);
    throw error;
  }
}
