import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { CameraView, type CameraType, useCameraPermissions } from 'expo-camera';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';
import { settingsStore } from '../modules/settings/SettingsStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'Camera'>;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function CameraScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const actions = useSessionStore((state) => state.actions);
  const capturedCount = useSessionStore((state) => state.capturedPhotos.length);
  const capturedPhotos = useSessionStore((state) => state.capturedPhotos);
  const requiredShots = useSessionStore((state) => state.totalShotsRequired);
  const requiredSelections = useSessionStore((state) => state.requiredSelections);
  const cameraSettings = settingsStore.getSettings();
  const countdownSeconds = cameraSettings.countdownSeconds;
  const gapBetweenShotsSeconds = cameraSettings.gapBetweenShotsSeconds;
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('front');
  const [isCapturing, setIsCapturing] = useState(false);
  const [isAutoCaptureRunning, setIsAutoCaptureRunning] = useState(false);
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  const [countdownLabel, setCountdownLabel] = useState<string>('');
  const cameraRef = useRef<CameraView>(null);
  const cancelAutoCaptureRef = useRef(false);

  const shotCounter = useMemo(() => `${capturedCount} / ${requiredShots}`, [capturedCount, requiredShots]);

  useEffect(() => {
    actions.transitionTo('CAPTURING');
  }, [actions]);

  useEffect(() => {
    return () => {
      cancelAutoCaptureRef.current = true;
    };
  }, []);

  const captureShot = async (replaceLast = false) => {
    if (isCapturing || !cameraRef.current) {
      return false;
    }

    const currentCapturedCount = useSessionStore.getState().capturedPhotos.length;
    if (!replaceLast && currentCapturedCount >= requiredShots) {
      return false;
    }

    if (replaceLast && currentCapturedCount === 0) {
      return false;
    }

    setIsCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
      });
      if (photo?.uri) {
        if (replaceLast) {
          actions.replaceLastCapturedPhoto(photo.uri);
        } else {
          actions.addCapturedPhoto(photo.uri);
        }
        return true;
      }
      return false;
    } finally {
      setIsCapturing(false);
    }
  };

  const runCountdown = async (seconds: number, label: string) => {
    if (seconds <= 0) {
      return;
    }

    setCountdownLabel(label);
    for (let remaining = seconds; remaining > 0; remaining -= 1) {
      if (cancelAutoCaptureRef.current) {
        return;
      }

      setCountdownValue(remaining);
      await delay(1000);
    }
    setCountdownValue(null);
  };

  const startAutoCapture = async () => {
    if (isAutoCaptureRunning || isCapturing || !cameraRef.current) {
      return;
    }

    cancelAutoCaptureRef.current = false;
    setIsAutoCaptureRunning(true);
    setCountdownLabel('');
    setCountdownValue(null);

    try {
      while (!cancelAutoCaptureRef.current) {
        const currentCapturedCount = useSessionStore.getState().capturedPhotos.length;
        if (currentCapturedCount >= requiredShots) {
          break;
        }

        await runCountdown(countdownSeconds, 'Capturing in');
        if (cancelAutoCaptureRef.current) {
          break;
        }

        const didCapture = await captureShot(false);
        if (!didCapture) {
          break;
        }

        const remainingShots = requiredShots - useSessionStore.getState().capturedPhotos.length;
        if (remainingShots <= 0) {
          break;
        }

        await runCountdown(gapBetweenShotsSeconds, 'Next shot in');
      }
    } finally {
      setIsAutoCaptureRunning(false);
      setCountdownValue(null);
      setCountdownLabel('');
      cancelAutoCaptureRef.current = false;
    }
  };

  const stopAutoCapture = () => {
    cancelAutoCaptureRef.current = true;
  };

  const canProceed = capturedCount >= requiredSelections;

  if (!permission) {
    return (
      <ScreenFrame subtitle={`Shots: ${shotCounter}`} title={t('camera.title')}>
        <Text style={styles.caption}>Loading camera permission...</Text>
      </ScreenFrame>
    );
  }

  if (!permission.granted) {
    return (
      <ScreenFrame subtitle={`Shots: ${shotCounter}`} title={t('camera.title')}>
        <Text style={styles.caption}>Camera permission is required to continue.</Text>
        <View style={styles.actions}>
          <PrimaryButton label="Grant camera permission" onPress={requestPermission} testID="camera-permission-button" />
        </View>
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame subtitle={`Shots: ${shotCounter}`} title={t('camera.title')}>
      <View style={styles.statusCard}>
        <Text style={styles.caption}>
          {isAutoCaptureRunning
            ? countdownValue != null
              ? `${countdownLabel} ${countdownValue}...`
              : 'Capturing...'
            : `Ready to capture ${requiredShots} shots.`}
        </Text>
      </View>

      <View style={styles.cameraCard}>
        <CameraView
          facing={facing}
          mode="picture"
          ref={cameraRef}
          style={styles.cameraView}
          testID="camera-preview"
        />
      </View>

      <View style={styles.thumbnailRow}>
        {capturedPhotos.slice(-5).map((uri) => (
          <Image key={uri} source={{ uri }} style={styles.thumbnail} />
        ))}
      </View>

      <View style={styles.actions}>
        <GhostButton
          label={facing === 'front' ? 'Switch to back camera' : 'Switch to front camera'}
          onPress={() => setFacing((prev) => (prev === 'front' ? 'back' : 'front'))}
          disabled={isCapturing || isAutoCaptureRunning}
          testID="camera-switch-button"
        />
        <GhostButton
          label={isCapturing ? 'Capturing...' : 'Capture shot now'}
          onPress={() => captureShot(false)}
          disabled={isCapturing || isAutoCaptureRunning || capturedCount >= requiredShots}
          testID="camera-capture-button"
        />
        <GhostButton
          label={isAutoCaptureRunning ? 'Stop auto capture' : 'Start auto capture'}
          onPress={isAutoCaptureRunning ? stopAutoCapture : () => void startAutoCapture()}
          disabled={isCapturing || (!isAutoCaptureRunning && capturedCount >= requiredShots)}
          testID="camera-auto-capture-button"
        />
        <GhostButton
          label="Retake last"
          onPress={() => captureShot(true)}
          disabled={isCapturing || isAutoCaptureRunning || capturedCount === 0}
          testID="camera-retake-last-button"
        />
        <PrimaryButton
          label={t('common.next')}
          onPress={() => navigation.navigate('PhotoSelect')}
          disabled={!canProceed}
          testID="camera-next-button"
        />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  statusCard: {
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(200,214,245,0.14)',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  cameraCard: {
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(200,214,245,0.16)',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cameraView: {
    height: 280,
    width: '100%',
  },
  thumbnailRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  thumbnail: {
    borderRadius: 8,
    height: 48,
    width: 48,
  },
  caption: {
    color: colors.textMuted,
    fontSize: 15,
  },
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
