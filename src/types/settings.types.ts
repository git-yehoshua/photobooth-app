import type { PaymentMethod } from './payment.types';
import type { FilterPreset, LayoutType } from './pipeline.types';
import type { PrinterConfig } from './print.types';

export type SupportedLanguage = 'en' | 'ko' | 'fil';

export interface OperatorSettings {
  eventName: string;
  logoUri: string | null;
  showDateOnStrip: boolean;
  showEventNameOnStrip: boolean;

  countdownSeconds: 3 | 5 | 10;
  gapBetweenShotsSeconds: 2 | 3 | 5;
  totalShotsPerSession: number;
  defaultLayout: LayoutType;
  guestCanChangeLayout: boolean;
  mirrorModeDefault: boolean;
  timelapseEnabled: boolean;

  printerConfig: PrinterConfig;
  copiesPerSession: 1 | 2 | 3 | 4;
  defaultThermalFilterPreset: FilterPreset;
  printQuality: 'draft' | 'standard' | 'high';
  showThermalPreview: boolean;

  beautyModeDefault: boolean;
  guestCanChangeFilters: boolean;
  guestCanChangeFrames: boolean;

  paymentMethods: Record<PaymentMethod, boolean>;
  pricePerCopy: number;
  freeMode: boolean;

  qrShareEnabled: boolean;
  uploadEndpointUrl: string;
  linkExpiryDays: 7 | 30 | null;
  includeTimelapseInShare: boolean;

  defaultLanguage: SupportedLanguage;

  kioskModeEnabled: boolean;
  idleTimeoutSeconds: number;
  pinHash: string;
}
