import { fromByteArray } from 'base64-js';
import { encode } from 'jpeg-js';

import type { FilterPreset, FramePreset, LayoutType, PaperWidthMM, ThermalTone } from '../../../types';
import { buildStripBrandingLines } from '../stripBranding';
import { settingsStore } from '../../settings/SettingsStore';
import { composeThermalStripBitmap } from './compose';
import { floydSteinbergDither } from './dither';
import { resolveThermalDitherThreshold } from './tuning';
import type { ThermalBitmap } from './types';

export type ThermalPreviewTone = ThermalTone;
const MAX_PREVIEW_CACHE_ENTRIES = 8;
const previewCache = new Map<string, Promise<string>>();

function ensureJpegEncoderRuntime(): void {
  if (typeof globalThis.Buffer !== 'undefined') {
    return;
  }

  try {
    // `jpeg-js` expects a Node-style Buffer when encoding. Hermes does not
    // provide one by default, so we bridge in the lightweight polyfill.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Buffer } = require('buffer') as { Buffer: typeof globalThis.Buffer };
    globalThis.Buffer = Buffer;
  } catch (error) {
    throw new Error(
      `Thermal preview encoder runtime is unavailable: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

interface BuildThermalPreviewDataUriOptions {
  bottomFeedDots?: number;
  layout: LayoutType;
  paperWidthMM: PaperWidthMM;
  photoUris: string[];
  tone: ThermalPreviewTone;
  filterPreset?: FilterPreset;
  framePreset?: FramePreset;
  horizontalOffsetDots?: number;
  topFeedDots?: number;
}

function bitmapToJpegDataUri(bitmap: ThermalBitmap, quality: number): string {
  ensureJpegEncoderRuntime();

  const rgba = new Uint8Array(bitmap.width * bitmap.height * 4);
  for (let index = 0; index < bitmap.pixels.length; index += 1) {
    const grayscale = bitmap.pixels[index];
    const rgbaIndex = index * 4;
    rgba[rgbaIndex] = grayscale;
    rgba[rgbaIndex + 1] = grayscale;
    rgba[rgbaIndex + 2] = grayscale;
    rgba[rgbaIndex + 3] = 255;
  }

  const encoded = encode(
    {
      data: rgba,
      height: bitmap.height,
      width: bitmap.width,
    },
    quality
  );

  return `data:image/jpeg;base64,${fromByteArray(encoded.data)}`;
}

function buildPreviewCacheKey(options: BuildThermalPreviewDataUriOptions): string {
  const settings = settingsStore.getSettings();

  return JSON.stringify({
    filterPreset: options.filterPreset ?? 'original',
    framePreset: options.framePreset ?? 'white',
    horizontalOffsetDots: options.horizontalOffsetDots ?? settings.printerConfig.horizontalOffsetDots ?? 0,
    layout: options.layout,
    layoutScalePercent: settings.printerConfig.layoutScalePercent,
    bottomFeedDots: options.bottomFeedDots ?? settings.printerConfig.bottomFeedDots ?? 0,
    paperWidthMM: options.paperWidthMM,
    photoUris: options.photoUris,
    printQuality: settings.printQuality,
    topFeedDots: options.topFeedDots ?? settings.printerConfig.topFeedDots ?? 0,
    tone: options.tone,
  });
}

function prunePreviewCache(): void {
  while (previewCache.size > MAX_PREVIEW_CACHE_ENTRIES) {
    const oldestKey = previewCache.keys().next().value;
    if (!oldestKey) {
      return;
    }

    previewCache.delete(oldestKey);
  }
}

export async function buildThermalPreviewDataUri({
  layout,
  paperWidthMM,
  photoUris,
  tone,
  filterPreset = 'original',
  framePreset = 'white',
  horizontalOffsetDots,
  topFeedDots,
  bottomFeedDots,
}: BuildThermalPreviewDataUriOptions): Promise<string> {
  const cacheKey = buildPreviewCacheKey({
    filterPreset,
    framePreset,
    horizontalOffsetDots,
    layout,
    paperWidthMM,
    photoUris,
    topFeedDots,
    bottomFeedDots,
    tone,
  });
  const cached = previewCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const previewPromise = (async () => {
    const settings = settingsStore.getSettings();
    const brandingLines = buildStripBrandingLines({
      eventName: settings.eventName,
      showDateOnStrip: settings.showDateOnStrip,
      showEventNameOnStrip: settings.showEventNameOnStrip,
    });

    const composed = await composeThermalStripBitmap({
      bottomFeedDots: bottomFeedDots ?? settings.printerConfig.bottomFeedDots,
      brandingLines,
      filterPreset,
      framePreset,
      horizontalOffsetDots: horizontalOffsetDots ?? settings.printerConfig.horizontalOffsetDots,
      layout,
      layoutScalePercent: settings.printerConfig.layoutScalePercent,
      paperWidthMM,
      photoUris,
      printQuality: settings.printQuality,
      thermalTone: tone,
      topFeedDots: topFeedDots ?? settings.printerConfig.topFeedDots,
    });

    const rendered = floydSteinbergDither(composed, resolveThermalDitherThreshold(filterPreset, tone, settings.printQuality));
    return bitmapToJpegDataUri(rendered, tone === 'bw' ? 70 : 82);
  })();

  previewCache.set(cacheKey, previewPromise);
  prunePreviewCache();

  try {
    return await previewPromise;
  } catch (error) {
    previewCache.delete(cacheKey);
    throw error;
  }
}
