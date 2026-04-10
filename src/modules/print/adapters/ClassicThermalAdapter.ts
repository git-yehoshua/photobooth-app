import { settingsStore } from '../../settings/SettingsStore';
import { classicPrinterService, DEFAULT_CLASSIC_SPP_UUID } from '../classic/ClassicPrinterService';
import type { PreparedPrintJob, PrintAdapter, PrintJob } from '../printTypes';
import { buildEscPosThermalPhotoPayload } from '../thermal/escpos';

export class ClassicThermalAdapterConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClassicThermalAdapterConfigError';
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ClassicThermalAdapter implements PrintAdapter {
  readonly mode = 'thermal' as const;

  async prepare(job: PrintJob): Promise<PreparedPrintJob> {
    const settings = settingsStore.getSettings();
    const printerConfig = settings.printerConfig;
    if (job.sourceUris.length === 0) {
      throw new ClassicThermalAdapterConfigError('No photo sources available for thermal print.');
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
      throw new ClassicThermalAdapterConfigError('Thermal payload must be Uint8Array.');
    }

    const printerConfig = settingsStore.getSettings().printerConfig;
    if (printerConfig.transport !== 'classic') {
      throw new ClassicThermalAdapterConfigError('Printer transport must be Bluetooth Classic for this adapter.');
    }

    if (!printerConfig.address) {
      throw new ClassicThermalAdapterConfigError('No Bluetooth Classic printer address configured.');
    }

    if (!classicPrinterService.isAvailable()) {
      throw new ClassicThermalAdapterConfigError('Bluetooth Classic module is unavailable. Use an Android development build.');
    }

    if (classicPrinterService.getConnectedAddress() !== printerConfig.address) {
      await classicPrinterService.connect({
        address: printerConfig.address,
        uuid: printerConfig.classicUuid || DEFAULT_CLASSIC_SPP_UUID,
        channel: printerConfig.classicChannel,
      });
    }

    await classicPrinterService.write(job.payload);

    if (job.copies > 1) {
      await delay(150);
    }
  }
}
