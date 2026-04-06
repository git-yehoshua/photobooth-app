import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

import type { AdminStackParamList, RootStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { getPrinterReadiness } from '../modules/print/printerReadiness';
import { defaultOperatorSettings, settingsStore } from '../modules/settings/SettingsStore';
import type { SupportedLanguage } from '../types';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminSettings'>;

const SUPPORTED_LANGUAGES: SupportedLanguage[] = ['en', 'ko', 'fil'];

export function AdminSettingsScreen({ navigation }: Props) {
  const { i18n, t } = useTranslation();
  const [settings, setSettings] = useState(settingsStore.getSettings());
  const printerReadiness = getPrinterReadiness(settings.printerConfig);
  const isDefaultPin = settings.pinHash === defaultOperatorSettings.pinHash;

  useFocusEffect(
    useCallback(() => {
      setSettings(settingsStore.getSettings());
    }, [])
  );

  const cycleLanguage = () => {
    const activeLanguage = SUPPORTED_LANGUAGES.find((code) => i18n.language.startsWith(code)) ?? 'en';
    const currentIndex = SUPPORTED_LANGUAGES.indexOf(activeLanguage);
    const nextLanguage = SUPPORTED_LANGUAGES[(currentIndex + 1) % SUPPORTED_LANGUAGES.length];
    void i18n.changeLanguage(nextLanguage);
    const next = settingsStore.updateSettings({ defaultLanguage: nextLanguage });
    setSettings(next);
  };

  const toggleFreeMode = () => {
    const next = settingsStore.updateSettings({ freeMode: !settings.freeMode });
    setSettings(next);
  };

  const resetDefaults = () => {
    const next = settingsStore.updateSettings(defaultOperatorSettings);
    setSettings(next);
  };

  const exitToWelcome = () => {
    const parent = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
    parent?.navigate('GuestFlow', { screen: 'Welcome' });
  };

  return (
    <ScreenFrame subtitle={t('adminSettings.subtitle')} title={t('adminSettings.title')}>
      <View style={styles.card}>
        <Text style={styles.rowLabel}>{t('adminSettings.event')}</Text>
        <Text style={styles.rowValue}>{settings.eventName}</Text>
      </View>

      <Pressable onPress={cycleLanguage} style={styles.card}>
        <Text style={styles.rowLabel}>{t('adminSettings.language')}</Text>
        <Text style={styles.rowValue}>{settings.defaultLanguage.toUpperCase()}</Text>
      </Pressable>

      <Pressable onPress={toggleFreeMode} style={styles.card}>
        <Text style={styles.rowLabel}>{t('adminSettings.freeMode')}</Text>
        <Text style={styles.rowValue}>{settings.freeMode ? t('adminSettings.on') : t('adminSettings.off')}</Text>
      </Pressable>

      <Pressable onPress={() => navigation.navigate('PinSettings')} style={styles.card} testID="admin-pin-settings-card">
        <Text style={styles.rowLabel}>{t('adminSettings.pin')}</Text>
        <Text style={[styles.rowValue, isDefaultPin && styles.warningValue]}>
          {isDefaultPin ? t('adminSettings.pinDefault') : t('adminSettings.pinConfigured')}
        </Text>
      </Pressable>

      <Pressable onPress={() => navigation.navigate('PrinterSetup')} style={styles.card} testID="admin-printer-status-card">
        <Text style={styles.rowLabel}>{t('adminSettings.printer')}</Text>
        <Text style={[styles.rowValue, printerReadiness.ready && styles.readyValue]}>{printerReadiness.statusLabel}</Text>
      </Pressable>

      <Text style={styles.helperText}>{printerReadiness.reason}</Text>

      <View style={styles.actions}>
        <GhostButton
          label={t('adminSettings.managePrinter')}
          onPress={() => navigation.navigate('PrinterSetup')}
          testID="admin-manage-printer-button"
        />
        <GhostButton label={t('adminSettings.resetDefaults')} onPress={resetDefaults} testID="admin-reset-defaults-button" />
        <PrimaryButton label={t('adminSettings.exit')} onPress={exitToWelcome} testID="admin-exit-button" />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  rowLabel: {
    color: colors.textPrimary,
    fontSize: 15,
  },
  rowValue: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  readyValue: {
    color: colors.success,
  },
  warningValue: {
    color: colors.error,
  },
  helperText: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
