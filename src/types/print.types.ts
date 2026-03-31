export type PrinterTransportType = 'ble' | 'wifi' | 'usb';
export type PaperWidthMM = 57 | 80;

export interface PrinterConfig {
  transport: PrinterTransportType;
  address: string;
  port?: number;
  paperWidthMM: PaperWidthMM;
}

export interface PrintTransport {
  connect: (config: PrinterConfig) => Promise<void>;
  disconnect: () => Promise<void>;
  write: (data: Uint8Array) => Promise<void>;
  isConnected: () => boolean;
}
