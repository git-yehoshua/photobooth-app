import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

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
      setStatus('New PIN must be 4 to 8 digits.');
      return;
    }

    if (newPin !== confirmPin) {
      setStatus('New PIN and confirmation do not match.');
      return;
    }

    setIsSaving(true);
    try {
      const settings = settingsStore.getSettings();
      const currentPinValid = await verifyPin(currentPin, settings.pinHash);
      if (!currentPinValid) {
        setStatus('Current PIN is incorrect.');
        return;
      }

      const nextPinHash = await hashPin(newPin);
      settingsStore.updateSettings({ pinHash: nextPinHash });
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setStatus('Admin PIN updated.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ScreenFrame subtitle="Protect operator settings access" title="PIN settings">
      <View style={styles.card}>
        <Text style={styles.label}>Current PIN</Text>
        <TextInput
          keyboardType="number-pad"
          maxLength={8}
          onChangeText={setCurrentPin}
          placeholder="Enter current PIN"
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          style={styles.input}
          testID="pin-settings-current-input"
          value={currentPin}
        />

        <Text style={styles.label}>New PIN</Text>
        <TextInput
          keyboardType="number-pad"
          maxLength={8}
          onChangeText={setNewPin}
          placeholder="4 to 8 digits"
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          style={styles.input}
          testID="pin-settings-new-input"
          value={newPin}
        />

        <Text style={styles.label}>Confirm new PIN</Text>
        <TextInput
          keyboardType="number-pad"
          maxLength={8}
          onChangeText={setConfirmPin}
          placeholder="Repeat new PIN"
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          style={styles.input}
          testID="pin-settings-confirm-input"
          value={confirmPin}
        />
      </View>

      {status ? (
        <Text style={[styles.status, status.includes('updated') ? styles.successStatus : styles.errorStatus]}>{status}</Text>
      ) : null}

      <View style={styles.actions}>
        <GhostButton label="Back" onPress={() => navigation.goBack()} testID="pin-settings-back-button" />
        <PrimaryButton
          disabled={isSaving || !currentPin || !newPin || !confirmPin}
          label={isSaving ? 'Saving...' : 'Update PIN'}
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
    borderColor: 'rgba(200,214,245,0.16)',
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
    borderColor: 'rgba(200,214,245,0.22)',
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
