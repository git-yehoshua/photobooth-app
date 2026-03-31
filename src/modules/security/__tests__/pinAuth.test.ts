import { hashPin, normalizePin, verifyPin } from '../pinAuth';

const testDigest = async (plainText: string): Promise<string> => `sha256:${plainText}`;

describe('pinAuth', () => {
  it('normalizes input pin before hashing', async () => {
    const hash = await hashPin(' 0000 ', testDigest);
    expect(hash).toBe('sha256:0000');
  });

  it('returns false when expected hash is empty', async () => {
    await expect(verifyPin('0000', '')).resolves.toBe(false);
  });

  it('verifies pin against expected hash', async () => {
    await expect(verifyPin('0000', 'sha256:0000', testDigest)).resolves.toBe(true);
    await expect(verifyPin('1111', 'sha256:0000', testDigest)).resolves.toBe(false);
  });

  it('normalizes hash casing and trims pin', async () => {
    await expect(verifyPin(' 1234 ', 'SHA256:1234', testDigest)).resolves.toBe(true);
  });

  it('normalizePin trims whitespace', () => {
    expect(normalizePin('  2468  ')).toBe('2468');
  });
});
