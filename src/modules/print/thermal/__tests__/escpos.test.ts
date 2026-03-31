import { buildEscPosTestPrintPayload } from '../escpos';

describe('escpos payload builders', () => {
  it('builds non-empty test payload with ESC init command', () => {
    const payload = buildEscPosTestPrintPayload('Printer Test');

    expect(payload.length).toBeGreaterThan(0);
    expect(payload[0]).toBe(0x1b);
    expect(payload[1]).toBe(0x40);
  });

  it('builds centered text for test print payload', () => {
    const payload = buildEscPosTestPrintPayload('Sanity Check');
    expect(payload[2]).toBe(0x1b);
    expect(payload[3]).toBe(0x61);
    expect(payload[4]).toBe(0x01);
  });
});
