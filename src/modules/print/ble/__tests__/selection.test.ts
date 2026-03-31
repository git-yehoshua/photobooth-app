import {
  scoreWritableCharacteristic,
  selectPreferredWritableCharacteristic,
  type BleWritableCharacteristic,
} from '../BlePrinterService';

function candidate(
  overrides: Partial<BleWritableCharacteristic> = {}
): BleWritableCharacteristic {
  return {
    serviceUUID: '00001234-0000-1000-8000-00805f9b34fb',
    characteristicUUID: '00005678-0000-1000-8000-00805f9b34fb',
    canWriteWithoutResponse: false,
    canWriteWithResponse: true,
    ...overrides,
  };
}

describe('scoreWritableCharacteristic', () => {
  it('scores known thermal hints higher than generic characteristics', () => {
    const generic = candidate();
    const thermalLike = candidate({
      serviceUUID: '0000FFE0-0000-1000-8000-00805F9B34FB',
      characteristicUUID: '0000FFE1-0000-1000-8000-00805F9B34FB',
      canWriteWithoutResponse: true,
    });

    expect(scoreWritableCharacteristic(thermalLike)).toBeGreaterThan(scoreWritableCharacteristic(generic));
  });
});

describe('selectPreferredWritableCharacteristic', () => {
  it('returns null for empty candidate list', () => {
    expect(selectPreferredWritableCharacteristic([])).toBeNull();
  });

  it('prefers higher-scored candidates', () => {
    const genericNoResponse = candidate({
      canWriteWithoutResponse: true,
      canWriteWithResponse: false,
    });
    const thermalWithResponse = candidate({
      serviceUUID: '0000FF00-0000-1000-8000-00805F9B34FB',
      characteristicUUID: '0000FF02-0000-1000-8000-00805F9B34FB',
      canWriteWithoutResponse: false,
      canWriteWithResponse: true,
    });

    const preferred = selectPreferredWritableCharacteristic([genericNoResponse, thermalWithResponse]);
    expect(preferred).toEqual(thermalWithResponse);
  });
});
