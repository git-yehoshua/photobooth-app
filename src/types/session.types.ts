import type { FilterPreset, FramePreset, LayoutType, ThermalTone } from './pipeline.types';
import type { PaymentMethod } from './payment.types';

export type SessionState =
  | 'IDLE'
  | 'LAYOUT_SELECT'
  | 'QUANTITY_SELECT'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_CONFIRMED'
  | 'CAPTURING'
  | 'PHOTO_SELECTION'
  | 'FILTER_FINALIZE'
  | 'STRIP_REVIEW'
  | 'PRINTING'
  | 'SHARING'
  | 'ERROR_PRINT'
  | 'IDLE_WARNING'
  | 'RESETTING';

export interface SessionData {
  sessionId: string | null;
  state: SessionState;
  selectedLayout: LayoutType | null;
  quantity: number;
  paymentMethod: PaymentMethod | null;
  capturedPhotos: string[];
  totalShotsRequired: number;
  requiredSelections: number;
  selectedPhotoIndices: number[];
  activeFilter: FilterPreset;
  thermalTone: ThermalTone;
  activeFrame: FramePreset;
  beautyModeEnabled: boolean;
  customMessage: string;
  composedStripUri: string | null;
  timelapseUri: string | null;
  shareUrl: string | null;
}

export interface SessionActions {
  startSession: () => void;
  transitionTo: (state: SessionState) => void;
  setLayout: (layout: LayoutType) => void;
  setQuantity: (quantity: number) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  confirmPayment: () => void;
  addCapturedPhoto: (uri: string) => void;
  replaceLastCapturedPhoto: (uri: string) => void;
  setSelectedPhotos: (indices: number[]) => void;
  setFilter: (filter: FilterPreset) => void;
  setThermalTone: (tone: ThermalTone) => void;
  setFrame: (frame: FramePreset) => void;
  setBeautyMode: (enabled: boolean) => void;
  setCustomMessage: (message: string) => void;
  setComposedStrip: (uri: string | null) => void;
  setShareUrl: (url: string | null) => void;
  resetSession: () => void;
}

export interface SessionStore extends SessionData {
  actions: SessionActions;
}
