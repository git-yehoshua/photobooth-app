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

type Props = NativeStackScreenProps<GuestStackParamList, 'PhotoSelect'>;

export function PhotoSelectScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const capturedPhotos = useSessionStore((state) => state.capturedPhotos);
  const requiredSelections = useSessionStore((state) => state.requiredSelections);
  const actions = useSessionStore((state) => state.actions);

  const applyMockSelection = () => {
    const mockSelection = capturedPhotos
      .slice(0, requiredSelections)
      .map((_, index) => index);

    actions.setSelectedPhotos(mockSelection);
  };

  return (
    <ScreenFrame
      subtitle={`Need ${requiredSelections} selected photos`}
      title={t('photoSelect.title')}
    >
      <PlaceholderCard body="Photo grid, order badges, and lightbox interactions are scaffolded for a dedicated Phase 2 pass." />
      <Text style={styles.caption}>Captured photos in session: {capturedPhotos.length}</Text>
      <View style={styles.actions}>
        <GhostButton label="Mock select photos" onPress={applyMockSelection} />
        <PrimaryButton label={t('common.next')} onPress={() => navigation.navigate('FilterFinalize')} />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  caption: {
    color: colors.textMuted,
    fontSize: 14,
  },
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
