import { rgbToFilteredGrayscale } from '../compose';

describe('rgbToFilteredGrayscale', () => {
  it('keeps original preset deterministic', () => {
    const first = rgbToFilteredGrayscale(120, 100, 80, 'original', 2, 3);
    const second = rgbToFilteredGrayscale(120, 100, 80, 'original', 2, 3);

    expect(first).toBe(second);
  });

  it('changes tone for bright and haze filters', () => {
    const original = rgbToFilteredGrayscale(100, 100, 100, 'original', 4, 4);
    const bright = rgbToFilteredGrayscale(100, 100, 100, 'bright', 4, 4);
    const haze = rgbToFilteredGrayscale(100, 100, 100, 'haze', 4, 4);

    expect(bright).toBeGreaterThan(original);
    expect(haze).toBeGreaterThan(bright);
  });

  it('uses threshold behavior for bw', () => {
    const dark = rgbToFilteredGrayscale(40, 40, 40, 'bw', 0, 0);
    const light = rgbToFilteredGrayscale(220, 220, 220, 'bw', 0, 0);

    expect(dark).toBe(30);
    expect(light).toBe(225);
  });

  it('film filter adds deterministic grain by position', () => {
    const pixelA = rgbToFilteredGrayscale(140, 120, 100, 'film', 1, 1);
    const pixelB = rgbToFilteredGrayscale(140, 120, 100, 'film', 2, 2);

    expect(pixelA).not.toBe(pixelB);
    expect(pixelA).toBe(rgbToFilteredGrayscale(140, 120, 100, 'film', 1, 1));
  });
});
