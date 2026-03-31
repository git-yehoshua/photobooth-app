import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';

interface GhostButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

export function GhostButton({ label, onPress, disabled = false, testID }: GhostButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        disabled && styles.disabledButton,
        pressed && !disabled && styles.pressedButton,
      ]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderColor: 'rgba(200, 214, 245, 0.3)',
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
    backgroundColor: 'rgba(200, 214, 245, 0.06)',
  },
  label: {
    color: colors.accentMoon,
    fontSize: 17,
    fontWeight: '400',
  },
});
