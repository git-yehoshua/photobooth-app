import { NativeModules, Platform } from 'react-native';

import type { OperatorSettings } from '../../types/settings.types';

const SETTINGS_KEY = 'operatorSettings';

interface KeyValueStorage {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  delete: (key: string) => void;
}

class InMemoryStorage implements KeyValueStorage {
  private readonly map = new Map<string, string>();

  getString(key: string): string | undefined {
    return this.map.get(key);
  }

  set(key: string, value: string): void {
    this.map.set(key, value);
  }

  delete(key: string): void {
    this.map.delete(key);
  }
}

function isExpoGoRuntime(): boolean {
  const constants = (
    NativeModules as {
      NativeUnimoduleProxy?: {
        modulesConstants?: {
          ExponentConstants?: {
            appOwnership?: string;
            executionEnvironment?: string;
          };
        };
      };
    }
  ).NativeUnimoduleProxy?.modulesConstants?.ExponentConstants;

  return constants?.appOwnership === 'expo' || constants?.executionEnvironment === 'storeClient';
}

function resolveStorage(): KeyValueStorage {
  if (Platform.OS === 'web' || isExpoGoRuntime()) {
    return new InMemoryStorage();
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { MMKV } = require('react-native-mmkv') as {
      MMKV: new (config?: { id?: string }) => KeyValueStorage;
    };
    return new MMKV({ id: 'photobooth-settings' });
  } catch {
    return new InMemoryStorage();
  }
}

export const defaultOperatorSettings: OperatorSettings = {
  eventName: 'Moonlight Memories',
  logoUri: null,
  showDateOnStrip: true,
  showEventNameOnStrip: true,

  countdownSeconds: 5,
  gapBetweenShotsSeconds: 2,
  totalShotsPerSession: 8,
  defaultLayout: 'classic',
  guestCanChangeLayout: true,
  mirrorModeDefault: true,
  timelapseEnabled: false,

  printerConfig: {
    transport: 'classic',
    address: '',
    paperWidthMM: 57,
    layoutScalePercent: 100,
    horizontalOffsetDots: 0,
    topFeedDots: 0,
    bottomFeedDots: 0,
    classicUuid: '00001101-0000-1000-8000-00805F9B34FB',
    classicChannel: undefined,
    bleServiceUUID: '',
    bleCharacteristicUUID: '',
    bleWriteType: 'auto',
    lastTestPrintAt: undefined,
  },
  copiesPerSession: 1,
  defaultThermalFilterPreset: 'original',
  printQuality: 'standard',
  showThermalPreview: false,

  beautyModeDefault: false,
  guestCanChangeFilters: true,
  guestCanChangeFrames: true,

  paymentMethods: {
    cash: true,
    gcash: true,
    maya: true,
    appleGooglePay: false,
  },
  pricePerCopy: 6000,
  freeMode: false,

  qrShareEnabled: true,
  uploadEndpointUrl: '',
  linkExpiryDays: 30,
  includeTimelapseInShare: false,

  defaultLanguage: 'en',

  kioskModeEnabled: false,
  idleTimeoutSeconds: 30,
  pinHash: '9af15b336e6a9619928537df30b2e6a2376569fcf9d7e773eccede65606529a0',
};

class SettingsStore {
  private readonly storage = resolveStorage();

  getSettings(): OperatorSettings {
    const raw = this.storage.getString(SETTINGS_KEY);
    if (!raw) {
      return defaultOperatorSettings;
    }

    try {
      const parsed = JSON.parse(raw) as OperatorSettings;
      return {
        ...defaultOperatorSettings,
        ...parsed,
        paymentMethods: {
          ...defaultOperatorSettings.paymentMethods,
          ...(parsed.paymentMethods ?? {}),
        },
        printerConfig: {
          ...defaultOperatorSettings.printerConfig,
          ...(parsed.printerConfig ?? {}),
        },
      };
    } catch {
      return defaultOperatorSettings;
    }
  }

  updateSettings(updates: Partial<OperatorSettings>): OperatorSettings {
    const current = this.getSettings();
    const next: OperatorSettings = {
      ...current,
      ...updates,
      paymentMethods: updates.paymentMethods
        ? {
            ...current.paymentMethods,
            ...updates.paymentMethods,
          }
        : current.paymentMethods,
      printerConfig: updates.printerConfig
        ? {
            ...current.printerConfig,
            ...updates.printerConfig,
          }
        : current.printerConfig,
    };
    this.storage.set(SETTINGS_KEY, JSON.stringify(next));
    return next;
  }

  resetSettings(): void {
    this.storage.delete(SETTINGS_KEY);
  }
}

export const settingsStore = new SettingsStore();
