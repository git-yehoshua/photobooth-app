import type { FilterPreset, FramePreset, LayoutType, PaperWidthMM, ThermalTone } from '../../../types';
import type { OperatorSettings } from '../../../types/settings.types';
import { buildStripBrandingLines } from '../stripBranding';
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

function resolveDitherThreshold(
  tone: ThermalTone,
  filterPreset: FilterPreset,
  printQuality: OperatorSettings['printQuality']
): number {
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

export function buildEscPosTestPrintPayload(title = 'Photobooth Printer Test'): Uint8Array {
  const timestamp = new Date().toISOString();
  return joinChunks([
    [ESC, 0x40],
    [ESC, 0x61, 0x01],
    [ESC, 0x45, 0x01],
    encodeAscii(`${title}\n`),
    [ESC, 0x45, 0x00],
    encodeAscii(`${timestamp}\n\n`),
    [ESC, 0x61, 0x00],
    encodeAscii('If this prints, the printer transport is working.\n\n'),
    [LF, LF, LF],
    [GS, 0x56, 0x00],
  ]);
}

interface ThermalPhotoPayloadOptions {
  photoUris: string[];
  layout: LayoutType;
  paperWidthMM: PaperWidthMM;
  filterPreset?: FilterPreset;
  thermalTone?: ThermalTone;
  framePreset?: FramePreset;
  eventName?: string;
  showDateOnStrip?: boolean;
  showEventNameOnStrip?: boolean;
  printQuality?: OperatorSettings['printQuality'];
  layoutScalePercent?: number;
}

export async function buildEscPosThermalPhotoPayload(options: ThermalPhotoPayloadOptions): Promise<Uint8Array> {
  const filterPreset = options.filterPreset ?? 'original';
  const thermalTone = options.thermalTone ?? 'bw';
  const brandingLines = buildStripBrandingLines({
    eventName: options.eventName,
    showDateOnStrip: options.showDateOnStrip,
    showEventNameOnStrip: options.showEventNameOnStrip,
  });

  const composed = await composeThermalStripBitmap({
    brandingLines,
    filterPreset,
    framePreset: options.framePreset,
    layout: options.layout,
    layoutScalePercent: options.layoutScalePercent,
    paperWidthMM: options.paperWidthMM,
    photoUris: options.photoUris,
    printQuality: options.printQuality,
    thermalTone,
  });

  const threshold = resolveDitherThreshold(thermalTone, filterPreset, options.printQuality ?? 'standard');
  const rasterReady = thermalTone === 'bw' ? thresholdBitmap(composed, threshold) : floydSteinbergDither(composed, threshold);
  const raster = encodeEscPosRaster(rasterReady);

  const init = new Uint8Array([
    ESC,
    0x40,
    GS,
    0x4c,
    0x00,
    0x00,
    GS,
    0x57,
    rasterReady.width & 0xff,
    (rasterReady.width >> 8) & 0xff,
    ESC,
    0x61,
    0x00,
  ]);
  const feedAndCut = new Uint8Array([LF, LF, LF, GS, 0x56, 0x00]);

  return concatRasterCommands([init, raster, feedAndCut]);
}
