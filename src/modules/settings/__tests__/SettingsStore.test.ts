import { defaultOperatorSettings, settingsStore } from '../SettingsStore';

describe('settingsStore', () => {
  beforeEach(() => {
    settingsStore.resetSettings();
  });

  it('returns defaults when nothing is saved', () => {
    const settings = settingsStore.getSettings();
    expect(settings.eventName).toBe(defaultOperatorSettings.eventName);
    expect(settings.pricePerCopy).toBe(defaultOperatorSettings.pricePerCopy);
  });

  it('persists partial updates', () => {
    const updated = settingsStore.updateSettings({
      eventName: 'Test Event',
      freeMode: true,
    });

    expect(updated.eventName).toBe('Test Event');
    expect(updated.freeMode).toBe(true);
    expect(settingsStore.getSettings().eventName).toBe('Test Event');
  });

  it('resets back to defaults', () => {
    settingsStore.updateSettings({
      eventName: 'Will reset',
      freeMode: true,
    });
    settingsStore.resetSettings();

    const settings = settingsStore.getSettings();
    expect(settings.eventName).toBe(defaultOperatorSettings.eventName);
    expect(settings.freeMode).toBe(defaultOperatorSettings.freeMode);
  });
});
