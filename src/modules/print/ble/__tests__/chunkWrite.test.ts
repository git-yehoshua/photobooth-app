import { ChunkWriteError, chunkBytes, writeChunksWithRetry } from '../chunkWrite';

describe('chunkBytes', () => {
  it('splits data into deterministic chunk sizes', () => {
    const bytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const chunks = chunkBytes(bytes, 4);

    expect(chunks).toEqual([
      [1, 2, 3, 4],
      [5, 6, 7, 8],
      [9],
    ]);
  });

  it('throws for invalid chunk size', () => {
    expect(() => chunkBytes(new Uint8Array([1]), 0)).toThrow('chunkSize must be greater than 0.');
  });
});

describe('writeChunksWithRetry', () => {
  it('retries a failed chunk and completes', async () => {
    let invocations = 0;
    const writeChunk = jest.fn(async () => {
      invocations += 1;
      if (invocations === 1) {
        throw new Error('Transient BLE hiccup');
      }
    });

    await writeChunksWithRetry({
      bytes: new Uint8Array([1, 2, 3]),
      chunkSize: 3,
      maxRetries: 2,
      retryDelayMs: 0,
      writeChunk,
    });

    expect(writeChunk).toHaveBeenCalledTimes(2);
  });

  it('throws ChunkWriteError when retries are exhausted', async () => {
    const writeChunk = jest.fn(async () => {
      throw new Error('Always failing');
    });

    await expect(
      writeChunksWithRetry({
        bytes: new Uint8Array([1, 2, 3]),
        chunkSize: 3,
        maxRetries: 1,
        retryDelayMs: 0,
        writeChunk,
      })
    ).rejects.toBeInstanceOf(ChunkWriteError);
  });
});
