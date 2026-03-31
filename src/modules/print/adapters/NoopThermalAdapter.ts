import type { PreparedPrintJob, PrintAdapter, PrintJob } from '../printTypes';

export class NoopThermalAdapter implements PrintAdapter {
  readonly mode = 'thermal' as const;

  async prepare(job: PrintJob): Promise<PreparedPrintJob> {
    return {
      id: job.id,
      mode: job.mode,
      copies: job.copies,
      payload: new Uint8Array(),
    };
  }

  async print(): Promise<void> {
    // Placeholder adapter used to keep module wiring stable before BLE transport is implemented.
  }
}
