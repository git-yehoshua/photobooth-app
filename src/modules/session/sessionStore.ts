import { create } from 'zustand';

import { LAYOUT_CONFIGS } from '../../constants/layouts';
import { settingsStore } from '../settings/SettingsStore';
import type { FilterPreset, FramePreset, LayoutType, PaymentMethod, SessionData, SessionState, SessionStore, ThermalTone } from '../../types';

const DEFAULT_FILTER: FilterPreset = 'original';
const DEFAULT_TONE: ThermalTone = 'bw';
const DEFAULT_FRAME: FramePreset = 'white';
const DEFAULT_SHOT_COUNT = 8;
const DEFAULT_LAYOUT: LayoutType = 'classic';

const ALLOWED_SESSION_TRANSITIONS: Record<SessionState, SessionState[]> = {
  IDLE: ['LAYOUT_SELECT', 'IDLE'],
  LAYOUT_SELECT: ['QUANTITY_SELECT', 'IDLE', 'LAYOUT_SELECT'],
  QUANTITY_SELECT: ['PAYMENT_PENDING', 'LAYOUT_SELECT', 'IDLE', 'QUANTITY_SELECT'],
  PAYMENT_PENDING: ['PAYMENT_CONFIRMED', 'LAYOUT_SELECT', 'IDLE', 'PAYMENT_PENDING'],
  PAYMENT_CONFIRMED: ['CAPTURING', 'IDLE', 'PAYMENT_CONFIRMED'],
  CAPTURING: ['PHOTO_SELECTION', 'IDLE', 'CAPTURING'],
  PHOTO_SELECTION: ['FILTER_FINALIZE', 'CAPTURING', 'IDLE', 'PHOTO_SELECTION'],
  FILTER_FINALIZE: ['PRINTING', 'STRIP_REVIEW', 'PHOTO_SELECTION', 'IDLE', 'FILTER_FINALIZE'],
  STRIP_REVIEW: ['PRINTING', 'FILTER_FINALIZE', 'IDLE', 'STRIP_REVIEW'],
  PRINTING: ['SHARING', 'ERROR_PRINT', 'IDLE', 'PRINTING'],
  SHARING: ['RESETTING', 'IDLE', 'SHARING'],
  ERROR_PRINT: ['PRINTING', 'SHARING', 'IDLE', 'ERROR_PRINT'],
  IDLE_WARNING: ['RESETTING', 'IDLE', 'IDLE_WARNING'],
  RESETTING: ['IDLE', 'RESETTING'],
};

function createSessionId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function getInitialSessionData(): SessionData {
  const settings = settingsStore.getSettings();

  return {
    sessionId: null,
    state: 'IDLE',
    selectedLayout: null,
    quantity: 1,
    paymentMethod: null,
    capturedPhotos: [],
    totalShotsRequired: DEFAULT_SHOT_COUNT,
    requiredSelections: LAYOUT_CONFIGS[DEFAULT_LAYOUT].requiredSelections,
    selectedPhotoIndices: [],
    activeFilter: settings.defaultThermalFilterPreset ?? DEFAULT_FILTER,
    thermalTone: DEFAULT_TONE,
    activeFrame: DEFAULT_FRAME,
    beautyModeEnabled: false,
    customMessage: '',
    composedStripUri: null,
    timelapseUri: null,
    shareUrl: null,
  };
}

const setStateFromLayout = (layout: LayoutType) => ({
  selectedLayout: layout,
  requiredSelections: LAYOUT_CONFIGS[layout].requiredSelections,
});

function canTransition(from: SessionState, to: SessionState): boolean {
  return ALLOWED_SESSION_TRANSITIONS[from].includes(to);
}

export const useSessionStore = create<SessionStore>((set, get) => ({
  ...getInitialSessionData(),
  actions: {
    startSession: () => {
      const settings = settingsStore.getSettings();
      set({
        ...getInitialSessionData(),
        sessionId: createSessionId(),
        state: 'LAYOUT_SELECT',
        totalShotsRequired: settings.totalShotsPerSession,
      });
    },
    transitionTo: (state: SessionState) => {
      const currentState = get().state;
      if (!canTransition(currentState, state)) {
        return;
      }

      set({ state });
    },
    setLayout: (layout: LayoutType) => {
      set({
        ...setStateFromLayout(layout),
      });
    },
    setQuantity: (quantity: number) => {
      set({ quantity });
    },
    setPaymentMethod: (method: PaymentMethod) => {
      const currentState = get().state;
      if (!canTransition(currentState, 'PAYMENT_PENDING')) {
        return;
      }

      set({ paymentMethod: method, state: 'PAYMENT_PENDING' });
    },
    confirmPayment: () => {
      const currentState = get().state;
      if (!canTransition(currentState, 'PAYMENT_CONFIRMED')) {
        return;
      }

      set({ state: 'PAYMENT_CONFIRMED' });
    },
    addCapturedPhoto: (uri: string) => {
      const current = get().capturedPhotos;
      set({ capturedPhotos: [...current, uri] });
    },
    replaceLastCapturedPhoto: (uri: string) => {
      const current = [...get().capturedPhotos];
      if (current.length === 0) {
        return;
      }

      current[current.length - 1] = uri;
      set({ capturedPhotos: current });
    },
    setSelectedPhotos: (indices: number[]) => {
      set({ selectedPhotoIndices: indices });
    },
    setFilter: (filter: FilterPreset) => {
      set({ activeFilter: filter });
    },
    setThermalTone: (tone: ThermalTone) => {
      set({ thermalTone: tone });
    },
    setFrame: (frame: FramePreset) => {
      set({ activeFrame: frame });
    },
    setBeautyMode: (enabled: boolean) => {
      set({ beautyModeEnabled: enabled });
    },
    setCustomMessage: (message: string) => {
      set({ customMessage: message });
    },
    setComposedStrip: (uri: string | null) => {
      set({ composedStripUri: uri });
    },
    setShareUrl: (url: string | null) => {
      set({ shareUrl: url });
    },
    resetSession: () => {
      set(getInitialSessionData());
    },
  },
}));
