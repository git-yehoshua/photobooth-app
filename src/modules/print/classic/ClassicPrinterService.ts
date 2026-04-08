import { fromByteArray } from 'base64-js';
import { NativeModules, PermissionsAndroid, Platform } from 'react-native';

export const DEFAULT_CLASSIC_SPP_UUID = '00001101-0000-1000-8000-00805F9B34FB';

export interface ClassicBondedPrinter {
  address: string;
  name: string;
  bonded: boolean;
}

interface ClassicPrinterConnectResult {
  address: string;
  name: string;
  uuid: string;
  channel?: number;
}

interface ClassicPrinterNativeModule {
  isAvailable: () => Promise<boolean>;
  getConnectedAddress: () => Promise<string | null>;
  getBondedDevices: () => Promise<ClassicBondedPrinter[]>;
  connect: (address: string, uuid: string | null, channel: number | null) => Promise<ClassicPrinterConnectResult>;
  disconnect: () => Promise<void>;
  write: (payloadBase64: string) => Promise<void>;
}

export class ClassicPrinterUnavailableError extends Error {
  constructor() {
    super('Bluetooth Classic printer module is unavailable in this runtime. Use an Android development build.');
    this.name = 'ClassicPrinterUnavailableError';
  }
}

export class ClassicPrinterPermissionDeniedError extends Error {
  constructor() {
    super('Bluetooth permission was denied. Please allow Nearby devices permission and try again.');
    this.name = 'ClassicPrinterPermissionDeniedError';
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

function resolveNativeModule(): ClassicPrinterNativeModule | null {
  if (Platform.OS !== 'android' || isExpoGoRuntime()) {
    return null;
  }

  const module = (NativeModules as { ClassicPrinterModule?: ClassicPrinterNativeModule }).ClassicPrinterModule;
  return module ?? null;
}

function toFriendlyError(error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }

  if (typeof error === 'string') {
    return new Error(error);
  }

  return new Error('Unexpected Bluetooth Classic error.');
}

export class ClassicPrinterService {
  private readonly nativeModule = resolveNativeModule();
  private connectedAddress: string | null = null;

  isAvailable(): boolean {
    return Platform.OS === 'android' && this.nativeModule != null;
  }

  getConnectedAddress(): string | null {
    return this.connectedAddress;
  }

  private getModule(): ClassicPrinterNativeModule {
    if (!this.nativeModule) {
      throw new ClassicPrinterUnavailableError();
    }

    return this.nativeModule;
  }

  private async ensureRuntimePermissions(): Promise<void> {
    if (Platform.OS !== 'android') {
      return;
    }

    const androidVersion = typeof Platform.Version === 'number' ? Platform.Version : Number(Platform.Version);
    if (androidVersion < 31) {
      return;
    }

    const permissions = [
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
    ];
    const grantedPermissions = await Promise.all(permissions.map((permission) => PermissionsAndroid.check(permission)));
    if (grantedPermissions.every(Boolean)) {
      return;
    }

    const results = await PermissionsAndroid.requestMultiple(permissions);
    const denied = permissions.some((permission) => results[permission] !== PermissionsAndroid.RESULTS.GRANTED);
    if (denied) {
      throw new ClassicPrinterPermissionDeniedError();
    }
  }

  async refreshConnectedAddress(): Promise<string | null> {
    const module = this.getModule();
    this.connectedAddress = await module.getConnectedAddress();
    return this.connectedAddress;
  }

  async getBondedDevices(): Promise<ClassicBondedPrinter[]> {
    const module = this.getModule();
    await this.ensureRuntimePermissions();

    try {
      const devices = await module.getBondedDevices();
      return devices.sort((left, right) => left.name.localeCompare(right.name));
    } catch (error) {
      throw toFriendlyError(error);
    }
  }

  async connect(options: { address: string; uuid?: string; channel?: number }): Promise<void> {
    const module = this.getModule();
    await this.ensureRuntimePermissions();

    try {
      const result = await module.connect(
        options.address,
        options.uuid?.trim() || DEFAULT_CLASSIC_SPP_UUID,
        typeof options.channel === 'number' ? options.channel : null
      );
      this.connectedAddress = result.address;
    } catch (error) {
      throw toFriendlyError(error);
    }
  }

  async disconnect(): Promise<void> {
    const module = this.getModule();

    try {
      await module.disconnect();
      this.connectedAddress = null;
    } catch (error) {
      throw toFriendlyError(error);
    }
  }

  async write(bytes: Uint8Array): Promise<void> {
    const module = this.getModule();

    if (!this.connectedAddress) {
      await this.refreshConnectedAddress();
    }

    if (!this.connectedAddress) {
      throw new Error('No connected Bluetooth Classic printer. Connect the printer first.');
    }

    try {
      await module.write(fromByteArray(bytes));
    } catch (error) {
      throw toFriendlyError(error);
    }
  }
}

export const classicPrinterService = new ClassicPrinterService();
