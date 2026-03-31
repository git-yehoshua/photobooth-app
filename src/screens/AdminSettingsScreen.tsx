import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { AdminStackParamList, RootStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { defaultOperatorSettings, settingsStore } from '../modules/settings/SettingsStore';
import type { SupportedLanguage } from '../types';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminSettings'>;

const SUPPORTED_LANGUAGES: SupportedLanguage[] = ['en', 'ko', 'fil'];

export function AdminSettingsScreen({ navigation }: Props) {
  const { i18n, t } = useTranslation();
  const [settings, setSettings] = useState(settingsStore.getSettings());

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
    <ScreenFrame subtitle="Operator controls scaffold" title={t('adminSettings.title')}>
      <View style={styles.card}>
        <Text style={styles.rowLabel}>Event</Text>
        <Text style={styles.rowValue}>{settings.eventName}</Text>
      </View>

      <Pressable onPress={cycleLanguage} style={styles.card}>
        <Text style={styles.rowLabel}>Language</Text>
        <Text style={styles.rowValue}>{settings.defaultLanguage.toUpperCase()}</Text>
      </Pressable>

      <Pressable onPress={toggleFreeMode} style={styles.card}>
        <Text style={styles.rowLabel}>Free mode</Text>
        <Text style={styles.rowValue}>{settings.freeMode ? 'ON' : 'OFF'}</Text>
      </Pressable>

      <View style={styles.actions}>
        <GhostButton label="Manage printer" onPress={() => navigation.navigate('PrinterSetup')} />
        <GhostButton label="Reset defaults" onPress={resetDefaults} />
        <PrimaryButton label={t('adminSettings.exit')} onPress={exitToWelcome} />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(200,214,245,0.14)',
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
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
