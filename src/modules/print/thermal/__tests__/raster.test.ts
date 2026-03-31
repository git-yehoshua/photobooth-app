import { encodeEscPosRaster } from '../raster';

describe('encodeEscPosRaster', () => {
  it('packs 8 monochrome pixels into one byte', () => {
    const payload = encodeEscPosRaster({
      width: 8,
      height: 1,
      pixels: new Uint8Array([0, 255, 0, 255, 0, 255, 0, 255]),
    });

    // Header is 8 bytes for GS v 0 command; image bytes follow.
    expect(payload[8]).toBe(0b10101010);
  });
});
