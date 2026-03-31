import { create } from 'zustand';

import { LAYOUT_CONFIGS } from '../../constants/layouts';
import type { FilterPreset, FramePreset, LayoutType, PaymentMethod, SessionData, SessionState, SessionStore } from '../../types';

const DEFAULT_FILTER: FilterPreset = 'original';
const DEFAULT_FRAME: FramePreset = 'none';
const DEFAULT_SHOT_COUNT = 8;
const DEFAULT_LAYOUT: LayoutType = 'classic';

function createSessionId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function getInitialSessionData(): SessionData {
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
    activeFilter: DEFAULT_FILTER,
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

export const useSessionStore = create<SessionStore>((set, get) => ({
  ...getInitialSessionData(),
  actions: {
    startSession: () => {
      const hasActiveSession = get().sessionId !== null;
      if (hasActiveSession) {
        return;
      }

      set({
        sessionId: createSessionId(),
        state: 'LAYOUT_SELECT',
      });
    },
    transitionTo: (state: SessionState) => {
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
      set({ paymentMethod: method, state: 'PAYMENT_PENDING' });
    },
    confirmPayment: () => {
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
