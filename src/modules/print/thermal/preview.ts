import { fromByteArray } from 'base64-js';
import { encode } from 'jpeg-js';

import type { FilterPreset, LayoutType, PaperWidthMM } from '../../../types';
import { composeThermalStripBitmap } from './compose';
import { floydSteinbergDither, thresholdBitmap } from './dither';
import type { ThermalBitmap } from './types';

export type ThermalPreviewTone = 'grayscale' | 'bw';

interface BuildThermalPreviewDataUriOptions {
  layout: LayoutType;
  paperWidthMM: PaperWidthMM;
  photoUris: string[];
  tone: ThermalPreviewTone;
}

function mapToneToFilter(tone: ThermalPreviewTone): FilterPreset {
  return tone === 'bw' ? 'bw' : 'original';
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

export async function buildThermalPreviewDataUri({
  layout,
  paperWidthMM,
  photoUris,
  tone,
}: BuildThermalPreviewDataUriOptions): Promise<string> {
  const composed = await composeThermalStripBitmap({
    filterPreset: tone === 'bw' ? 'original' : mapToneToFilter(tone),
    layout,
    paperWidthMM,
    photoUris,
  });

  const rendered = tone === 'bw' ? thresholdBitmap(composed, 152) : floydSteinbergDither(composed);
  return bitmapToJpegDataUri(rendered, tone === 'bw' ? 70 : 82);
}
