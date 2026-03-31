import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PlaceholderCard } from '../components/PlaceholderCard';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'StripReview'>;

export function StripReviewScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const quantity = useSessionStore((state) => state.quantity);
  const selectedPhotos = useSessionStore((state) => state.selectedPhotoIndices.length);

  return (
    <ScreenFrame subtitle={`${selectedPhotos} selected • ${quantity} copies`} title={t('review.title')}>
      <PlaceholderCard body="Final strip review, timelapse preview, and copy pagination are ready for implementation on top of the composition pipeline." />
      <Text style={styles.caption}>This is the final confirmation step before print.</Text>
      <View style={styles.actionsRow}>
        <GhostButton label="Edit" onPress={() => navigation.goBack()} />
        <PrimaryButton label="Print now" onPress={() => navigation.navigate('Printing')} />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  caption: {
    color: colors.textMuted,
    fontSize: 14,
  },
  actionsRow: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
