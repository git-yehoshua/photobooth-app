import type { PreparedPrintJob, PrintAdapter, PrintJob, PrintMode } from './printTypes';

export class PrintAdapterNotRegisteredError extends Error {
  constructor(mode: PrintMode) {
    super(`No print adapter is registered for mode "${mode}".`);
    this.name = 'PrintAdapterNotRegisteredError';
  }
}

export class PrintManager {
  private readonly adapters = new Map<PrintMode, PrintAdapter>();

  registerAdapter(adapter: PrintAdapter): void {
    this.adapters.set(adapter.mode, adapter);
  }

  unregisterAdapter(mode: PrintMode): void {
    this.adapters.delete(mode);
  }

  hasAdapter(mode: PrintMode): boolean {
    return this.adapters.has(mode);
  }

  clearAdapters(): void {
    this.adapters.clear();
  }

  async prepare(job: PrintJob): Promise<PreparedPrintJob> {
    const adapter = this.adapters.get(job.mode);
    if (!adapter) {
      throw new PrintAdapterNotRegisteredError(job.mode);
    }

    return adapter.prepare(job);
  }

  async printPrepared(job: PreparedPrintJob): Promise<void> {
    const adapter = this.adapters.get(job.mode);
    if (!adapter) {
      throw new PrintAdapterNotRegisteredError(job.mode);
    }

    await adapter.print(job);
  }

  async print(job: PrintJob): Promise<void> {
    const adapter = this.adapters.get(job.mode);
    if (!adapter) {
      throw new PrintAdapterNotRegisteredError(job.mode);
    }

    const prepared = await adapter.prepare(job);
    await adapter.print(prepared);
  }
}

export const printManager = new PrintManager();
