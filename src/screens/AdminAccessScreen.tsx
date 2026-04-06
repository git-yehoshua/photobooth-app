import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { RootStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { verifyPin } from '../modules/security/pinAuth';
import { settingsStore } from '../modules/settings/SettingsStore';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminAccess'>;

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

export function AdminAccessScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const [pin, setPin] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [error, setError] = useState('');

  const redirectTo = route.params?.redirectTo ?? 'AdminSettings';
  const now = Date.now();
  const lockRemaining = lockedUntil && lockedUntil > now ? lockedUntil - now : 0;
  const isLocked = lockRemaining > 0;
  const lockoutMessage = (remainingMs: number): string => {
    const seconds = Math.max(1, Math.ceil(remainingMs / 1000));
    return t('adminAccess.lockout', { seconds });
  };

  const submitPin = async () => {
    if (isVerifying || isLocked) {
      return;
    }

    setIsVerifying(true);
    setError('');
    try {
      const expectedHash = settingsStore.getSettings().pinHash;
      const valid = await verifyPin(pin, expectedHash);

      if (!valid) {
        const nextAttempts = attempts + 1;
        if (nextAttempts >= MAX_ATTEMPTS) {
          setAttempts(0);
          setLockedUntil(Date.now() + LOCKOUT_MS);
          setError(lockoutMessage(LOCKOUT_MS));
          return;
        }

        setAttempts(nextAttempts);
        setError(t('adminAccess.incorrectPin', { attemptsLeft: MAX_ATTEMPTS - nextAttempts }));
        return;
      }

      setAttempts(0);
      setLockedUntil(null);
      setPin('');
      navigation.replace('AdminFlow', { screen: redirectTo });
    } finally {
      setIsVerifying(false);
    }
  };

  const cancel = () => {
    navigation.replace('GuestFlow', { screen: 'Welcome' });
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>{t('adminAccess.title')}</Text>
        <Text style={styles.subtitle}>{t('adminAccess.subtitle')}</Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isVerifying && !isLocked}
          keyboardType="number-pad"
          maxLength={8}
          onChangeText={setPin}
          placeholder={t('adminAccess.pinPlaceholder')}
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          style={styles.pinInput}
          testID="admin-pin-input"
          value={pin}
        />
        {isLocked ? <Text style={styles.errorText}>{lockoutMessage(lockRemaining)}</Text> : null}
        {!isLocked && error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>

      <View style={styles.actions}>
        <GhostButton label={t('common.cancel')} onPress={cancel} testID="admin-access-cancel-button" />
        <PrimaryButton
          disabled={pin.trim().length === 0 || isVerifying || isLocked}
          label={isVerifying ? t('adminAccess.checking') : t('adminAccess.unlock')}
          onPress={() => void submitPin()}
          testID="admin-access-submit-button"
        />
      </View>

      <Pressable onPress={cancel} style={styles.backHotspot} testID="admin-access-backdrop">
        <Text style={styles.backHotspotText}>{t('adminAccess.backToWelcome')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.bgPrimary,
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  pinInput: {
    backgroundColor: colors.bgPrimary,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.textPrimary,
    fontSize: 18,
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  errorText: {
    color: colors.error,
    fontSize: 13,
  },
  actions: {
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  backHotspot: {
    alignItems: 'center',
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
  },
  backHotspotText: {
    color: colors.textMuted,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
});
