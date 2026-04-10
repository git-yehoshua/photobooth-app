import { resolveThermalDitherThreshold, resolveThermalTuningProfile } from '../tuning';

describe('thermal tuning profiles', () => {
  it('makes bright faces lighter than balanced and punchy darker than balanced in bw mode', () => {
    const balanced = resolveThermalTuningProfile('original', 'bw', 'standard');
    const bright = resolveThermalTuningProfile('bright', 'bw', 'standard');
    const punchy = resolveThermalTuningProfile('film', 'bw', 'standard');

    expect(bright.brightnessLift).toBeGreaterThan(balanced.brightnessLift);
    expect(punchy.brightnessLift).toBeLessThan(bright.brightnessLift);
    expect(resolveThermalDitherThreshold('bright', 'bw', 'standard')).toBeLessThan(
      resolveThermalDitherThreshold('original', 'bw', 'standard')
    );
    expect(resolveThermalDitherThreshold('film', 'bw', 'standard')).toBeGreaterThan(
      resolveThermalDitherThreshold('original', 'bw', 'standard')
    );
  });

  it('makes soft light gentler than balanced in grayscale mode', () => {
    const balanced = resolveThermalTuningProfile('original', 'grayscale', 'standard');
    const soft = resolveThermalTuningProfile('glow', 'grayscale', 'standard');

    expect(soft.contrastDelta).toBeLessThan(balanced.contrastDelta);
    expect(soft.gammaMultiplier).toBeLessThan(balanced.gammaMultiplier);
    expect(resolveThermalDitherThreshold('glow', 'grayscale', 'standard')).toBeLessThan(
      resolveThermalDitherThreshold('original', 'grayscale', 'standard')
    );
  });
});
