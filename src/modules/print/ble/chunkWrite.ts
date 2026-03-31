export interface ChunkWriteOptions {
  bytes: Uint8Array;
  chunkSize?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  writeChunk: (chunk: number[]) => Promise<void>;
}

export class ChunkWriteError extends Error {
  constructor(
    readonly chunkIndex: number,
    readonly attempts: number,
    cause: unknown
  ) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(`Failed writing chunk ${chunkIndex} after ${attempts} attempt(s): ${detail}`);
    this.name = 'ChunkWriteError';
  }
}

export function chunkBytes(bytes: Uint8Array, chunkSize = 180): number[][] {
  if (chunkSize <= 0) {
    throw new Error('chunkSize must be greater than 0.');
  }

  const chunks: number[][] = [];
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const end = Math.min(index + chunkSize, bytes.length);
    chunks.push(Array.from(bytes.slice(index, end)));
  }
  return chunks;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function writeChunksWithRetry({
  bytes,
  chunkSize = 180,
  maxRetries = 2,
  retryDelayMs = 30,
  writeChunk,
}: ChunkWriteOptions): Promise<void> {
  const chunks = chunkBytes(bytes, chunkSize);

  for (let index = 0; index < chunks.length; index += 1) {
    const chunk = chunks[index];
    let attempts = 0;

    // Retry each BLE write because low-cost thermal devices can drop occasional packets.
    while (attempts <= maxRetries) {
      try {
        attempts += 1;
        await writeChunk(chunk);
        break;
      } catch (error) {
        if (attempts > maxRetries) {
          throw new ChunkWriteError(index, attempts, error);
        }

        if (retryDelayMs > 0) {
          await delay(retryDelayMs);
        }
      }
    }
  }
}
