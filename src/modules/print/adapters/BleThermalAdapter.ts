import { settingsStore } from '../../settings/SettingsStore';
import type { PreparedPrintJob, PrintAdapter, PrintJob } from '../printTypes';
import { blePrinterService } from '../ble/BlePrinterService';
import { buildEscPosThermalPhotoPayload } from '../thermal/escpos';

export class BleThermalAdapterConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BleThermalAdapterConfigError';
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class BleThermalAdapter implements PrintAdapter {
  readonly mode = 'thermal' as const;

  async prepare(job: PrintJob): Promise<PreparedPrintJob> {
    const settings = settingsStore.getSettings();
    const printerConfig = settings.printerConfig;
    if (job.sourceUris.length === 0) {
      throw new BleThermalAdapterConfigError('No photo sources available for thermal print.');
    }

    return {
      id: job.id,
      mode: job.mode,
      copies: job.copies,
      payload: await buildEscPosThermalPhotoPayload({
        photoUris: job.sourceUris,
        layout: job.layout,
        paperWidthMM: printerConfig.paperWidthMM,
        filterPreset: job.filterPreset,
        thermalTone: job.thermalTone,
        framePreset: job.framePreset,
        horizontalOffsetDots: printerConfig.horizontalOffsetDots,
        eventName: settings.eventName,
        showDateOnStrip: settings.showDateOnStrip,
        showEventNameOnStrip: settings.showEventNameOnStrip,
        printQuality: settings.printQuality,
        layoutScalePercent: printerConfig.layoutScalePercent,
        topFeedDots: printerConfig.topFeedDots,
        bottomFeedDots: printerConfig.bottomFeedDots,
      }),
    };
  }

  async print(job: PreparedPrintJob): Promise<void> {
    if (!(job.payload instanceof Uint8Array)) {
      throw new BleThermalAdapterConfigError('Thermal payload must be Uint8Array.');
    }

    const printerConfig = settingsStore.getSettings().printerConfig;
    if (printerConfig.transport !== 'ble') {
      throw new BleThermalAdapterConfigError('Printer transport must be BLE for thermal adapter.');
    }

    if (!printerConfig.address) {
      throw new BleThermalAdapterConfigError('No BLE printer address configured.');
    }

    if (!printerConfig.bleServiceUUID || !printerConfig.bleCharacteristicUUID) {
      throw new BleThermalAdapterConfigError('No writable BLE service/characteristic configured.');
    }

    if (blePrinterService.getConnectedPeripheralId() !== printerConfig.address) {
      await blePrinterService.connect(printerConfig.address);
    }

    await blePrinterService.write(job.payload, {
      peripheralId: printerConfig.address,
      serviceUUID: printerConfig.bleServiceUUID,
      characteristicUUID: printerConfig.bleCharacteristicUUID,
      writeType: printerConfig.bleWriteType ?? 'auto',
    });

    if (job.copies > 1) {
      await delay(150);
    }
  }
}
