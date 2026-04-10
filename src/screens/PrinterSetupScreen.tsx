import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { AdminStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { SelectionCheckmark } from '../components/SelectionCheckmark';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import {
  BleOperationTimeoutError,
  BlePermissionDeniedError,
  BleUnavailableError,
  type BlePeripheralSummary,
  blePrinterService,
  selectPreferredWritableCharacteristic,
} from '../modules/print/ble/BlePrinterService';
import {
  ClassicPrinterPermissionDeniedError,
  ClassicPrinterUnavailableError,
  DEFAULT_CLASSIC_SPP_UUID,
  type ClassicBondedPrinter,
  classicPrinterService,
} from '../modules/print/classic/ClassicPrinterService';
import { getThermalTuneLabelKey } from '../modules/print/stripThemes';
import { buildEscPosTestPrintPayload } from '../modules/print/thermal/escpos';
import { settingsStore } from '../modules/settings/SettingsStore';
import type { FilterPreset, PaperWidthMM, PrinterConfig, PrinterTransportType } from '../types';
import type { OperatorSettings } from '../types/settings.types';

type Props = NativeStackScreenProps<AdminStackParamList, 'PrinterSetup'>;

const TRANSPORTS: PrinterTransportType[] = ['classic', 'ble', 'wifi', 'usb'];
const PAPER_WIDTHS: PaperWidthMM[] = [57, 80];
const BLE_WRITE_TYPES: NonNullable<PrinterConfig['bleWriteType']>[] = ['auto', 'withoutResponse', 'withResponse'];
const PRINT_QUALITY_OPTIONS: OperatorSettings['printQuality'][] = ['draft', 'standard', 'high'];
const THERMAL_TUNING_OPTIONS: FilterPreset[] = ['original', 'bright', 'film', 'glow'];
const STRIP_SCALE_OPTIONS = [
  { label: 'Safe', value: 92 },
  { label: 'Balanced', value: 96 },
  { label: 'Full width', value: 100 },
] as const;
const HORIZONTAL_OFFSET_OPTIONS = [
  { label: 'Left', value: -24 },
  { label: 'Slight left', value: -12 },
  { label: 'Centered', value: 0 },
  { label: 'Slight right', value: 12 },
  { label: 'Right', value: 24 },
] as const;
const FEED_OPTIONS = [
  { label: 'None', value: 0 },
  { label: 'Small', value: 8 },
  { label: 'Medium', value: 16 },
  { label: 'Large', value: 24 },
] as const;

type ReadyBlePrinterConfig = PrinterConfig & {
  transport: 'ble';
  address: string;
  bleServiceUUID: string;
  bleCharacteristicUUID: string;
};

type ReadyClassicPrinterConfig = PrinterConfig & {
  transport: 'classic';
  address: string;
};

function sanitizeDeviceId(deviceId: string): string {
  return deviceId.replace(/[^a-zA-Z0-9_-]/g, '-');
}

function normalizeUuidInput(value: string): string {
  return value.trim();
}

function formatLastTestPrint(timestamp?: number): string {
  if (!timestamp || Number.isNaN(timestamp)) {
    return 'Not tested yet';
  }

  return new Date(timestamp).toLocaleString();
}

function isLikelyAndroidEmulator(): boolean {
  if (Platform.OS !== 'android') {
    return false;
  }

  const constants = Platform.constants as {
    Brand?: string;
    Fingerprint?: string;
    Model?: string;
    Product?: string;
  };
  const fingerprint = (constants.Fingerprint ?? '').toLowerCase();
  const model = (constants.Model ?? '').toLowerCase();
  const brand = (constants.Brand ?? '').toLowerCase();
  const product = (constants.Product ?? '').toLowerCase();

  return (
    fingerprint.includes('generic') ||
    fingerprint.includes('emulator') ||
    model.includes('sdk') ||
    model.includes('emulator') ||
    brand.includes('generic') ||
    product.includes('sdk') ||
    product.includes('emulator')
  );
}

function defaultStatusMessage(transport: PrinterTransportType): string {
  if (transport === 'classic') {
    return 'Recommended for HPRT. Load paired Bluetooth printers, connect, then run a test strip.';
  }

  if (transport === 'ble') {
    return 'BLE mode: scan nearby BLE devices, connect, detect UUIDs, then run a test strip.';
  }

  return 'Wi-Fi and USB are queued for post-MVP. Use Classic or BLE for now.';
}

function resolveErrorMessage(error: unknown): string {
  if (error instanceof BleUnavailableError) {
    return 'BLE manager is unavailable here. Use a development build on Android/iOS device.';
  }

  if (error instanceof BlePermissionDeniedError) {
    return 'Bluetooth permission was denied. Please allow BLE permissions and try again.';
  }

  if (error instanceof BleOperationTimeoutError) {
    if (error.operation.toLowerCase().includes('connect')) {
      return `BLE connect timed out after ${error.timeoutMs}ms. Keep the printer close, awake, and try again.`;
    }

    if (error.operation.toLowerCase().includes('write')) {
      return `BLE write timed out after ${error.timeoutMs}ms. Try another write type from advanced settings.`;
    }

    return `${error.operation} timed out after ${error.timeoutMs}ms.`;
  }

  if (error instanceof ClassicPrinterUnavailableError) {
    return 'Bluetooth Classic module is unavailable. Use an Android development build on a physical device.';
  }

  if (error instanceof ClassicPrinterPermissionDeniedError) {
    return 'Nearby devices permission was denied. Please allow Bluetooth access and try again.';
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Unexpected printer error.';
}

function toTransportLabel(transport: PrinterTransportType): string {
  switch (transport) {
    case 'classic':
      return 'Classic';
    case 'ble':
      return 'BLE';
    case 'wifi':
      return 'Wi-Fi';
    case 'usb':
      return 'USB';
    default:
      return transport;
  }
}

export function PrinterSetupScreen({ navigation }: Props) {
  const { t } = useTranslation();

  const initialSettings = settingsStore.getSettings();
  const initialPrinterConfig = initialSettings.printerConfig;
  const [printerConfig, setPrinterConfig] = useState(initialPrinterConfig);
  const [printQuality, setPrintQuality] = useState<OperatorSettings['printQuality']>(initialSettings.printQuality);
  const [defaultThermalFilterPreset, setDefaultThermalFilterPreset] = useState<FilterPreset>(
    initialSettings.defaultThermalFilterPreset
  );
  const [eventNameInput, setEventNameInput] = useState(initialSettings.eventName);
  const [showEventNameOnStrip, setShowEventNameOnStrip] = useState(initialSettings.showEventNameOnStrip);
  const [showDateOnStrip, setShowDateOnStrip] = useState(initialSettings.showDateOnStrip);

  const [discoveredBlePrinters, setDiscoveredBlePrinters] = useState<BlePeripheralSummary[]>([]);
  const [bondedClassicPrinters, setBondedClassicPrinters] = useState<ClassicBondedPrinter[]>([]);

  const [selectedBlePrinterId, setSelectedBlePrinterId] = useState<string | null>(
    initialPrinterConfig.transport === 'ble' ? initialPrinterConfig.address || null : null
  );
  const [selectedClassicAddress, setSelectedClassicAddress] = useState<string | null>(
    initialPrinterConfig.transport === 'classic' ? initialPrinterConfig.address || null : null
  );

  const [connectedBlePrinterId, setConnectedBlePrinterId] = useState<string | null>(blePrinterService.getConnectedPeripheralId());
  const [connectedClassicAddress, setConnectedClassicAddress] = useState<string | null>(null);

  const [isLoadingClassic, setIsLoadingClassic] = useState(false);
  const [isScanningBle, setIsScanningBle] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [isTestingPrint, setIsTestingPrint] = useState(false);

  const [statusMessage, setStatusMessage] = useState(defaultStatusMessage(initialPrinterConfig.transport));

  const [showAdvancedBleOverride, setShowAdvancedBleOverride] = useState(false);
  const [manualServiceUUID, setManualServiceUUID] = useState(initialPrinterConfig.bleServiceUUID || '');
  const [manualCharacteristicUUID, setManualCharacteristicUUID] = useState(initialPrinterConfig.bleCharacteristicUUID || '');
  const [manualWriteType, setManualWriteType] = useState<NonNullable<PrinterConfig['bleWriteType']>>(
    initialPrinterConfig.bleWriteType ?? 'auto'
  );

  const [showClassicAdvanced, setShowClassicAdvanced] = useState(false);
  const [classicUuidInput, setClassicUuidInput] = useState(initialPrinterConfig.classicUuid || DEFAULT_CLASSIC_SPP_UUID);
  const [classicChannelInput, setClassicChannelInput] = useState(
    typeof initialPrinterConfig.classicChannel === 'number' ? String(initialPrinterConfig.classicChannel) : ''
  );

  const isBusy = isLoadingClassic || isScanningBle || isConnecting || isDisconnecting || isTestingPrint;

  const hasBleEndpoint = Boolean(printerConfig.bleServiceUUID && printerConfig.bleCharacteristicUUID);
  const hasVerifiedTestPrint = typeof printerConfig.lastTestPrintAt === 'number' && printerConfig.lastTestPrintAt > 0;
  const isBleConfigured = printerConfig.transport === 'ble' && Boolean(printerConfig.address && hasBleEndpoint);
  const isClassicConfigured = printerConfig.transport === 'classic' && Boolean(printerConfig.address);

  const canRunBleTests = printerConfig.transport === 'ble' && Boolean(printerConfig.address && hasBleEndpoint) && !isBusy;
  const canRunClassicTests = printerConfig.transport === 'classic' && Boolean(printerConfig.address) && !isBusy;

  const selectedBlePrinter = discoveredBlePrinters.find((peripheral) => peripheral.id === selectedBlePrinterId) ?? null;
  const selectedClassicPrinter =
    bondedClassicPrinters.find((printer) => printer.address === selectedClassicAddress) ?? null;

  const syncSettings = (nextSettings: OperatorSettings, syncBrandingDraft = true) => {
    setPrinterConfig(nextSettings.printerConfig);
    setPrintQuality(nextSettings.printQuality);
    setDefaultThermalFilterPreset(nextSettings.defaultThermalFilterPreset);
    if (syncBrandingDraft) {
      setShowEventNameOnStrip(nextSettings.showEventNameOnStrip);
      setShowDateOnStrip(nextSettings.showDateOnStrip);
      setEventNameInput(nextSettings.eventName);
    }
  };

  const updatePrinterConfig = (nextPrinterConfig: PrinterConfig) => {
    const next = settingsStore.updateSettings({
      printerConfig: nextPrinterConfig,
    });
    syncSettings(next, false);
  };

  const updateOperatorSettings = (updates: Partial<OperatorSettings>) => {
    const next = settingsStore.updateSettings(updates);
    const syncBrandingDraft =
      'eventName' in updates || 'showEventNameOnStrip' in updates || 'showDateOnStrip' in updates;
    syncSettings(next, syncBrandingDraft);
    return next;
  };

  const selectTransport = (transport: PrinterTransportType) => {
    updatePrinterConfig({
      ...printerConfig,
      transport,
      classicUuid: printerConfig.classicUuid || DEFAULT_CLASSIC_SPP_UUID,
    });

    if (transport === 'classic') {
      setSelectedClassicAddress(printerConfig.address || null);
    }

    if (transport === 'ble') {
      setSelectedBlePrinterId(printerConfig.address || null);
    }

    setStatusMessage(defaultStatusMessage(transport));
  };

  const selectPaper = (paperWidthMM: PaperWidthMM) => {
    updatePrinterConfig({
      ...printerConfig,
      paperWidthMM,
    });
  };

  const selectLayoutScale = (layoutScalePercent: number) => {
    updatePrinterConfig({
      ...printerConfig,
      layoutScalePercent,
    });
    setStatusMessage(
      layoutScalePercent === 100
        ? 'Strip fit set to Full width. This uses more of the printable area on 57/58mm rolls.'
        : layoutScalePercent === 92
          ? 'Strip fit set to Safe. Use this if your printer clips the left or right edges.'
          : 'Strip fit set to Balanced. Use this if Full width feels a little too tight.'
    );
  };

  const selectHorizontalOffset = (horizontalOffsetDots: number) => {
    updatePrinterConfig({
      ...printerConfig,
      horizontalOffsetDots,
    });
    setStatusMessage(
      horizontalOffsetDots === 0
        ? 'Horizontal alignment centered. Use this as the default calibration baseline.'
        : horizontalOffsetDots < 0
          ? `Horizontal alignment nudged left by ${Math.abs(horizontalOffsetDots)} dots. Use this if the strip prints too far right on paper.`
          : 'Horizontal alignment nudged right. Use this if the strip prints too far left on paper.'
    );
  };

  const selectTopFeed = (topFeedDots: number) => {
    updatePrinterConfig({
      ...printerConfig,
      topFeedDots,
    });
    setStatusMessage(
      topFeedDots === 0
        ? 'Top margin set to none. Add top space only if the strip feels cramped at the start.'
        : `Top margin set to ${topFeedDots} dots. This adds breathing room before the strip begins.`
    );
  };

  const selectBottomFeed = (bottomFeedDots: number) => {
    updatePrinterConfig({
      ...printerConfig,
      bottomFeedDots,
    });
    setStatusMessage(
      bottomFeedDots === 0
        ? 'Bottom feed spacing set to none. Increase this only if the strip ends too close to the tear line.'
        : `Bottom feed spacing set to ${bottomFeedDots} dots. This adds extra paper after the strip before cut.`
    );
  };

  const selectPrintQuality = (nextPrintQuality: OperatorSettings['printQuality']) => {
    updateOperatorSettings({ printQuality: nextPrintQuality });
    setStatusMessage(
      nextPrintQuality === 'high'
        ? 'High quality enabled. The app will add stronger contrast and sharpening before dithering.'
        : nextPrintQuality === 'draft'
          ? 'Draft quality enabled. This is faster, but the print will look flatter.'
          : 'Standard quality enabled. This balances speed and clarity.'
    );
  };

  const selectDefaultThermalFilterPreset = (nextFilterPreset: FilterPreset) => {
    updateOperatorSettings({ defaultThermalFilterPreset: nextFilterPreset });
    setStatusMessage(
      `Default thermal tune set to ${t(getThermalTuneLabelKey(nextFilterPreset))}. New sessions will start from this preset.`
    );
  };

  const toggleBrandingFlag = (field: 'showEventNameOnStrip' | 'showDateOnStrip') => {
    if (field === 'showEventNameOnStrip') {
      setShowEventNameOnStrip((current) => !current);
      return;
    }

    setShowDateOnStrip((current) => !current);
  };

  const applyBrandingSettings = () => {
    const nextEventName = eventNameInput.trim() || 'Photobooth';
    updateOperatorSettings({
      eventName: nextEventName,
      showDateOnStrip,
      showEventNameOnStrip,
    });
    setStatusMessage('Strip branding updated. Run a strip test to confirm spacing and legibility.');
  };

  const selectClassicPrinter = (printer: ClassicBondedPrinter) => {
    setSelectedClassicAddress(printer.address);
    updatePrinterConfig({
      ...printerConfig,
      address: printer.address,
      classicUuid: printerConfig.classicUuid || DEFAULT_CLASSIC_SPP_UUID,
    });
    setStatusMessage(`Selected ${printer.name} (${printer.address}).`);
  };

  const loadClassicPrinters = async () => {
    if (printerConfig.transport !== 'classic') {
      setStatusMessage('Switch transport to Bluetooth Classic to load paired printers.');
      return;
    }

    if (!classicPrinterService.isAvailable()) {
      setStatusMessage('Bluetooth Classic requires a physical Android device and development build.');
      return;
    }

    setIsLoadingClassic(true);
    setStatusMessage('Loading paired Bluetooth printers...');

    try {
      const [pairedPrinters, activeAddress] = await Promise.all([
        classicPrinterService.getBondedDevices(),
        classicPrinterService.refreshConnectedAddress().catch(() => null),
      ]);

      setBondedClassicPrinters(pairedPrinters);
      setConnectedClassicAddress(activeAddress);

      if (pairedPrinters.length === 0) {
        setStatusMessage('No paired printers found. Pair your printer in Android Bluetooth settings first, then refresh.');
      } else {
        setStatusMessage(`Found ${pairedPrinters.length} paired Bluetooth printer(s). Select one and connect.`);
      }
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error));
    } finally {
      setIsLoadingClassic(false);
    }
  };

  const connectSelectedClassicPrinter = async () => {
    if (printerConfig.transport !== 'classic') {
      setStatusMessage('Switch transport to Bluetooth Classic first.');
      return;
    }

    if (!selectedClassicAddress) {
      setStatusMessage('Select a paired printer first.');
      return;
    }

    setIsConnecting(true);
    setStatusMessage('Connecting to selected paired printer...');

    try {
      const resolvedUuid = normalizeUuidInput(printerConfig.classicUuid || classicUuidInput) || DEFAULT_CLASSIC_SPP_UUID;
      await classicPrinterService.connect({
        address: selectedClassicAddress,
        uuid: resolvedUuid,
        channel: printerConfig.classicChannel,
      });

      setConnectedClassicAddress(selectedClassicAddress);
      updatePrinterConfig({
        ...printerConfig,
        transport: 'classic',
        address: selectedClassicAddress,
        classicUuid: resolvedUuid,
      });

      setStatusMessage(`Connected to ${selectedClassicPrinter?.name ?? selectedClassicAddress}.`);
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error));
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectClassicPrinter = async () => {
    if (!connectedClassicAddress) {
      setStatusMessage('No active Bluetooth Classic connection.');
      return;
    }

    setIsDisconnecting(true);
    setStatusMessage('Disconnecting printer...');

    try {
      await classicPrinterService.disconnect();
      setConnectedClassicAddress(null);
      setStatusMessage('Printer disconnected.');
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error));
    } finally {
      setIsDisconnecting(false);
    }
  };

  const selectBlePrinter = (peripheral: BlePeripheralSummary) => {
    setSelectedBlePrinterId(peripheral.id);
    updatePrinterConfig({
      ...printerConfig,
      address: peripheral.id,
    });
    setStatusMessage(`Selected ${peripheral.name} (${peripheral.id}).`);
  };

  const scanBlePrinters = async () => {
    if (printerConfig.transport !== 'ble') {
      setStatusMessage('Switch transport to BLE to scan printers.');
      return;
    }

    if (isLikelyAndroidEmulator()) {
      setStatusMessage('BLE scan is not supported on Android emulator. Please run this on a physical Android phone/tablet.');
      return;
    }

    setIsScanningBle(true);
    setStatusMessage('Scanning nearby BLE devices...');

    try {
      const peripherals = await blePrinterService.scan(5);
      setDiscoveredBlePrinters(peripherals);

      if (peripherals.length === 0) {
        setStatusMessage(
          'No BLE printers found. Keep printer ON and close, then scan again. If your HPRT appears in Android Bluetooth settings but not here, use Bluetooth Classic mode.'
        );
      } else {
        setStatusMessage(`Found ${peripherals.length} BLE device(s). Select one and connect.`);
      }
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error));
    } finally {
      setIsScanningBle(false);
    }
  };

  const connectSelectedBlePrinter = async () => {
    if (!selectedBlePrinterId) {
      setStatusMessage('Select a BLE printer first.');
      return;
    }

    setIsConnecting(true);
    setStatusMessage('Connecting to selected BLE printer...');

    try {
      await blePrinterService.connect(selectedBlePrinterId);
      const writableCharacteristics = await blePrinterService.discoverWritableCharacteristics(selectedBlePrinterId);
      const preferredCharacteristic = selectPreferredWritableCharacteristic(writableCharacteristics);

      if (!preferredCharacteristic) {
        throw new Error('Connected, but no writable BLE characteristic was found on this device.');
      }

      const writeType = preferredCharacteristic.canWriteWithoutResponse ? 'withoutResponse' : 'withResponse';
      setConnectedBlePrinterId(selectedBlePrinterId);
      updatePrinterConfig({
        ...printerConfig,
        transport: 'ble',
        address: selectedBlePrinterId,
        bleServiceUUID: preferredCharacteristic.serviceUUID,
        bleCharacteristicUUID: preferredCharacteristic.characteristicUUID,
        bleWriteType: writeType,
      });
      setManualServiceUUID(preferredCharacteristic.serviceUUID);
      setManualCharacteristicUUID(preferredCharacteristic.characteristicUUID);
      setManualWriteType(writeType);
      setStatusMessage(
        `Connected. Selected best characteristic from ${writableCharacteristics.length} writable option(s). Service ${preferredCharacteristic.serviceUUID}, characteristic ${preferredCharacteristic.characteristicUUID}, write type ${writeType}.`
      );
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error));
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectBlePrinter = async () => {
    if (!connectedBlePrinterId) {
      setStatusMessage('No active BLE connection.');
      return;
    }

    setIsDisconnecting(true);
    setStatusMessage('Disconnecting printer...');

    try {
      await blePrinterService.disconnect(connectedBlePrinterId);
      setConnectedBlePrinterId(null);
      setStatusMessage('Printer disconnected.');
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error));
    } finally {
      setIsDisconnecting(false);
    }
  };

  const applyClassicAdvancedSettings = () => {
    const uuid = normalizeUuidInput(classicUuidInput) || DEFAULT_CLASSIC_SPP_UUID;
    const channelText = classicChannelInput.trim();

    let channel: number | undefined;
    if (channelText.length > 0) {
      const parsed = Number.parseInt(channelText, 10);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        setStatusMessage('Classic channel must be a positive number. Leave blank to auto-detect.');
        return;
      }
      channel = parsed;
    }

    updatePrinterConfig({
      ...printerConfig,
      classicUuid: uuid,
      classicChannel: channel,
    });

    setClassicUuidInput(uuid);
    setClassicChannelInput(channel ? String(channel) : '');
    setStatusMessage(`Classic settings saved. UUID ${uuid}${channel ? `, channel ${channel}` : ''}.`);
  };

  const applyManualBleOverride = () => {
    const serviceUUID = normalizeUuidInput(manualServiceUUID);
    const characteristicUUID = normalizeUuidInput(manualCharacteristicUUID);

    if (!serviceUUID || !characteristicUUID) {
      setStatusMessage('Provide both service UUID and characteristic UUID before applying override.');
      return;
    }

    const nextAddress = selectedBlePrinterId ?? printerConfig.address;
    updatePrinterConfig({
      ...printerConfig,
      address: nextAddress,
      bleServiceUUID: serviceUUID,
      bleCharacteristicUUID: characteristicUUID,
      bleWriteType: manualWriteType,
    });

    setManualServiceUUID(serviceUUID);
    setManualCharacteristicUUID(characteristicUUID);
    setStatusMessage(`Manual BLE override saved. Service ${serviceUUID}, characteristic ${characteristicUUID}, write type ${manualWriteType}.`);
  };

  const ensureClassicReadyForTestWrite = async (): Promise<ReadyClassicPrinterConfig> => {
    const latestPrinterConfig = settingsStore.getSettings().printerConfig;

    if (latestPrinterConfig.transport !== 'classic') {
      throw new Error('Switch transport to Bluetooth Classic before test printing.');
    }

    if (!latestPrinterConfig.address) {
      throw new Error('Select a Bluetooth Classic printer first.');
    }

    if (!classicPrinterService.isAvailable()) {
      throw new Error('Bluetooth Classic module is unavailable. Use a physical Android device with development build.');
    }

    if (classicPrinterService.getConnectedAddress() !== latestPrinterConfig.address) {
      await classicPrinterService.connect({
        address: latestPrinterConfig.address,
        uuid: latestPrinterConfig.classicUuid || DEFAULT_CLASSIC_SPP_UUID,
        channel: latestPrinterConfig.classicChannel,
      });
      setConnectedClassicAddress(latestPrinterConfig.address);
    }

    return {
      ...latestPrinterConfig,
      transport: 'classic',
      address: latestPrinterConfig.address,
    };
  };

  const ensureBleReadyForTestWrite = async (): Promise<ReadyBlePrinterConfig> => {
    const latestPrinterConfig = settingsStore.getSettings().printerConfig;

    if (latestPrinterConfig.transport !== 'ble') {
      throw new Error('Switch transport to BLE before test printing.');
    }

    if (!latestPrinterConfig.address || !latestPrinterConfig.bleServiceUUID || !latestPrinterConfig.bleCharacteristicUUID) {
      throw new Error('Connect a BLE printer first so service and characteristic UUIDs can be detected.');
    }

    if (blePrinterService.getConnectedPeripheralId() !== latestPrinterConfig.address) {
      await blePrinterService.connect(latestPrinterConfig.address);
      setConnectedBlePrinterId(latestPrinterConfig.address);
    }

    return {
      ...latestPrinterConfig,
      transport: 'ble',
      address: latestPrinterConfig.address,
      bleServiceUUID: latestPrinterConfig.bleServiceUUID,
      bleCharacteristicUUID: latestPrinterConfig.bleCharacteristicUUID,
    };
  };

  const runTestPrint = async () => {
    setIsTestingPrint(true);
    setStatusMessage('Sending test print...');

    try {
      if (printerConfig.transport === 'classic') {
        const latestPrinterConfig = await ensureClassicReadyForTestWrite();
        await classicPrinterService.write(buildEscPosTestPrintPayload());

        updatePrinterConfig({
          ...latestPrinterConfig,
          lastTestPrintAt: Date.now(),
        });
        setStatusMessage('Classic test print command sent successfully.');
        return;
      }

      if (printerConfig.transport === 'ble') {
        const latestPrinterConfig = await ensureBleReadyForTestWrite();
        await blePrinterService.write(buildEscPosTestPrintPayload(), {
          peripheralId: latestPrinterConfig.address,
          serviceUUID: latestPrinterConfig.bleServiceUUID,
          characteristicUUID: latestPrinterConfig.bleCharacteristicUUID,
          writeType: latestPrinterConfig.bleWriteType ?? 'auto',
        });

        updatePrinterConfig({
          ...latestPrinterConfig,
          lastTestPrintAt: Date.now(),
        });
        setStatusMessage('BLE test print command sent successfully.');
        return;
      }

      setStatusMessage('Switch transport to Classic or BLE to run a test print.');
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error));
    } finally {
      setIsTestingPrint(false);
    }
  };

  const runTestStripPipeline = async () => {
    setIsTestingPrint(true);
    setStatusMessage('Rendering and sending a strip pipeline test...');

    try {
      const { printManager } = await import('../modules/print/PrintManager');

      if (printerConfig.transport === 'classic') {
        const latestPrinterConfig = await ensureClassicReadyForTestWrite();
        const { ClassicThermalAdapter } = await import('../modules/print/adapters/ClassicThermalAdapter');

        printManager.registerAdapter(new ClassicThermalAdapter());
        await printManager.print({
          id: `printer-setup-strip-test-${Date.now()}`,
          mode: 'thermal',
          copies: 1,
          layout: 'classic',
          sourceUris: [''],
          filterPreset: defaultThermalFilterPreset,
        });

        updatePrinterConfig({
          ...latestPrinterConfig,
          lastTestPrintAt: Date.now(),
        });
        setStatusMessage('Classic strip pipeline test sent successfully.');
        return;
      }

      if (printerConfig.transport === 'ble') {
        const latestPrinterConfig = await ensureBleReadyForTestWrite();
        const { BleThermalAdapter } = await import('../modules/print/adapters/BleThermalAdapter');

        printManager.registerAdapter(new BleThermalAdapter());
        await printManager.print({
          id: `printer-setup-strip-test-${Date.now()}`,
          mode: 'thermal',
          copies: 1,
          layout: 'classic',
          sourceUris: [''],
          filterPreset: defaultThermalFilterPreset,
        });

        updatePrinterConfig({
          ...latestPrinterConfig,
          lastTestPrintAt: Date.now(),
        });
        setStatusMessage('BLE strip pipeline test sent successfully.');
        return;
      }

      setStatusMessage('Switch transport to Classic or BLE to run strip pipeline test.');
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error));
    } finally {
      setIsTestingPrint(false);
    }
  };

  return (
    <ScreenFrame subtitle="Set up your thermal printer in 3 quick steps" title={t('printerSetup.title')}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.group}>
          <Text style={styles.groupTitle}>Transport</Text>
          <Text style={styles.statusText}>Use Bluetooth Classic for most HPRT printers. BLE is available for BLE-only models.</Text>
          <View style={styles.rowWrap}>
            {TRANSPORTS.map((transport) => (
              <Pressable
                key={transport}
                onPress={() => selectTransport(transport)}
                style={[styles.chip, printerConfig.transport === transport && styles.selectedChip]}
                testID={`printer-transport-${transport}-chip`}
              >
                <SelectionCheckmark size="sm" visible={printerConfig.transport === transport} />
                <Text style={styles.chipLabel}>{toTransportLabel(transport)}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.groupTitle}>Paper width</Text>
          <View style={styles.rowWrap}>
            {PAPER_WIDTHS.map((paper) => (
              <Pressable
                key={paper}
                onPress={() => selectPaper(paper)}
                style={[styles.chip, printerConfig.paperWidthMM === paper && styles.selectedChip]}
                testID={`printer-paper-${paper}-chip`}
              >
                <SelectionCheckmark size="sm" visible={printerConfig.paperWidthMM === paper} />
                <Text style={styles.chipLabel}>{paper}mm</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.groupTitle}>Strip tuning</Text>
          <Text style={styles.statusText}>Start with Balanced. Then use alignment controls to center the strip on the selected paper size instead of forcing scale to do all the correction work.</Text>

          <Text style={styles.fieldLabel}>Strip fit</Text>
          <View style={styles.rowWrap}>
            {STRIP_SCALE_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => selectLayoutScale(option.value)}
                style={[styles.chip, (printerConfig.layoutScalePercent ?? 100) === option.value && styles.selectedChip]}
                testID={`printer-strip-fit-${option.value}-chip`}
              >
                <SelectionCheckmark size="sm" visible={(printerConfig.layoutScalePercent ?? 100) === option.value} />
                <Text style={styles.chipLabel}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.helperText}>Safe = smaller image. Fill = wider image. Balanced is the default calibration target.</Text>

          <Text style={styles.fieldLabel}>Horizontal alignment</Text>
          <View style={styles.rowWrap}>
            {HORIZONTAL_OFFSET_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => selectHorizontalOffset(option.value)}
                style={[styles.chip, (printerConfig.horizontalOffsetDots ?? 0) === option.value && styles.selectedChip]}
                testID={`printer-horizontal-offset-${option.value}-chip`}
              >
                <SelectionCheckmark size="sm" visible={(printerConfig.horizontalOffsetDots ?? 0) === option.value} />
                <Text style={styles.chipLabel}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.helperText}>Use this only to nudge the whole strip left or right after paper size and strip fit are correct.</Text>

          <Text style={styles.fieldLabel}>Top margin</Text>
          <View style={styles.rowWrap}>
            {FEED_OPTIONS.map((option) => (
              <Pressable
                key={`top-${option.value}`}
                onPress={() => selectTopFeed(option.value)}
                style={[styles.chip, (printerConfig.topFeedDots ?? 0) === option.value && styles.selectedChip]}
                testID={`printer-top-feed-${option.value}-chip`}
              >
                <SelectionCheckmark size="sm" visible={(printerConfig.topFeedDots ?? 0) === option.value} />
                <Text style={styles.chipLabel}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.helperText}>Adds blank paper before the strip begins. Keep this at None unless the start feels cramped.</Text>

          <Text style={styles.fieldLabel}>Bottom feed</Text>
          <View style={styles.rowWrap}>
            {FEED_OPTIONS.map((option) => (
              <Pressable
                key={`bottom-${option.value}`}
                onPress={() => selectBottomFeed(option.value)}
                style={[styles.chip, (printerConfig.bottomFeedDots ?? 0) === option.value && styles.selectedChip]}
                testID={`printer-bottom-feed-${option.value}-chip`}
              >
                <SelectionCheckmark size="sm" visible={(printerConfig.bottomFeedDots ?? 0) === option.value} />
                <Text style={styles.chipLabel}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.helperText}>Adds extra paper after the strip before cut. Useful if the footer feels too close to the tear line.</Text>

          <Text style={styles.fieldLabel}>Print quality</Text>
          <View style={styles.rowWrap}>
            {PRINT_QUALITY_OPTIONS.map((quality) => (
              <Pressable
                key={quality}
                onPress={() => selectPrintQuality(quality)}
                style={[styles.chip, printQuality === quality && styles.selectedChip]}
                testID={`printer-print-quality-${quality}-chip`}
              >
                <SelectionCheckmark size="sm" visible={printQuality === quality} />
                <Text style={styles.chipLabel}>{quality === 'high' ? 'High clarity' : quality === 'standard' ? 'Standard' : 'Draft'}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.helperText}>High clarity boosts contrast and edge definition before the thermal dithering pass.</Text>

          <Text style={styles.fieldLabel}>Default thermal tune</Text>
          <View style={styles.rowWrap}>
            {THERMAL_TUNING_OPTIONS.map((filterPreset) => (
              <Pressable
                key={filterPreset}
                onPress={() => selectDefaultThermalFilterPreset(filterPreset)}
                style={[styles.chip, defaultThermalFilterPreset === filterPreset && styles.selectedChip]}
                testID={`printer-default-thermal-${filterPreset}-chip`}
              >
                <SelectionCheckmark size="sm" visible={defaultThermalFilterPreset === filterPreset} />
                <Text style={styles.chipLabel}>{t(getThermalTuneLabelKey(filterPreset))}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.helperText}>This is the starting preset for new sessions and admin strip pipeline tests.</Text>
        </View>

        <View style={styles.group}>
          <Text style={styles.groupTitle}>Strip branding</Text>
          <Text style={styles.statusText}>Reserve a small footer for the event name and date so the strip feels intentional instead of bare.</Text>
          <TextInput
            autoCapitalize="words"
            autoCorrect={false}
            editable={!isBusy}
            onChangeText={setEventNameInput}
            placeholder="Event or brand name"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            testID="printer-branding-event-input"
            value={eventNameInput}
          />
          <View style={styles.rowWrap}>
            <Pressable
              onPress={() => toggleBrandingFlag('showEventNameOnStrip')}
              style={[styles.chip, showEventNameOnStrip && styles.selectedChip]}
              testID="printer-branding-event-chip"
            >
              <SelectionCheckmark size="sm" visible={showEventNameOnStrip} />
              <Text style={styles.chipLabel}>Show event name</Text>
            </Pressable>
            <Pressable
              onPress={() => toggleBrandingFlag('showDateOnStrip')}
              style={[styles.chip, showDateOnStrip && styles.selectedChip]}
              testID="printer-branding-date-chip"
            >
              <SelectionCheckmark size="sm" visible={showDateOnStrip} />
              <Text style={styles.chipLabel}>Show date</Text>
            </Pressable>
          </View>
          <PrimaryButton
            disabled={isBusy}
            label="Save strip branding"
            onPress={applyBrandingSettings}
            testID="printer-branding-save-button"
          />
        </View>

        {printerConfig.transport === 'classic' ? (
          <View style={styles.group}>
            <View style={[styles.statusBanner, isClassicConfigured ? styles.statusBannerReady : styles.statusBannerPending]}>
              <Text style={styles.statusBannerTitle}>
                {hasVerifiedTestPrint ? 'Printer ready for sessions' : isClassicConfigured ? 'Printer selected' : 'Setup needed'}
              </Text>
              <Text style={styles.statusText}>{statusMessage}</Text>
            </View>

            <View style={styles.stepCard}>
              <Text style={styles.stepTitle}>Step 1: Load paired printers</Text>
              <Text style={styles.statusText}>Pair printer in Android Bluetooth settings first, then refresh this list.</Text>
              <PrimaryButton
                disabled={isBusy}
                label={isLoadingClassic ? 'Loading paired printers...' : 'Load paired printers'}
                onPress={loadClassicPrinters}
                testID="printer-load-classic-button"
              />

              <View style={styles.list}>
                {bondedClassicPrinters.length === 0 ? (
                  <Text style={styles.emptyText}>No paired printers loaded yet.</Text>
                ) : (
                  bondedClassicPrinters.map((printer) => {
                    const isSelected = selectedClassicAddress === printer.address;
                    const isConnected = connectedClassicAddress === printer.address;

                    return (
                      <Pressable
                        key={printer.address}
                        onPress={() => selectClassicPrinter(printer)}
                        style={[styles.peripheralRow, isSelected && styles.selectedChip, isConnected && styles.connectedRow]}
                        testID={`printer-classic-device-${sanitizeDeviceId(printer.address)}`}
                      >
                        <SelectionCheckmark visible={isSelected} />
                        <Text style={styles.peripheralName}>{printer.name}</Text>
                        <Text style={styles.peripheralMeta}>{printer.address}</Text>
                        <Text style={[styles.peripheralState, isConnected && styles.connectedValue]}>
                          {isConnected ? 'Connected' : isSelected ? 'Selected' : 'Tap to select'}
                        </Text>
                      </Pressable>
                    );
                  })
                )}
              </View>

              <Text style={styles.helperText}>
                {selectedClassicPrinter
                  ? `Selected printer: ${selectedClassicPrinter.name}`
                  : 'No paired printer selected yet. Select one from the list above.'}
              </Text>
            </View>

            <View style={styles.stepCard}>
              <Text style={styles.stepTitle}>Step 2: Connect printer</Text>
              <View style={styles.stepActions}>
                <PrimaryButton
                  disabled={!selectedClassicAddress || isBusy}
                  label={isConnecting ? 'Connecting...' : 'Connect selected printer'}
                  onPress={connectSelectedClassicPrinter}
                  testID="printer-connect-classic-button"
                />
                <GhostButton
                  disabled={!connectedClassicAddress || isBusy}
                  label={isDisconnecting ? 'Disconnecting...' : 'Disconnect current printer'}
                  onPress={disconnectClassicPrinter}
                  testID="printer-disconnect-classic-button"
                />
              </View>
              <Text style={styles.helperText}>
                {connectedClassicAddress ? `Connected: ${connectedClassicAddress}` : 'Not connected yet.'}
              </Text>
            </View>

            <View style={styles.uuidCard}>
              <Text style={styles.groupTitle}>Classic endpoint</Text>
              <Text style={styles.uuidLabel}>Address</Text>
              <Text style={styles.uuidValue}>{printerConfig.address || 'Not selected yet'}</Text>
              <Text style={styles.uuidLabel}>UUID</Text>
              <Text style={styles.uuidValue}>{printerConfig.classicUuid || DEFAULT_CLASSIC_SPP_UUID}</Text>
              <Text style={styles.uuidLabel}>Channel</Text>
              <Text style={styles.uuidValue}>{printerConfig.classicChannel ? String(printerConfig.classicChannel) : 'Auto'}</Text>
              <Text style={styles.uuidLabel}>Last successful test</Text>
              <Text style={styles.uuidValue}>{formatLastTestPrint(printerConfig.lastTestPrintAt)}</Text>
            </View>

            <View style={styles.stepCard}>
              <Text style={styles.stepTitle}>Step 3: Run a test print</Text>
              <View style={styles.stepActions}>
                <PrimaryButton
                  disabled={!canRunClassicTests}
                  label={isTestingPrint ? 'Printing strip test...' : 'Test strip print (recommended)'}
                  onPress={runTestStripPipeline}
                  testID="printer-test-strip-button"
                />
                <GhostButton
                  disabled={!canRunClassicTests}
                  label={isTestingPrint ? 'Working...' : 'Test text print'}
                  onPress={runTestPrint}
                  testID="printer-test-print-button"
                />
              </View>
              {!canRunClassicTests ? <Text style={styles.statusText}>Connect a printer before running tests.</Text> : null}
            </View>

            <Pressable
              onPress={() => setShowClassicAdvanced((previous) => !previous)}
              style={styles.advancedToggle}
              testID="printer-classic-advanced-toggle"
            >
              <Text style={styles.advancedToggleTitle}>
                {showClassicAdvanced ? 'Hide advanced classic settings' : 'Show advanced classic settings'}
              </Text>
              <Text style={styles.advancedToggleHint}>Only use this if connection fails with default settings.</Text>
            </Pressable>

            {showClassicAdvanced ? (
              <View style={styles.overrideCard}>
                <Text style={styles.groupTitle}>Manual Classic settings</Text>
                <Text style={styles.statusText}>Default UUID works for most printers. Channel is optional.</Text>
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isBusy}
                  onChangeText={setClassicUuidInput}
                  placeholder="UUID"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  testID="printer-classic-uuid-input"
                  value={classicUuidInput}
                />
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isBusy}
                  keyboardType="number-pad"
                  onChangeText={setClassicChannelInput}
                  placeholder="Channel (optional, e.g. 1)"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  testID="printer-classic-channel-input"
                  value={classicChannelInput}
                />
                <PrimaryButton
                  disabled={isBusy}
                  label="Apply classic settings"
                  onPress={applyClassicAdvancedSettings}
                  testID="printer-apply-classic-button"
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {printerConfig.transport === 'ble' ? (
          <View style={styles.group}>
            <View style={[styles.statusBanner, isBleConfigured ? styles.statusBannerReady : styles.statusBannerPending]}>
              <Text style={styles.statusBannerTitle}>
                {hasVerifiedTestPrint ? 'Printer ready for sessions' : isBleConfigured ? 'Printer connected' : 'Setup needed'}
              </Text>
              <Text style={styles.statusText}>{statusMessage}</Text>
            </View>

            <View style={styles.stepCard}>
              <Text style={styles.stepTitle}>Step 1: Scan and select BLE printer</Text>
              <Text style={styles.statusText}>Keep your printer ON and close to this device, then scan.</Text>
              <PrimaryButton
                disabled={isBusy}
                label={isScanningBle ? 'Scanning for BLE printers...' : 'Scan for BLE printers'}
                onPress={scanBlePrinters}
                testID="printer-scan-button"
              />

              <View style={styles.list}>
                {discoveredBlePrinters.length === 0 ? (
                  <Text style={styles.emptyText}>No BLE printers found yet. Try scanning again after a few seconds.</Text>
                ) : (
                  discoveredBlePrinters.map((peripheral) => {
                    const isSelected = selectedBlePrinterId === peripheral.id;
                    const isConnected = connectedBlePrinterId === peripheral.id;
                    return (
                      <Pressable
                        key={peripheral.id}
                        onPress={() => selectBlePrinter(peripheral)}
                        style={[styles.peripheralRow, isSelected && styles.selectedChip, isConnected && styles.connectedRow]}
                        testID={`printer-device-${sanitizeDeviceId(peripheral.id)}`}
                      >
                        <SelectionCheckmark visible={isSelected} />
                        <Text style={styles.peripheralName}>{peripheral.name}</Text>
                        <Text style={styles.peripheralMeta}>{peripheral.id}</Text>
                        <Text style={styles.peripheralMeta}>Signal {peripheral.rssi}</Text>
                        <Text style={[styles.peripheralState, isConnected && styles.connectedValue]}>
                          {isConnected ? 'Connected' : isSelected ? 'Selected' : 'Tap to select'}
                        </Text>
                      </Pressable>
                    );
                  })
                )}
              </View>

              <Text style={styles.helperText}>
                {selectedBlePrinter
                  ? `Selected printer: ${selectedBlePrinter.name}`
                  : 'No BLE printer selected yet. Select one from the list above.'}
              </Text>
            </View>

            <View style={styles.stepCard}>
              <Text style={styles.stepTitle}>Step 2: Connect printer</Text>
              <View style={styles.stepActions}>
                <PrimaryButton
                  disabled={!selectedBlePrinterId || isBusy}
                  label={isConnecting ? 'Connecting...' : 'Connect selected printer'}
                  onPress={connectSelectedBlePrinter}
                  testID="printer-connect-button"
                />
                <GhostButton
                  disabled={!connectedBlePrinterId || isBusy}
                  label={isDisconnecting ? 'Disconnecting...' : 'Disconnect current printer'}
                  onPress={disconnectBlePrinter}
                  testID="printer-disconnect-button"
                />
              </View>
              <Text style={styles.helperText}>{connectedBlePrinterId ? `Connected: ${connectedBlePrinterId}` : 'Not connected yet.'}</Text>
            </View>

            <View style={styles.uuidCard}>
              <Text style={styles.groupTitle}>Detected BLE endpoint</Text>
              <Text style={styles.uuidLabel}>Service UUID</Text>
              <Text style={styles.uuidValue}>{printerConfig.bleServiceUUID || 'Not detected yet'}</Text>
              <Text style={styles.uuidLabel}>Characteristic UUID</Text>
              <Text style={styles.uuidValue}>{printerConfig.bleCharacteristicUUID || 'Not detected yet'}</Text>
              <Text style={styles.uuidLabel}>Write type</Text>
              <Text style={styles.uuidValue}>{printerConfig.bleWriteType || 'auto'}</Text>
              <Text style={styles.uuidLabel}>Last successful test</Text>
              <Text style={styles.uuidValue}>{formatLastTestPrint(printerConfig.lastTestPrintAt)}</Text>
            </View>

            <View style={styles.stepCard}>
              <Text style={styles.stepTitle}>Step 3: Run a test print</Text>
              <View style={styles.stepActions}>
                <PrimaryButton
                  disabled={!canRunBleTests}
                  label={isTestingPrint ? 'Printing strip test...' : 'Test strip print (recommended)'}
                  onPress={runTestStripPipeline}
                  testID="printer-test-strip-button"
                />
                <GhostButton
                  disabled={!canRunBleTests}
                  label={isTestingPrint ? 'Working...' : 'Test text print'}
                  onPress={runTestPrint}
                  testID="printer-test-print-button"
                />
              </View>
              {!canRunBleTests ? <Text style={styles.statusText}>Connect a printer and detect UUIDs before running tests.</Text> : null}
            </View>

            <Pressable
              onPress={() => setShowAdvancedBleOverride((previous) => !previous)}
              style={styles.advancedToggle}
              testID="printer-advanced-toggle"
            >
              <Text style={styles.advancedToggleTitle}>{showAdvancedBleOverride ? 'Hide advanced BLE settings' : 'Show advanced BLE settings'}</Text>
              <Text style={styles.advancedToggleHint}>Manual UUID override (only if auto-detection fails)</Text>
            </Pressable>

            {showAdvancedBleOverride ? (
              <View style={styles.overrideCard}>
                <Text style={styles.groupTitle}>Manual BLE override</Text>
                <Text style={styles.statusText}>Use this only when your printer does not work after normal scan + connect.</Text>
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isBusy}
                  onChangeText={setManualServiceUUID}
                  placeholder="Service UUID"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  testID="printer-service-uuid-input"
                  value={manualServiceUUID}
                />
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isBusy}
                  onChangeText={setManualCharacteristicUUID}
                  placeholder="Characteristic UUID"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  testID="printer-characteristic-uuid-input"
                  value={manualCharacteristicUUID}
                />
                <View style={styles.rowWrap}>
                  {BLE_WRITE_TYPES.map((writeType) => (
                    <Pressable
                      key={writeType}
                      onPress={() => setManualWriteType(writeType)}
                      style={[styles.chip, manualWriteType === writeType && styles.selectedChip]}
                      testID={`printer-write-type-${writeType}-chip`}
                    >
                      <SelectionCheckmark size="sm" visible={manualWriteType === writeType} />
                      <Text style={styles.chipLabel}>
                        {writeType === 'withoutResponse' ? 'No response' : writeType === 'withResponse' ? 'With response' : 'Auto'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <PrimaryButton
                  disabled={isBusy}
                  label="Apply override"
                  onPress={applyManualBleOverride}
                  testID="printer-apply-override-button"
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {printerConfig.transport !== 'classic' && printerConfig.transport !== 'ble' ? (
          <View style={styles.group}>
            <Text style={styles.groupTitle}>Transport status</Text>
            <Text style={styles.statusText}>Wi-Fi and USB flows are planned post-MVP. Use Bluetooth Classic or BLE for thermal printing.</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.actions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.goBack()} testID="printer-back-button" />
        <PrimaryButton label="Save & close" onPress={() => navigation.goBack()} testID="printer-save-button" />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  group: {
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(200,214,245,0.14)',
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  groupTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  fieldLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  statusBanner: {
    borderRadius: 12,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.sm,
  },
  statusBannerPending: {
    backgroundColor: colors.bgSurface,
    borderColor: 'rgba(200,214,245,0.2)',
  },
  statusBannerReady: {
    backgroundColor: 'rgba(56,185,120,0.12)',
    borderColor: 'rgba(56,185,120,0.45)',
  },
  statusBannerTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  stepCard: {
    backgroundColor: colors.bgSurface,
    borderColor: 'rgba(200,214,245,0.2)',
    borderRadius: 12,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.sm,
  },
  stepTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  stepActions: {
    gap: spacing.sm,
  },
  helperText: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    borderColor: 'rgba(200,214,245,0.2)',
    borderRadius: 999,
    borderWidth: 1,
    flexGrow: 1,
    minHeight: 44,
    minWidth: 120,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  selectedChip: {
    borderColor: colors.accentGlow,
    borderWidth: 1.5,
  },
  chipLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  statusText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  uuidCard: {
    backgroundColor: colors.bgSurface,
    borderColor: 'rgba(200,214,245,0.2)',
    borderRadius: 12,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.sm,
  },
  overrideCard: {
    backgroundColor: colors.bgSurface,
    borderColor: 'rgba(200,214,245,0.2)',
    borderRadius: 12,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.sm,
  },
  advancedToggle: {
    backgroundColor: colors.bgSurface,
    borderColor: 'rgba(200,214,245,0.2)',
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
    padding: spacing.sm,
  },
  advancedToggleTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  advancedToggleHint: {
    color: colors.textMuted,
    fontSize: 12,
  },
  input: {
    backgroundColor: colors.bgPrimary,
    borderColor: 'rgba(200,214,245,0.2)',
    borderRadius: 12,
    borderWidth: 1,
    color: colors.textPrimary,
    fontSize: 13,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
  },
  uuidLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  uuidValue: {
    color: colors.textPrimary,
    fontSize: 12,
  },
  list: {
    gap: spacing.sm,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  peripheralRow: {
    backgroundColor: colors.bgSurface,
    borderColor: 'rgba(200,214,245,0.2)',
    borderRadius: 12,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.sm,
  },
  connectedRow: {
    borderColor: colors.success,
  },
  peripheralName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  peripheralMeta: {
    color: colors.textMuted,
    fontSize: 12,
  },
  peripheralState: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  connectedValue: {
    color: colors.success,
  },
  actions: {
    gap: spacing.md,
    marginTop: spacing.md,
    paddingBottom: spacing.md,
  },
});
