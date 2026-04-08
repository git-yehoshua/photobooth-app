import { fromByteArray } from 'base64-js';
import { encode } from 'jpeg-js';

import type { FilterPreset, FramePreset, LayoutType, PaperWidthMM, ThermalTone } from '../../../types';
import { buildStripBrandingLines } from '../stripBranding';
import { settingsStore } from '../../settings/SettingsStore';
import { composeThermalStripBitmap } from './compose';
import { floydSteinbergDither, thresholdBitmap } from './dither';
import type { ThermalBitmap } from './types';

export type ThermalPreviewTone = ThermalTone;
const MAX_PREVIEW_CACHE_ENTRIES = 8;
const previewCache = new Map<string, Promise<string>>();

interface BuildThermalPreviewDataUriOptions {
  layout: LayoutType;
  paperWidthMM: PaperWidthMM;
  photoUris: string[];
  tone: ThermalPreviewTone;
  filterPreset?: FilterPreset;
  framePreset?: FramePreset;
}

function bitmapToJpegDataUri(bitmap: ThermalBitmap, quality: number): string {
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
    layout: options.layout,
    layoutScalePercent: settings.printerConfig.layoutScalePercent,
    paperWidthMM: options.paperWidthMM,
    photoUris: options.photoUris,
    printQuality: settings.printQuality,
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

function resolveDitherThreshold(tone: ThermalTone, filterPreset: FilterPreset, printQuality: ReturnType<typeof settingsStore.getSettings>['printQuality']): number {
  if (tone === 'bw') {
    if (filterPreset === 'bright') {
      return 160;
    }
    if (filterPreset === 'film') {
      return 144;
    }
    return printQuality === 'high' ? 142 : 150;
  }

  if (filterPreset === 'bright') {
    return 126;
  }
  if (filterPreset === 'film') {
    return 116;
  }
  return printQuality === 'high' ? 120 : 128;
}

export async function buildThermalPreviewDataUri({
  layout,
  paperWidthMM,
  photoUris,
  tone,
  filterPreset = 'original',
  framePreset = 'white',
}: BuildThermalPreviewDataUriOptions): Promise<string> {
  const cacheKey = buildPreviewCacheKey({
    filterPreset,
    framePreset,
    layout,
    paperWidthMM,
    photoUris,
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
      brandingLines,
      filterPreset,
      framePreset,
      layout,
      layoutScalePercent: settings.printerConfig.layoutScalePercent,
      paperWidthMM,
      photoUris,
      printQuality: settings.printQuality,
      thermalTone: tone,
    });

    const rendered =
      tone === 'bw'
        ? thresholdBitmap(composed, resolveDitherThreshold(tone, filterPreset, settings.printQuality))
        : floydSteinbergDither(composed, resolveDitherThreshold(tone, filterPreset, settings.printQuality));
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
