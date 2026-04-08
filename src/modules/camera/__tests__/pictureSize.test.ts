import { chooseBalancedPictureSize } from '../pictureSize';

describe('chooseBalancedPictureSize', () => {
  it('prefers a balanced medium size over the largest camera size', () => {
    expect(chooseBalancedPictureSize(['4032x3024', '1920x1080', '1280x720'])).toBe('1920x1080');
  });

  it('falls back to the largest size when nothing reaches the minimum target', () => {
    expect(chooseBalancedPictureSize(['640x480', '1024x768'])).toBe('1024x768');
  });

  it('ignores malformed picture size values', () => {
    expect(chooseBalancedPictureSize(['4032x3024', 'large', 'medium'])).toBe('4032x3024');
  });
});
