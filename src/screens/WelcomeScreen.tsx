import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';

import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { getPrinterReadiness } from '../modules/print/printerReadiness';
import { useSessionStore } from '../modules/session/sessionStore';
import { settingsStore } from '../modules/settings/SettingsStore';
import type { GuestStackParamList, RootStackParamList } from '../app/navigationTypes';
import type { SupportedLanguage } from '../types';

type Props = NativeStackScreenProps<GuestStackParamList, 'Welcome'>;

const SUPPORTED_LANGUAGES: SupportedLanguage[] = ['en', 'ko', 'fil'];

export function WelcomeScreen({ navigation }: Props) {
  const { i18n, t } = useTranslation();
  const { actions } = useSessionStore();
  const [printerReadiness, setPrinterReadiness] = useState(() =>
    getPrinterReadiness(settingsStore.getSettings().printerConfig)
  );

  const activeLanguage = useMemo<SupportedLanguage>(() => {
    const current = i18n.language.toLowerCase();
    const match = SUPPORTED_LANGUAGES.find((candidate) => current.startsWith(candidate));
    return match ?? 'en';
  }, [i18n.language]);

  useFocusEffect(
    useCallback(() => {
      setPrinterReadiness(getPrinterReadiness(settingsStore.getSettings().printerConfig));
    }, [])
  );

  const cycleLanguage = () => {
    const currentIndex = SUPPORTED_LANGUAGES.indexOf(activeLanguage);
    const next = SUPPORTED_LANGUAGES[(currentIndex + 1) % SUPPORTED_LANGUAGES.length];
    void i18n.changeLanguage(next);
  };

  const startSession = () => {
    actions.startSession();
    navigation.push('LayoutSelect');
  };

  const openAdmin = () => {
    const parent = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
    parent?.navigate('AdminAccess', { redirectTo: 'AdminSettings' });
  };

  const openPrinterSetup = () => {
    const parent = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
    parent?.navigate('AdminAccess', { redirectTo: 'PrinterSetup' });
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Pressable onPress={openAdmin} style={styles.adminButton} testID="welcome-admin-button">
          <Text style={styles.adminButtonText}>{t('welcome.admin')}</Text>
        </Pressable>
        <Pressable onPress={cycleLanguage} style={styles.languageButton} testID="welcome-language-button">
          <Text style={styles.languageButtonText}>{activeLanguage.toUpperCase()}</Text>
        </Pressable>
      </View>

      <Pressable onPress={startSession} style={styles.touchArea} testID="welcome-touch-area">
        <View style={styles.center}>
          <Text style={styles.title}>{t('welcome.title')}</Text>
          <Text style={styles.subtitle}>{t('welcome.subtitle')}</Text>
          <View style={styles.printerCard}>
            <View style={styles.printerRow}>
              <Text style={styles.printerLabel}>{t('welcome.printerLabel')}</Text>
              <Text style={[styles.printerStatus, printerReadiness.ready && styles.printerStatusReady]}>
                {printerReadiness.statusLabel}
              </Text>
            </View>
            <Text style={styles.printerHint}>
              {printerReadiness.ready ? t('welcome.printerReady') : t('welcome.printerSetupRecommended')}
            </Text>
            {!printerReadiness.ready ? <Text style={styles.printerReason}>{printerReadiness.reason}</Text> : null}
            {!printerReadiness.ready ? (
              <GhostButton
                label={t('welcome.openPrinterSetup')}
                onPress={openPrinterSetup}
                testID="welcome-configure-printer-button"
              />
            ) : null}
          </View>
        </View>

        <View style={styles.footer}>
          <PrimaryButton label={t('welcome.begin')} onPress={startSession} testID="welcome-begin-button" />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.bgPrimary,
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  topRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  touchArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  adminButton: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 44,
    minWidth: 76,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  adminButtonText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  languageButton: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 44,
    minWidth: 76,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  languageButtonText: {
    color: colors.accentMoon,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  center: {
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  printerCard: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 14,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  printerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  printerLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  printerStatus: {
    color: colors.error,
    fontSize: 13,
    fontWeight: '600',
  },
  printerStatusReady: {
    color: colors.success,
  },
  printerReason: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  printerHint: {
    color: colors.accentSilver,
    fontSize: 13,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  subtitle: {
    color: colors.accentSilver,
    fontSize: 16,
    lineHeight: 24,
  },
  footer: {
    marginBottom: spacing.md,
  },
});
