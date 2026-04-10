import type { FilterPreset, FramePreset, LayoutType, ThermalTone } from './pipeline.types';

export type PrinterTransportType = 'classic' | 'ble' | 'wifi' | 'usb';
export type PaperWidthMM = 57 | 80;
export type PrintMode = 'thermal' | 'photo';

export interface PrinterConfig {
  transport: PrinterTransportType;
  address: string;
  port?: number;
  paperWidthMM: PaperWidthMM;
  layoutScalePercent?: number;
  horizontalOffsetDots?: number;
  topFeedDots?: number;
  bottomFeedDots?: number;
  classicUuid?: string;
  classicChannel?: number;
  bleServiceUUID?: string;
  bleCharacteristicUUID?: string;
  bleWriteType?: 'auto' | 'withoutResponse' | 'withResponse';
  lastTestPrintAt?: number;
}

export interface PrintTransport {
  connect: (config: PrinterConfig) => Promise<void>;
  disconnect: () => Promise<void>;
  write: (data: Uint8Array) => Promise<void>;
  isConnected: () => boolean;
}

export interface PrintJob {
  id: string;
  mode: PrintMode;
  copies: number;
  layout: LayoutType;
  sourceUris: string[];
  filterPreset?: FilterPreset;
  thermalTone?: ThermalTone;
  framePreset?: FramePreset;
}

export interface PreparedPrintJob {
  id: string;
  mode: PrintMode;
  copies: number;
  // thermal adapter: Uint8Array ESC/POS payload
  // photo adapter: string URI or other adapter-specific payload
  payload: Uint8Array | string;
}

export interface PrintAdapter {
  readonly mode: PrintMode;
  prepare: (job: PrintJob) => Promise<PreparedPrintJob>;
  print: (job: PreparedPrintJob) => Promise<void>;
}
