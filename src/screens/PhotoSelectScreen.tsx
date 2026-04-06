import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'PhotoSelect'>;

function toggleOrderedSelection(current: number[], index: number, maxSelections: number): number[] {
  if (current.includes(index)) {
    return current.filter((value) => value !== index);
  }

  if (current.length >= maxSelections) {
    return current;
  }

  return [...current, index];
}

export function PhotoSelectScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const capturedPhotos = useSessionStore((state) => state.capturedPhotos);
  const requiredSelections = useSessionStore((state) => state.requiredSelections);
  const selectedPhotoIndices = useSessionStore((state) => state.selectedPhotoIndices);
  const actions = useSessionStore((state) => state.actions);

  useEffect(() => {
    actions.transitionTo('PHOTO_SELECTION');
  }, [actions]);

  const handleToggle = (index: number) => {
    const next = toggleOrderedSelection(selectedPhotoIndices, index, requiredSelections);
    actions.setSelectedPhotos(next);
  };

  const canProceed = selectedPhotoIndices.length === requiredSelections;
  const remainingCount = requiredSelections - selectedPhotoIndices.length;
  const helperText =
    selectedPhotoIndices.length === requiredSelections
      ? t('photoSelect.helperComplete')
      : t('photoSelect.helperRemaining', { count: remainingCount });

  return (
    <ScreenFrame
      subtitle={t('photoSelect.subtitle', { count: requiredSelections })}
      title={t('photoSelect.title')}
    >
      <Text style={styles.caption}>{helperText}</Text>
      <View style={styles.grid}>
        {capturedPhotos.map((uri, index) => {
          const order = selectedPhotoIndices.indexOf(index);
          const selected = order >= 0;

          return (
            <Pressable
              key={`${uri}-${index}`}
              onPress={() => handleToggle(index)}
              style={[styles.photoCell, selected && styles.photoCellSelected]}
              testID={`photo-select-item-${index}`}
            >
              <Image source={{ uri }} style={styles.photo} />
              {selected ? (
                <View style={styles.orderBadge}>
                  <Text style={styles.orderBadgeText}>{order + 1}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.actions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.goBack()} testID="photo-select-back-button" />
        <PrimaryButton
          label={t('common.next')}
          onPress={() => navigation.navigate('FilterFinalize')}
          disabled={!canProceed}
          testID="photo-select-next-button"
        />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  caption: {
    color: colors.textMuted,
    fontSize: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  photoCell: {
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    borderWidth: 1,
    height: 92,
    overflow: 'hidden',
    position: 'relative',
    width: '31%',
  },
  photoCellSelected: {
    borderColor: colors.accentGlow,
    borderWidth: 2,
  },
  photo: {
    height: '100%',
    width: '100%',
  },
  orderBadge: {
    alignItems: 'center',
    backgroundColor: colors.accentPink,
    borderRadius: 999,
    height: 24,
    justifyContent: 'center',
    position: 'absolute',
    right: 6,
    top: 6,
    width: 24,
  },
  orderBadgeText: {
    color: colors.bgPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
