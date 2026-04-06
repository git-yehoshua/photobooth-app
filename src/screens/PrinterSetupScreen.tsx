import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
import { buildEscPosTestPrintPayload } from '../modules/print/thermal/escpos';
import { settingsStore } from '../modules/settings/SettingsStore';
import type { PaperWidthMM, PrinterConfig, PrinterTransportType } from '../types';

type Props = NativeStackScreenProps<AdminStackParamList, 'PrinterSetup'>;

const TRANSPORTS: PrinterTransportType[] = ['ble', 'wifi', 'usb'];
const PAPER_WIDTHS: PaperWidthMM[] = [57, 80];
const BLE_WRITE_TYPES: NonNullable<PrinterConfig['bleWriteType']>[] = ['auto', 'withoutResponse', 'withResponse'];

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
      return `BLE write timed out after ${error.timeoutMs}ms. Try a lower chunk size or choose another write type.`;
    }
    return `${error.operation} timed out after ${error.timeoutMs}ms.`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Unexpected BLE error.';
}

export function PrinterSetupScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const [printerConfig, setPrinterConfig] = useState(settingsStore.getSettings().printerConfig);
  const [discoveredPrinters, setDiscoveredPrinters] = useState<BlePeripheralSummary[]>([]);
  const [selectedPrinterId, setSelectedPrinterId] = useState<string | null>(printerConfig.address || null);
  const [connectedPrinterId, setConnectedPrinterId] = useState<string | null>(blePrinterService.getConnectedPeripheralId());
  const [isScanning, setIsScanning] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [isTestingPrint, setIsTestingPrint] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Choose BLE transport, scan for printers, then connect.');
  const [manualServiceUUID, setManualServiceUUID] = useState(printerConfig.bleServiceUUID || '');
  const [manualCharacteristicUUID, setManualCharacteristicUUID] = useState(printerConfig.bleCharacteristicUUID || '');
  const [manualWriteType, setManualWriteType] = useState<NonNullable<PrinterConfig['bleWriteType']>>(
    printerConfig.bleWriteType ?? 'auto'
  );

  const updatePrinterConfig = (nextPrinterConfig: PrinterConfig) => {
    const next = settingsStore.updateSettings({
      printerConfig: nextPrinterConfig,
    });
    setPrinterConfig(next.printerConfig);
  };

  const selectTransport = (transport: PrinterTransportType) => {
    updatePrinterConfig({
      ...printerConfig,
      transport,
    });

    if (transport !== 'ble') {
      setStatusMessage('Wi-Fi and USB are queued for post-MVP. BLE is required for MVP.');
    }
  };

  const selectPaper = (paperWidthMM: PaperWidthMM) => {
    updatePrinterConfig({
      ...printerConfig,
      paperWidthMM,
    });
  };

  const selectPrinter = (peripheral: BlePeripheralSummary) => {
    setSelectedPrinterId(peripheral.id);
    updatePrinterConfig({
      ...printerConfig,
      address: peripheral.id,
    });
    setStatusMessage(`Selected ${peripheral.name} (${peripheral.id}).`);
  };

  const scanPrinters = async () => {
    if (printerConfig.transport !== 'ble') {
      setStatusMessage('Switch transport to BLE to scan printers.');
      return;
    }

    setIsScanning(true);
    setStatusMessage('Scanning nearby BLE devices...');
    try {
      const peripherals = await blePrinterService.scan(5);
      setDiscoveredPrinters(peripherals);
      if (peripherals.length === 0) {
        setStatusMessage('No BLE printers found. Keep printer ON and closer to the device, then scan again.');
      } else {
        setStatusMessage(`Found ${peripherals.length} BLE device(s). Select one to connect.`);
      }
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error));
    } finally {
      setIsScanning(false);
    }
  };

  const connectSelectedPrinter = async () => {
    if (!selectedPrinterId) {
      setStatusMessage('Select a printer first.');
      return;
    }

    setIsConnecting(true);
    setStatusMessage('Connecting to selected printer...');
    try {
      await blePrinterService.connect(selectedPrinterId);
      const writableCharacteristics = await blePrinterService.discoverWritableCharacteristics(selectedPrinterId);
      const preferredCharacteristic = selectPreferredWritableCharacteristic(writableCharacteristics);

      if (!preferredCharacteristic) {
        throw new Error('Connected, but no writable BLE characteristic was found on this device.');
      }

      const writeType = preferredCharacteristic.canWriteWithoutResponse ? 'withoutResponse' : 'withResponse';
      setConnectedPrinterId(selectedPrinterId);
      updatePrinterConfig({
        ...printerConfig,
        address: selectedPrinterId,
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

  const disconnectPrinter = async () => {
    if (!connectedPrinterId) {
      setStatusMessage('No active BLE connection.');
      return;
    }

    setIsDisconnecting(true);
    setStatusMessage('Disconnecting printer...');
    try {
      await blePrinterService.disconnect(connectedPrinterId);
      setConnectedPrinterId(null);
      setStatusMessage('Printer disconnected.');
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error));
    } finally {
      setIsDisconnecting(false);
    }
  };

  const applyManualOverride = () => {
    const serviceUUID = normalizeUuidInput(manualServiceUUID);
    const characteristicUUID = normalizeUuidInput(manualCharacteristicUUID);
    if (!serviceUUID || !characteristicUUID) {
      setStatusMessage('Provide both service UUID and characteristic UUID before applying override.');
      return;
    }

    const nextAddress = selectedPrinterId ?? printerConfig.address;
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

  const runTestPrint = async () => {
    if (printerConfig.transport !== 'ble') {
      setStatusMessage('Test print is only available for BLE transport.');
      return;
    }

    if (!printerConfig.address || !printerConfig.bleServiceUUID || !printerConfig.bleCharacteristicUUID) {
      setStatusMessage('Connect a BLE printer first so service and characteristic UUIDs can be detected.');
      return;
    }

    setIsTestingPrint(true);
    setStatusMessage('Sending test print...');
    try {
      if (blePrinterService.getConnectedPeripheralId() !== printerConfig.address) {
        await blePrinterService.connect(printerConfig.address);
        setConnectedPrinterId(printerConfig.address);
      }

      await blePrinterService.write(buildEscPosTestPrintPayload(), {
        peripheralId: printerConfig.address,
        serviceUUID: printerConfig.bleServiceUUID,
        characteristicUUID: printerConfig.bleCharacteristicUUID,
        writeType: printerConfig.bleWriteType ?? 'auto',
      });
      updatePrinterConfig({
        ...printerConfig,
        lastTestPrintAt: Date.now(),
      });
      setStatusMessage('Test print command sent successfully.');
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error));
    } finally {
      setIsTestingPrint(false);
    }
  };

  return (
    <ScreenFrame subtitle="Thermal BLE setup (MVP path)" title={t('printerSetup.title')}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.group}>
          <Text style={styles.groupTitle}>Transport</Text>
          <View style={styles.row}>
            {TRANSPORTS.map((transport) => (
              <Pressable
                key={transport}
                onPress={() => selectTransport(transport)}
                style={[styles.chip, printerConfig.transport === transport && styles.selectedChip]}
                testID={`printer-transport-${transport}-chip`}
              >
                <SelectionCheckmark size="sm" visible={printerConfig.transport === transport} />
                <Text style={styles.chipLabel}>{transport.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.groupTitle}>Paper width</Text>
          <View style={styles.row}>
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

        {printerConfig.transport === 'ble' ? (
          <View style={styles.group}>
            <Text style={styles.groupTitle}>BLE printers</Text>
            <Text style={styles.statusText}>{statusMessage}</Text>

            <View style={styles.row}>
              <GhostButton
                disabled={isScanning || isConnecting || isDisconnecting || isTestingPrint}
                label={isScanning ? 'Scanning...' : 'Scan printers'}
                onPress={scanPrinters}
                testID="printer-scan-button"
              />
            </View>

            <View style={styles.uuidCard}>
              <Text style={styles.uuidLabel}>Service UUID</Text>
              <Text style={styles.uuidValue}>{printerConfig.bleServiceUUID || 'Not detected yet'}</Text>
              <Text style={styles.uuidLabel}>Characteristic UUID</Text>
              <Text style={styles.uuidValue}>{printerConfig.bleCharacteristicUUID || 'Not detected yet'}</Text>
              <Text style={styles.uuidLabel}>Write type</Text>
              <Text style={styles.uuidValue}>{printerConfig.bleWriteType || 'auto'}</Text>
              <Text style={styles.uuidLabel}>Last test print</Text>
              <Text style={styles.uuidValue}>{formatLastTestPrint(printerConfig.lastTestPrintAt)}</Text>
            </View>

            <View style={styles.overrideCard}>
              <Text style={styles.groupTitle}>Manual UUID override</Text>
              <Text style={styles.statusText}>Use this if auto-detection picks the wrong endpoint for your printer.</Text>
              <TextInput
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isScanning && !isConnecting && !isDisconnecting && !isTestingPrint}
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
                editable={!isScanning && !isConnecting && !isDisconnecting && !isTestingPrint}
                onChangeText={setManualCharacteristicUUID}
                placeholder="Characteristic UUID"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                testID="printer-characteristic-uuid-input"
                value={manualCharacteristicUUID}
              />
              <View style={styles.row}>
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
                disabled={isScanning || isConnecting || isDisconnecting || isTestingPrint}
                label="Apply override"
                onPress={applyManualOverride}
                testID="printer-apply-override-button"
              />
            </View>

            <View style={styles.list}>
              {discoveredPrinters.length === 0 ? (
                <Text style={styles.emptyText}>No discovered printers yet.</Text>
              ) : (
                discoveredPrinters.map((peripheral) => {
                  const isSelected = selectedPrinterId === peripheral.id;
                  const isConnected = connectedPrinterId === peripheral.id;
                  return (
                    <Pressable
                      key={peripheral.id}
                      onPress={() => selectPrinter(peripheral)}
                      style={[styles.peripheralRow, isSelected && styles.selectedChip, isConnected && styles.connectedRow]}
                      testID={`printer-device-${sanitizeDeviceId(peripheral.id)}`}
                    >
                      <SelectionCheckmark visible={isSelected} />
                      <Text style={styles.peripheralName}>{peripheral.name}</Text>
                      <Text style={styles.peripheralMeta}>{peripheral.id}</Text>
                      <Text style={styles.peripheralMeta}>RSSI {peripheral.rssi}</Text>
                    </Pressable>
                  );
                })
              )}
            </View>

            <View style={styles.row}>
              <GhostButton
                disabled={!connectedPrinterId || isDisconnecting || isScanning || isConnecting || isTestingPrint}
                label={isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
                onPress={disconnectPrinter}
                testID="printer-disconnect-button"
              />
              <PrimaryButton
                disabled={!selectedPrinterId || isConnecting || isScanning || isDisconnecting || isTestingPrint}
                label={isConnecting ? 'Connecting...' : 'Connect selected'}
                onPress={connectSelectedPrinter}
                testID="printer-connect-button"
              />
            </View>

            <PrimaryButton
              disabled={
                !printerConfig.address ||
                !printerConfig.bleServiceUUID ||
                !printerConfig.bleCharacteristicUUID ||
                isScanning ||
                isConnecting ||
                isDisconnecting ||
                isTestingPrint
              }
              label={isTestingPrint ? 'Sending test print...' : 'Test print'}
              onPress={runTestPrint}
              testID="printer-test-print-button"
            />
          </View>
        ) : (
          <View style={styles.group}>
            <Text style={styles.groupTitle}>Transport status</Text>
            <Text style={styles.statusText}>Wi-Fi and USB flows are planned post-MVP. Thermal BLE is the active release path.</Text>
          </View>
        )}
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
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    borderColor: 'rgba(200,214,245,0.2)',
    borderRadius: 999,
    borderWidth: 1,
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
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
  actions: {
    gap: spacing.md,
    marginTop: spacing.md,
    paddingBottom: spacing.md,
  },
});
