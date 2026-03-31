import type { PrinterConfig } from '../../types';

export interface PrinterReadinessResult {
  ready: boolean;
  statusLabel: string;
  reason: string;
}

export function getPrinterReadiness(config: PrinterConfig): PrinterReadinessResult {
  if (config.transport !== 'ble') {
    return {
      ready: false,
      statusLabel: 'Setup required',
      reason: 'MVP currently supports BLE thermal printer mode only.',
    };
  }

  if (!config.address) {
    return {
      ready: false,
      statusLabel: 'Setup required',
      reason: 'No BLE printer selected yet.',
    };
  }

  if (!config.bleServiceUUID || !config.bleCharacteristicUUID) {
    return {
      ready: false,
      statusLabel: 'Setup required',
      reason: 'Writable BLE endpoint is missing. Connect the printer and detect UUIDs.',
    };
  }

  const hasVerifiedTestPrint = typeof config.lastTestPrintAt === 'number' && config.lastTestPrintAt > 0;

  return {
    ready: true,
    statusLabel: hasVerifiedTestPrint ? 'Ready (verified)' : 'Ready',
    reason: hasVerifiedTestPrint
      ? `BLE printer ${config.address} is configured and test-printed.`
      : `BLE printer ${config.address} is configured. Run a test print to verify output.`,
  };
}
