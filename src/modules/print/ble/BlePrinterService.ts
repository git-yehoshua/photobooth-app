import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import type { Characteristic, Peripheral } from 'react-native-ble-manager';

import { writeChunksWithRetry } from './chunkWrite';

type BleManagerInstance = typeof import('react-native-ble-manager').default;

const CONNECT_TIMEOUT_MS = 12000;
const WRITE_TIMEOUT_MS = 8000;

const SERVICE_UUID_HINTS = ['0000ff00', '0000ffe0', '0000fff0', '000018f0'];
const CHARACTERISTIC_UUID_HINTS = ['0000ff02', '0000ffe1', '0000fff2', '00002af1', '49535343'];

export interface BlePeripheralSummary {
  id: string;
  name: string;
  rssi: number;
}

export interface BleWritableCharacteristic {
  serviceUUID: string;
  characteristicUUID: string;
  canWriteWithoutResponse: boolean;
  canWriteWithResponse: boolean;
}

interface BleWriteOptions {
  serviceUUID: string;
  characteristicUUID: string;
  peripheralId?: string;
  chunkSize?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  queueSleepTimeMs?: number;
  writeType?: 'auto' | 'withoutResponse' | 'withResponse';
}

export class BleUnavailableError extends Error {
  constructor() {
    super('BLE manager is unavailable in this runtime.');
    this.name = 'BleUnavailableError';
  }
}

export class BlePermissionDeniedError extends Error {
  constructor() {
    super('Bluetooth permission was not granted.');
    this.name = 'BlePermissionDeniedError';
  }
}

export class BleOperationTimeoutError extends Error {
  constructor(readonly operation: string, readonly timeoutMs: number) {
    super(`${operation} timed out after ${timeoutMs}ms.`);
    this.name = 'BleOperationTimeoutError';
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, operation: string, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new BleOperationTimeoutError(operation, timeoutMs));
    }, timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timeoutId);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timeoutId);
        reject(error);
      });
  });
}

function normalizePeripheral(peripheral: Peripheral): BlePeripheralSummary {
  const name = peripheral.name?.trim() || peripheral.advertising?.localName?.trim() || 'Unnamed device';
  return {
    id: peripheral.id,
    name,
    rssi: typeof peripheral.rssi === 'number' ? peripheral.rssi : -120,
  };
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

function resolveBleManager(): BleManagerInstance | null {
  if (Platform.OS === 'web' || isExpoGoRuntime()) {
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const module = require('react-native-ble-manager') as { default?: BleManagerInstance };
    return module.default ?? null;
  } catch {
    return null;
  }
}

function hasPropertyKey(characteristic: Characteristic, propertyKey: 'write' | 'writewithoutresponse'): boolean {
  return Object.keys(characteristic.properties ?? {}).some((name) => name.toLowerCase() === propertyKey);
}

function toWritableCharacteristic(characteristic: Characteristic): BleWritableCharacteristic | null {
  const canWriteWithResponse = hasPropertyKey(characteristic, 'write');
  const canWriteWithoutResponse = hasPropertyKey(characteristic, 'writewithoutresponse');

  if (!canWriteWithResponse && !canWriteWithoutResponse) {
    return null;
  }

  return {
    serviceUUID: characteristic.service,
    characteristicUUID: characteristic.characteristic,
    canWriteWithResponse,
    canWriteWithoutResponse,
  };
}

function normalizeUuid(value: string): string {
  return value.toLowerCase().replace(/[^a-f0-9]/g, '');
}

function includesHint(uuid: string, hints: string[]): boolean {
  const normalized = normalizeUuid(uuid);
  return hints.some((hint) => normalized.includes(normalizeUuid(hint)));
}

export function scoreWritableCharacteristic(candidate: BleWritableCharacteristic): number {
  let score = 0;

  if (candidate.canWriteWithoutResponse) {
    score += 100;
  }
  if (candidate.canWriteWithResponse) {
    score += 40;
  }
  if (includesHint(candidate.serviceUUID, SERVICE_UUID_HINTS)) {
    score += 30;
  }
  if (includesHint(candidate.characteristicUUID, CHARACTERISTIC_UUID_HINTS)) {
    score += 50;
  }

  return score;
}

export function selectPreferredWritableCharacteristic(
  candidates: BleWritableCharacteristic[]
): BleWritableCharacteristic | null {
  if (candidates.length === 0) {
    return null;
  }

  const sorted = [...candidates].sort((left, right) => {
    const scoreLeft = scoreWritableCharacteristic(left);
    const scoreRight = scoreWritableCharacteristic(right);
    return scoreRight - scoreLeft;
  });

  return sorted[0] ?? null;
}

export class BlePrinterService {
  private readonly bleManager = resolveBleManager();

  private started = false;
  private connectedPeripheralId: string | null = null;

  isAvailable(): boolean {
    return Platform.OS !== 'web' && this.bleManager != null;
  }

  getConnectedPeripheralId(): string | null {
    return this.connectedPeripheralId;
  }

  private getManager(): BleManagerInstance {
    if (!this.bleManager) {
      throw new BleUnavailableError();
    }
    return this.bleManager;
  }

  private async ensureStarted(): Promise<void> {
    const manager = this.getManager();
    if (this.started) {
      return;
    }

    const alreadyStarted = await manager.isStarted().catch(() => false);
    if (!alreadyStarted) {
      await manager.start({ showAlert: false });
    }

    this.started = true;
  }

  private async ensureRuntimePermissions(): Promise<void> {
    if (Platform.OS !== 'android') {
      return;
    }

    const androidVersion = typeof Platform.Version === 'number' ? Platform.Version : Number(Platform.Version);
    const permissions: (keyof typeof PermissionsAndroid.PERMISSIONS)[] = [];

    if (androidVersion >= 31) {
      permissions.push('BLUETOOTH_SCAN', 'BLUETOOTH_CONNECT');
    } else if (androidVersion >= 23) {
      permissions.push('ACCESS_FINE_LOCATION');
    }

    if (permissions.length === 0) {
      return;
    }

    const requestedPermissions = permissions.map((permissionKey) => PermissionsAndroid.PERMISSIONS[permissionKey]);
    const granted = await PermissionsAndroid.requestMultiple(requestedPermissions);
    const denied = requestedPermissions.some((permission) => granted[permission] !== PermissionsAndroid.RESULTS.GRANTED);
    if (denied) {
      throw new BlePermissionDeniedError();
    }
  }

  async scan(seconds = 6): Promise<BlePeripheralSummary[]> {
    const manager = this.getManager();
    await this.ensureStarted();
    await this.ensureRuntimePermissions();

    const isScanning = await manager.isScanning().catch(() => false);
    if (isScanning) {
      await manager.stopScan().catch(() => undefined);
    }

    await manager.scan({
      serviceUUIDs: [],
      allowDuplicates: false,
      seconds,
    });

    await delay((Math.max(seconds, 1) + 1) * 1000);

    const peripherals = await manager.getDiscoveredPeripherals();
    return peripherals
      .map(normalizePeripheral)
      .sort((left, right) => right.rssi - left.rssi);
  }

  async connect(peripheralId: string): Promise<void> {
    const manager = this.getManager();
    await this.ensureStarted();
    await this.ensureRuntimePermissions();

    await withTimeout(manager.connect(peripheralId, { autoconnect: false }), 'BLE connect', CONNECT_TIMEOUT_MS);
    this.connectedPeripheralId = peripheralId;
  }

  async disconnect(peripheralId = this.connectedPeripheralId): Promise<void> {
    const manager = this.getManager();
    if (!peripheralId) {
      return;
    }

    await manager.disconnect(peripheralId).catch(() => undefined);
    if (this.connectedPeripheralId === peripheralId) {
      this.connectedPeripheralId = null;
    }
  }

  async discoverWritableCharacteristics(peripheralId = this.connectedPeripheralId): Promise<BleWritableCharacteristic[]> {
    const manager = this.getManager();
    if (!peripheralId) {
      throw new Error('No peripheral provided for characteristic discovery.');
    }

    await this.ensureStarted();
    await this.ensureRuntimePermissions();

    const peripheralInfo = await manager.retrieveServices(peripheralId);
    return (peripheralInfo.characteristics ?? [])
      .map(toWritableCharacteristic)
      .filter((value): value is BleWritableCharacteristic => value != null)
      .sort((left, right) => scoreWritableCharacteristic(right) - scoreWritableCharacteristic(left));
  }

  async write(bytes: Uint8Array, options: BleWriteOptions): Promise<void> {
    const manager = this.getManager();
    const peripheralId = options.peripheralId ?? this.connectedPeripheralId;

    if (!peripheralId) {
      throw new Error('Cannot write without a connected BLE peripheral.');
    }

    await this.ensureStarted();
    await this.ensureRuntimePermissions();

    await writeChunksWithRetry({
      bytes,
      chunkSize: options.chunkSize ?? 180,
      maxRetries: options.maxRetries ?? 2,
      retryDelayMs: options.retryDelayMs ?? 30,
      writeChunk: async (chunk) => {
        const writeType = options.writeType ?? 'auto';

        if (writeType === 'withResponse') {
          await withTimeout(
            manager.write(peripheralId, options.serviceUUID, options.characteristicUUID, chunk, chunk.length),
            'BLE write (with response)',
            WRITE_TIMEOUT_MS
          );
          return;
        }

        if (writeType === 'withoutResponse') {
          await withTimeout(
            manager.writeWithoutResponse(
              peripheralId,
              options.serviceUUID,
              options.characteristicUUID,
              chunk,
              chunk.length,
              options.queueSleepTimeMs ?? 10
            ),
            'BLE write (without response)',
            WRITE_TIMEOUT_MS
          );
          return;
        }

        try {
          await withTimeout(
            manager.writeWithoutResponse(
              peripheralId,
              options.serviceUUID,
              options.characteristicUUID,
              chunk,
              chunk.length,
              options.queueSleepTimeMs ?? 10
            ),
            'BLE write (without response)',
            WRITE_TIMEOUT_MS
          );
        } catch {
          await withTimeout(
            manager.write(peripheralId, options.serviceUUID, options.characteristicUUID, chunk, chunk.length),
            'BLE write (with response)',
            WRITE_TIMEOUT_MS
          );
        }
      },
    });
  }
}

export const blePrinterService = new BlePrinterService();
