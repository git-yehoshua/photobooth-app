import type { FilterPreset, LayoutType, PaperWidthMM } from '../../../types';
import { composeThermalStripBitmap } from './compose';
import { floydSteinbergDither, thresholdBitmap } from './dither';
import { concatRasterCommands, encodeEscPosRaster } from './raster';

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

function encodeAscii(text: string): number[] {
  return Array.from(text).map((char) => {
    const code = char.charCodeAt(0);
    return code >= 0 && code <= 255 ? code : 0x3f;
  });
}

function joinChunks(chunks: number[][]): Uint8Array {
  const totalSize = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const bytes = new Uint8Array(totalSize);

  let offset = 0;
  chunks.forEach((chunk) => {
    bytes.set(chunk, offset);
    offset += chunk.length;
  });

  return bytes;
}

export function buildEscPosTestPrintPayload(title = 'Photobooth Printer Test'): Uint8Array {
  const timestamp = new Date().toISOString();
  return joinChunks([
    [ESC, 0x40], // initialize
    [ESC, 0x61, 0x01], // center
    [ESC, 0x45, 0x01], // bold on
    encodeAscii(`${title}\n`),
    [ESC, 0x45, 0x00], // bold off
    encodeAscii(`${timestamp}\n\n`),
    [ESC, 0x61, 0x00], // left
    encodeAscii('If this prints, BLE transport is working.\n\n'),
    [LF, LF, LF],
    [GS, 0x56, 0x00], // full cut (ignored by some thermal printers)
  ]);
}

interface ThermalPhotoPayloadOptions {
  photoUris: string[];
  layout: LayoutType;
  paperWidthMM: PaperWidthMM;
  filterPreset?: FilterPreset;
}

export async function buildEscPosThermalPhotoPayload(options: ThermalPhotoPayloadOptions): Promise<Uint8Array> {
  const composed = await composeThermalStripBitmap({
    ...options,
    filterPreset: options.filterPreset === 'bw' ? 'original' : options.filterPreset,
  });
  const rasterReady = options.filterPreset === 'bw' ? thresholdBitmap(composed, 152) : floydSteinbergDither(composed);
  const raster = encodeEscPosRaster(rasterReady);

  const init = new Uint8Array([ESC, 0x40, ESC, 0x61, 0x01]);
  const feedAndCut = new Uint8Array([LF, LF, LF, GS, 0x56, 0x00]);

  return concatRasterCommands([init, raster, feedAndCut]);
}
