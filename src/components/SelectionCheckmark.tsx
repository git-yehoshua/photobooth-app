import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { colors } from '../constants/colors';

interface SelectionCheckmarkProps {
  size?: 'sm' | 'md';
  visible: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SelectionCheckmark({ size = 'md', visible, style }: SelectionCheckmarkProps) {
  if (!visible) {
    return null;
  }

  return (
    <View pointerEvents="none" style={[styles.badge, size === 'sm' ? styles.badgeSmall : null, style]}>
      <View style={[styles.check, size === 'sm' ? styles.checkSmall : null]} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    backgroundColor: colors.accentGlow,
    borderRadius: 10,
    height: 20,
    justifyContent: 'center',
    position: 'absolute',
    right: 10,
    top: 10,
    width: 20,
  },
  badgeSmall: {
    borderRadius: 8,
    height: 16,
    right: 8,
    top: 8,
    width: 16,
  },
  check: {
    borderBottomColor: '#FFFFFF',
    borderBottomWidth: 2,
    borderLeftColor: '#FFFFFF',
    borderLeftWidth: 2,
    height: 7,
    marginTop: -1,
    transform: [{ rotate: '-45deg' }],
    width: 11,
  },
  checkSmall: {
    borderBottomWidth: 1.5,
    borderLeftWidth: 1.5,
    height: 5,
    width: 8,
  },
});
