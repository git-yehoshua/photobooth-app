import { PrintAdapterNotRegisteredError, PrintManager } from '../PrintManager';
import type { PreparedPrintJob, PrintAdapter, PrintJob } from '../printTypes';

function buildJob(mode: PrintJob['mode']): PrintJob {
  return {
    id: 'job-1',
    mode,
    copies: 1,
    layout: 'classic',
    sourceUris: ['file://sample.jpg'],
  };
}

describe('PrintManager', () => {
  const manager = new PrintManager();

  beforeEach(() => {
    manager.clearAdapters();
  });

  it('throws when adapter is missing', async () => {
    await expect(manager.print(buildJob('thermal'))).rejects.toBeInstanceOf(PrintAdapterNotRegisteredError);
  });

  it('routes prepare/print to registered adapter', async () => {
    const prepare = jest.fn<Promise<PreparedPrintJob>, [PrintJob]>(async (job) => ({
      id: job.id,
      mode: job.mode,
      copies: job.copies,
      payload: new Uint8Array([1, 2, 3]),
    }));
    const print = jest.fn<Promise<void>, [PreparedPrintJob]>(async () => {});

    const adapter: PrintAdapter = {
      mode: 'thermal',
      prepare,
      print,
    };

    manager.registerAdapter(adapter);
    await manager.print(buildJob('thermal'));

    expect(prepare).toHaveBeenCalledTimes(1);
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('prints a prepared payload without re-preparing it', async () => {
    const prepare = jest.fn<Promise<PreparedPrintJob>, [PrintJob]>(async (job) => ({
      id: job.id,
      mode: job.mode,
      copies: job.copies,
      payload: new Uint8Array([1, 2, 3]),
    }));
    const print = jest.fn<Promise<void>, [PreparedPrintJob]>(async () => {});

    const adapter: PrintAdapter = {
      mode: 'thermal',
      prepare,
      print,
    };

    manager.registerAdapter(adapter);
    await manager.printPrepared({
      id: 'prepared-1',
      mode: 'thermal',
      copies: 1,
      payload: new Uint8Array([4, 5, 6]),
    });

    expect(prepare).not.toHaveBeenCalled();
    expect(print).toHaveBeenCalledTimes(1);
  });
});
