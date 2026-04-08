import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';

interface GhostButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  testID?: string;
}

export function GhostButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  loadingLabel,
  testID,
}: GhostButtonProps) {
  const displayLabel = loading ? loadingLabel ?? label : label;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        (disabled || loading) && styles.disabledButton,
        pressed && !disabled && !loading && styles.pressedButton,
      ]}
    >
      <View style={styles.content}>
        {loading ? <ActivityIndicator color={colors.textPrimary} size="small" /> : null}
        <Text style={styles.label}>{displayLabel}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: colors.bgElevated,
    borderColor: colors.borderSubtle,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    width: '100%',
  },
  disabledButton: {
    opacity: 0.35,
  },
  pressedButton: {
    backgroundColor: colors.bgSurface,
  },
  content: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
  },
  label: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '500',
  },
});
