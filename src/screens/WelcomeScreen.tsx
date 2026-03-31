import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { PrimaryButton } from '../components/PrimaryButton';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';
import type { GuestStackParamList, RootStackParamList } from '../app/navigationTypes';
import type { SupportedLanguage } from '../types';

type Props = NativeStackScreenProps<GuestStackParamList, 'Welcome'>;

const SUPPORTED_LANGUAGES: SupportedLanguage[] = ['en', 'ko', 'fil'];

export function WelcomeScreen({ navigation }: Props) {
  const { i18n, t } = useTranslation();
  const { actions } = useSessionStore();

  const activeLanguage = useMemo<SupportedLanguage>(() => {
    const current = i18n.language.toLowerCase();
    const match = SUPPORTED_LANGUAGES.find((candidate) => current.startsWith(candidate));
    return match ?? 'en';
  }, [i18n.language]);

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
    parent?.navigate('AdminFlow');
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
    borderColor: 'rgba(200,214,245,0.3)',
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
    borderColor: 'rgba(200,214,245,0.3)',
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
