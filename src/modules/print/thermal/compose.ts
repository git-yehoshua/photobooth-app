import { toByteArray } from 'base64-js';
import { decode } from 'jpeg-js';

import type { FilterPreset, FramePreset, LayoutType, PaperWidthMM, ThermalTone } from '../../../types';
import type { OperatorSettings } from '../../../types/settings.types';
import { clampLayoutScalePercent, getStripLayoutMetrics, getStripPerforationOffsets } from '../stripLayoutMetrics';
import { drawBitmapText, measureBitmapTextHeight, measureBitmapText, pickBitmapTextScale } from './bitmapText';
import { optimizeThermalPhoto } from './enhance';
import type { ThermalBitmap } from './types';

interface ComposeStripOptions {
  bottomFeedDots?: number;
  photoUris: string[];
  layout: LayoutType;
  paperWidthMM: PaperWidthMM;
  filterPreset?: FilterPreset;
  framePreset?: FramePreset;
  horizontalOffsetDots?: number;
  thermalTone?: ThermalTone;
  layoutScalePercent?: number;
  printQuality?: OperatorSettings['printQuality'];
  brandingLines?: string[];
  topFeedDots?: number;
}

const MAX_COMPOSE_CACHE_ENTRIES = 6;
const composeCache = new Map<string, Promise<ThermalBitmap>>();

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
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

function drawLayoutChrome(target: ThermalBitmap, metrics: ReturnType<typeof getStripLayoutMetrics>): void {
  if (metrics.headerHeight > 0 && metrics.theme.thermalHeaderColor !== metrics.theme.thermalBackground) {
    drawRect(
      target,
      metrics.contentLeft,
      metrics.contentTop,
      metrics.contentWidth,
      metrics.headerHeight,
      metrics.theme.thermalHeaderColor
    );
  }

  if (metrics.railWidth > 0 && typeof metrics.theme.thermalRailColor === 'number') {
    drawRect(target, metrics.contentLeft, metrics.contentTop, metrics.railWidth, metrics.contentHeight, metrics.theme.thermalRailColor);
    drawRect(
      target,
      metrics.contentLeft + metrics.contentWidth - metrics.railWidth,
      metrics.contentTop,
      metrics.railWidth,
      metrics.contentHeight,
      metrics.theme.thermalRailColor
    );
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

function drawFilmPerforationsFromMetrics(target: ThermalBitmap, metrics: ReturnType<typeof getStripLayoutMetrics>): void {
  if (!metrics.perforation || typeof metrics.theme.thermalPerforationColor !== 'number') {
    return;
  }

  getStripPerforationOffsets(metrics).forEach((y) => {
    drawRect(
      target,
      metrics.contentLeft + (metrics.perforation?.inset ?? 0),
      y,
      metrics.perforation?.cellWidth ?? 0,
      metrics.perforation?.cellHeight ?? 0,
      metrics.theme.thermalPerforationColor ?? 0
    );
    drawRect(
      target,
      metrics.contentLeft + metrics.contentWidth - metrics.railWidth + (metrics.perforation?.inset ?? 0),
      y,
      metrics.perforation?.cellWidth ?? 0,
      metrics.perforation?.cellHeight ?? 0,
      metrics.theme.thermalPerforationColor ?? 0
    );
  });
}

function drawBrandingInBox(
  strip: ThermalBitmap,
  lines: string[],
  footerStartY: number,
  footerHeight: number,
  textColor: number,
  isSignature: boolean,
  contentLeft: number,
  contentWidth: number
): void {
  if (lines.length === 0) {
    return;
  }

  const maxTextWidth = Math.max(40, contentWidth - 28);
  const preferredScales = lines.map((_, index) => (isSignature && index === 0 ? 3 : 2));
  const scales = lines.map((line, index) => pickBitmapTextScale(line, maxTextWidth, preferredScales[index] ?? 2));

  const measureBlockHeight = () =>
    scales.reduce((total, scale, index) => {
      const lineHeight = measureBitmapTextHeight(scale);
      const trailingGap = index < scales.length - 1 ? scale * (isSignature ? 2 : 1) : 0;
      return total + lineHeight + trailingGap;
    }, 0);

  const availableHeight = Math.max(12, footerHeight - 10);
  let blockHeight = measureBlockHeight();
  while (blockHeight > availableHeight && scales.some((scale) => scale > 1)) {
    let largestScaleIndex = 0;
    for (let index = 1; index < scales.length; index += 1) {
      if (scales[index] > scales[largestScaleIndex]) {
        largestScaleIndex = index;
      }
    }

    scales[largestScaleIndex] = Math.max(1, scales[largestScaleIndex] - 1);
    blockHeight = measureBlockHeight();
  }

  let cursorY = footerStartY + Math.max(4, Math.floor((footerHeight - blockHeight) / 2));

  lines.forEach((line, index) => {
    const scale = scales[index] ?? 1;
    const lineWidth = measureBitmapText(line, scale);
    drawBitmapText(strip, line, {
      color: textColor,
      scale,
      x: Math.max(contentLeft + 4, contentLeft + Math.floor((contentWidth - lineWidth) / 2)),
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
      return clampByte(weightedLuma * 1.12 + 24);
    case 'warm':
      return clampByte(weightedLuma * 1.08 + 6);
    case 'bw':
      return weightedLuma < 128 ? 30 : 225;
    case 'cool':
      return clampByte(weightedLuma * 0.95 + 6);
    case 'haze':
      return clampByte(weightedLuma * 1.16 + 30);
    case 'film': {
      const grain = ((x * 17 + y * 29) % 9) - 4;
      return clampByte((weightedLuma - 128) * 1.24 + 120 + grain);
    }
    case 'glow':
      return clampByte(weightedLuma * 1.08 + 28);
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
    bottomFeedDots: options.bottomFeedDots ?? 0,
    brandingLines: options.brandingLines ?? [],
    filterPreset: options.filterPreset ?? 'original',
    framePreset: options.framePreset ?? 'white',
    horizontalOffsetDots: options.horizontalOffsetDots ?? 0,
    layout: options.layout,
    layoutScalePercent: clampLayoutScalePercent(options.layoutScalePercent),
    paperWidthMM: options.paperWidthMM,
    photoUris: options.photoUris,
    printQuality: options.printQuality ?? 'standard',
    thermalTone: options.thermalTone ?? 'bw',
    topFeedDots: options.topFeedDots ?? 0,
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
  horizontalOffsetDots,
  thermalTone = 'bw',
  layoutScalePercent,
  printQuality = 'standard',
  brandingLines = [],
  topFeedDots,
  bottomFeedDots,
}: ComposeStripOptions): Promise<ThermalBitmap> {
  const cacheKey = buildComposeCacheKey({
    brandingLines,
    filterPreset,
    framePreset,
    horizontalOffsetDots,
    layout,
    layoutScalePercent,
    paperWidthMM,
    photoUris,
    printQuality,
    thermalTone,
    topFeedDots,
    bottomFeedDots,
  });

  const cached = composeCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const composedPromise = (async () => {
    const metrics = getStripLayoutMetrics({
      brandingLineCount: brandingLines.length,
      framePreset,
      horizontalOffsetDots,
      layout,
      layoutScalePercent,
      paperWidthMM,
      topFeedDots,
      bottomFeedDots,
    });
    const strip = createBitmap(metrics.stripWidth, metrics.stripHeight, metrics.theme.thermalBackground);
    drawLayoutChrome(strip, metrics);

    if (metrics.railWidth > 0 && typeof metrics.theme.thermalPerforationColor === 'number') {
      drawFilmPerforationsFromMetrics(strip, metrics);
    }

    const frameUris = photoUris.slice(0, metrics.frames);
    while (frameUris.length < metrics.frames) {
      frameUris.push(frameUris[frameUris.length - 1] ?? '');
    }

    const frameBitmaps = await Promise.all(
      frameUris.map((uri, index) =>
        uri
          ? decodePhotoToBitmap(
              uri,
              metrics.framePlacements[index]?.photoWidth ?? 24,
              metrics.framePlacements[index]?.photoHeight ?? 24,
              filterPreset,
              printQuality,
              thermalTone
            )
          : Promise.resolve(
              fallbackPattern(metrics.framePlacements[index]?.photoWidth ?? 24, metrics.framePlacements[index]?.photoHeight ?? 24, index)
            )
      )
    );

    frameBitmaps.forEach((bitmap, frameIndex) => {
      const placement = metrics.framePlacements[frameIndex];
      if (!placement) {
        return;
      }

      if (metrics.theme.thermalCellBorderWidth > 0) {
        drawRect(
          strip,
          placement.shellX,
          placement.shellY,
          placement.shellWidth,
          placement.shellHeight,
          metrics.theme.thermalCellBorderColor
        );
      }

      drawBitmap(bitmap, strip, placement.photoX, placement.photoY);
    });

    if (metrics.signatureDivider) {
      drawHorizontalLine(
        strip,
        metrics.signatureDivider.y,
        metrics.signatureDivider.xStart,
        metrics.signatureDivider.xEnd,
        110
      );
    }

    drawBrandingInBox(
      strip,
      brandingLines,
      metrics.footerStartY,
      metrics.footerHeight,
      metrics.theme.thermalTextColor,
      metrics.theme.key === 'signature',
      metrics.contentLeft,
      metrics.contentWidth
    );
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
