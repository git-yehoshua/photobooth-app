import { Image, StyleSheet, Text, View } from 'react-native';
import { useEffect } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'StripReview'>;

export function StripReviewScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const quantity = useSessionStore((state) => state.quantity);
  const capturedPhotos = useSessionStore((state) => state.capturedPhotos);
  const selectedIndices = useSessionStore((state) => state.selectedPhotoIndices);
  const selectedLayout = useSessionStore((state) => state.selectedLayout);
  const activeFilter = useSessionStore((state) => state.activeFilter);
  const actions = useSessionStore((state) => state.actions);

  useEffect(() => {
    actions.transitionTo('STRIP_REVIEW');
  }, [actions]);

  const proceedToPrint = () => {
    actions.transitionTo('PRINTING');
    navigation.navigate('Printing');
  };

  const selectedUris = selectedIndices
    .map((index) => capturedPhotos[index])
    .filter((value): value is string => Boolean(value));

  return (
    <ScreenFrame subtitle={`${selectedUris.length} selected - ${quantity} copies`} title={t('review.title')}>
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLine}>Layout: {selectedLayout ?? 'Not set'}</Text>
        <Text style={styles.summaryLine}>Filter: {activeFilter}</Text>
        <Text style={styles.summaryLine}>Ready copies: {quantity}</Text>
      </View>

      <View style={styles.previewRow}>
        {selectedUris.slice(0, 4).map((uri, index) => (
          <Image key={`${uri}-${index}`} source={{ uri }} style={styles.previewImage} />
        ))}
      </View>

      <Text style={styles.caption}>Confirm to print using the connected thermal BLE printer.</Text>
      <View style={styles.actionsRow}>
        <GhostButton label="Edit" onPress={() => navigation.goBack()} testID="strip-review-edit-button" />
        <PrimaryButton label="Print now" onPress={proceedToPrint} testID="strip-review-print-button" />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(200,214,245,0.14)',
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
  summaryLine: {
    color: colors.textPrimary,
    fontSize: 14,
  },
  previewRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  previewImage: {
    borderRadius: 10,
    height: 88,
    width: 72,
  },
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
