import { floydSteinbergDither } from '../dither';

describe('floydSteinbergDither', () => {
  it('returns binary (0 or 255) grayscale output', () => {
    const input = new Uint8Array([10, 120, 140, 250]);
    const output = floydSteinbergDither({
      width: 2,
      height: 2,
      pixels: input,
    });

    output.pixels.forEach((value) => {
      expect(value === 0 || value === 255).toBe(true);
    });
  });
});
