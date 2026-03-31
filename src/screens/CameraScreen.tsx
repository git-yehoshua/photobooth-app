import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PlaceholderCard } from '../components/PlaceholderCard';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'Camera'>;

export function CameraScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const actions = useSessionStore((state) => state.actions);
  const capturedCount = useSessionStore((state) => state.capturedPhotos.length);
  const requiredShots = useSessionStore((state) => state.totalShotsRequired);

  const shotCounter = useMemo(() => `${capturedCount} / ${requiredShots}`, [capturedCount, requiredShots]);

  const captureMockShot = () => {
    actions.addCapturedPhoto(`file://mock-photo-${Date.now()}.jpg`);
  };

  return (
    <ScreenFrame subtitle={`Mock shots: ${shotCounter}`} title={t('camera.title')}>
      <PlaceholderCard body="Camera preview, countdown, and shot strip scaffolds will be wired to Vision Camera and Skia next." />
      <View style={styles.actions}>
        <GhostButton label="Mock capture" onPress={captureMockShot} />
        <PrimaryButton label={t('common.next')} onPress={() => navigation.navigate('PhotoSelect')} />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
