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
import { chooseBalancedPictureSize } from '../modules/camera/pictureSize';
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
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined);
  const cameraRef = useRef<CameraView>(null);
  const cancelAutoCaptureRef = useRef(false);
  const didResolvePictureSizeRef = useRef(false);

  const shotCounter = useMemo(
    () => t('camera.shotCounter', { current: capturedCount, total: requiredShots }),
    [capturedCount, requiredShots, t]
  );

  useEffect(() => {
    actions.transitionTo('CAPTURING');
  }, [actions]);

  useEffect(() => {
    return () => {
      cancelAutoCaptureRef.current = true;
    };
  }, []);

  useEffect(() => {
    didResolvePictureSizeRef.current = false;
    setPictureSize(undefined);
  }, [facing]);

  const handleCameraReady = async () => {
    if (didResolvePictureSizeRef.current || !cameraRef.current) {
      return;
    }

    didResolvePictureSizeRef.current = true;

    try {
      const sizes = await cameraRef.current.getAvailablePictureSizesAsync();
      const preferredSize = chooseBalancedPictureSize(sizes);
      if (preferredSize) {
        setPictureSize(preferredSize);
      }
    } catch {
      // Keep Expo Camera's default picture size when the device doesn't expose size info.
    }
  };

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

        await runCountdown(countdownSeconds, t('camera.capturingIn'));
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

        await runCountdown(gapBetweenShotsSeconds, t('camera.nextShotIn'));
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
      <ScreenFrame subtitle={shotCounter} title={t('camera.title')}>
        <Text style={styles.caption}>{t('camera.loadingPermission')}</Text>
      </ScreenFrame>
    );
  }

  if (!permission.granted) {
    return (
      <ScreenFrame subtitle={shotCounter} title={t('camera.title')}>
        <Text style={styles.caption}>{t('camera.permissionRequired')}</Text>
        <View style={styles.actions}>
          <PrimaryButton
            label={t('camera.grantPermission')}
            onPress={requestPermission}
            testID="camera-permission-button"
          />
        </View>
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame subtitle={shotCounter} title={t('camera.title')}>
      <View style={styles.statusCard}>
        <Text style={styles.caption}>
          {isAutoCaptureRunning
            ? countdownValue != null
              ? t('camera.countdownWithValue', { label: countdownLabel, value: countdownValue })
              : t('camera.capturing')
            : t('camera.readyForShots', { total: requiredShots })}
        </Text>
      </View>

      <View style={styles.cameraCard}>
        <CameraView
          facing={facing}
          mode="picture"
          onCameraReady={() => void handleCameraReady()}
          pictureSize={pictureSize}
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
          label={facing === 'front' ? t('camera.switchToBack') : t('camera.switchToFront')}
          onPress={() => setFacing((prev) => (prev === 'front' ? 'back' : 'front'))}
          disabled={isCapturing || isAutoCaptureRunning}
          testID="camera-switch-button"
        />
        <GhostButton
          label={isCapturing ? t('camera.capturing') : t('camera.captureNow')}
          onPress={() => captureShot(false)}
          disabled={isCapturing || isAutoCaptureRunning || capturedCount >= requiredShots}
          testID="camera-capture-button"
        />
        <GhostButton
          label={isAutoCaptureRunning ? t('camera.stopAutoCapture') : t('camera.startAutoCapture')}
          onPress={isAutoCaptureRunning ? stopAutoCapture : () => void startAutoCapture()}
          disabled={isCapturing || (!isAutoCaptureRunning && capturedCount >= requiredShots)}
          testID="camera-auto-capture-button"
        />
        <GhostButton
          label={t('camera.retakeLast')}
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
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  cameraCard: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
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
