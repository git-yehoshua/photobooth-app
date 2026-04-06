import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { AdminStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { hashPin, verifyPin } from '../modules/security/pinAuth';
import { settingsStore } from '../modules/settings/SettingsStore';

type Props = NativeStackScreenProps<AdminStackParamList, 'PinSettings'>;

function isValidPin(pin: string): boolean {
  return /^[0-9]{4,8}$/.test(pin);
}

export function PinSettingsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [status, setStatus] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const savePin = async () => {
    if (isSaving) {
      return;
    }

    setStatus('');
    if (!isValidPin(newPin)) {
      setStatus(t('pinSettings.invalidLength'));
      return;
    }

    if (newPin !== confirmPin) {
      setStatus(t('pinSettings.mismatch'));
      return;
    }

    setIsSaving(true);
    try {
      const settings = settingsStore.getSettings();
      const currentPinValid = await verifyPin(currentPin, settings.pinHash);
      if (!currentPinValid) {
        setStatus(t('pinSettings.currentIncorrect'));
        return;
      }

      const nextPinHash = await hashPin(newPin);
      settingsStore.updateSettings({ pinHash: nextPinHash });
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setStatus(t('pinSettings.updated'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ScreenFrame subtitle={t('pinSettings.subtitle')} title={t('pinSettings.title')}>
      <View style={styles.card}>
        <Text style={styles.label}>{t('pinSettings.currentLabel')}</Text>
        <TextInput
          keyboardType="number-pad"
          maxLength={8}
          onChangeText={setCurrentPin}
          placeholder={t('pinSettings.currentPlaceholder')}
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          style={styles.input}
          testID="pin-settings-current-input"
          value={currentPin}
        />

        <Text style={styles.label}>{t('pinSettings.newLabel')}</Text>
        <TextInput
          keyboardType="number-pad"
          maxLength={8}
          onChangeText={setNewPin}
          placeholder={t('pinSettings.newPlaceholder')}
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          style={styles.input}
          testID="pin-settings-new-input"
          value={newPin}
        />

        <Text style={styles.label}>{t('pinSettings.confirmLabel')}</Text>
        <TextInput
          keyboardType="number-pad"
          maxLength={8}
          onChangeText={setConfirmPin}
          placeholder={t('pinSettings.confirmPlaceholder')}
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          style={styles.input}
          testID="pin-settings-confirm-input"
          value={confirmPin}
        />
      </View>

      {status ? (
        <Text style={[styles.status, status === t('pinSettings.updated') ? styles.successStatus : styles.errorStatus]}>{status}</Text>
      ) : null}

      <View style={styles.actions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.goBack()} testID="pin-settings-back-button" />
        <PrimaryButton
          disabled={isSaving || !currentPin || !newPin || !confirmPin}
          label={isSaving ? t('pinSettings.saving') : t('pinSettings.update')}
          onPress={() => void savePin()}
          testID="pin-settings-save-button"
        />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.bgPrimary,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.textPrimary,
    minHeight: 46,
    paddingHorizontal: spacing.sm,
  },
  status: {
    fontSize: 13,
  },
  errorStatus: {
    color: colors.error,
  },
  successStatus: {
    color: colors.success,
  },
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
