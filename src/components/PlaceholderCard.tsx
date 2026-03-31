import { StyleSheet, Text } from 'react-native';

import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { FrostedCard } from './FrostedCard';

interface PlaceholderCardProps {
  body: string;
}

export function PlaceholderCard({ body }: PlaceholderCardProps) {
  return (
    <FrostedCard>
      <Text style={styles.text}>{body}</Text>
    </FrostedCard>
  );
}

const styles = StyleSheet.create({
  text: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: spacing.sm,
  },
});
