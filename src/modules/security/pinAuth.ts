import * as Crypto from 'expo-crypto';

type DigestFn = (plainText: string) => Promise<string>;

async function digestSha256(value: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);
}

export function normalizePin(pin: string): string {
  return pin.trim();
}

export async function hashPin(pin: string, digest: DigestFn = digestSha256): Promise<string> {
  return digest(normalizePin(pin));
}

export async function verifyPin(pin: string, expectedHash: string, digest?: DigestFn): Promise<boolean> {
  const normalizedExpected = expectedHash.trim().toLowerCase();
  if (!normalizedExpected) {
    return false;
  }

  const actualHash = await hashPin(pin, digest);
  return actualHash.toLowerCase() === normalizedExpected;
}
