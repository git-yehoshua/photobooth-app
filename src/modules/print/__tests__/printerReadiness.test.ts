import { getPrinterReadiness } from '../printerReadiness';

describe('getPrinterReadiness', () => {
  it('requires a supported transport for MVP', () => {
    const readiness = getPrinterReadiness({
      transport: 'wifi',
      address: '192.168.0.10',
      port: 9100,
      paperWidthMM: 57,
    });

    expect(readiness.ready).toBe(false);
    expect(readiness.statusLabel).toBe('Setup required');
    expect(readiness.reason).toContain('Bluetooth Classic and BLE');
  });

  it('flags missing Bluetooth Classic address', () => {
    const readiness = getPrinterReadiness({
      transport: 'classic',
      address: '',
      paperWidthMM: 57,
    });

    expect(readiness.ready).toBe(false);
    expect(readiness.reason).toContain('No Bluetooth Classic printer selected');
  });

  it('marks fully configured Bluetooth Classic printer as ready', () => {
    const readiness = getPrinterReadiness({
      transport: 'classic',
      address: '00:11:22:33:44:55',
      paperWidthMM: 57,
    });

    expect(readiness.ready).toBe(true);
    expect(readiness.statusLabel).toBe('Ready');
  });

  it('flags missing BLE address', () => {
    const readiness = getPrinterReadiness({
      transport: 'ble',
      address: '',
      paperWidthMM: 57,
    });

    expect(readiness.ready).toBe(false);
    expect(readiness.reason).toContain('No BLE printer selected');
  });

  it('flags missing writable endpoint', () => {
    const readiness = getPrinterReadiness({
      transport: 'ble',
      address: 'AA:BB:CC:DD',
      paperWidthMM: 57,
      bleServiceUUID: '',
      bleCharacteristicUUID: '',
    });

    expect(readiness.ready).toBe(false);
    expect(readiness.reason).toContain('Writable BLE endpoint is missing');
  });

  it('marks fully configured BLE printer as ready', () => {
    const readiness = getPrinterReadiness({
      transport: 'ble',
      address: 'AA:BB:CC:DD',
      paperWidthMM: 57,
      bleServiceUUID: '0000FFE0-0000-1000-8000-00805F9B34FB',
      bleCharacteristicUUID: '0000FFE1-0000-1000-8000-00805F9B34FB',
      bleWriteType: 'withoutResponse',
    });

    expect(readiness.ready).toBe(true);
    expect(readiness.statusLabel).toBe('Ready');
  });

  it('marks printer as verified after successful test print', () => {
    const readiness = getPrinterReadiness({
      transport: 'ble',
      address: 'AA:BB:CC:DD',
      paperWidthMM: 57,
      bleServiceUUID: '0000FFE0-0000-1000-8000-00805F9B34FB',
      bleCharacteristicUUID: '0000FFE1-0000-1000-8000-00805F9B34FB',
      lastTestPrintAt: Date.now(),
    });

    expect(readiness.ready).toBe(true);
    expect(readiness.statusLabel).toBe('Ready (verified)');
  });
});
