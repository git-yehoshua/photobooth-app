import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { settingsStore } from '../modules/settings/SettingsStore';
import { useSessionStore } from '../modules/session/sessionStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'Printing'>;

type CopyStatus = 'queued' | 'printing' | 'done' | 'failed';

function copyStatusKey(status: CopyStatus): string {
  switch (status) {
    case 'printing':
      return 'printing.copyStatus.printing';
    case 'done':
      return 'printing.copyStatus.done';
    case 'failed':
      return 'printing.copyStatus.failed';
    default:
      return 'printing.copyStatus.queued';
  }
}

export function PrintingScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const quantity = useSessionStore((state) => state.quantity);
  const selectedLayout = useSessionStore((state) => state.selectedLayout);
  const capturedPhotos = useSessionStore((state) => state.capturedPhotos);
  const selectedPhotoIndices = useSessionStore((state) => state.selectedPhotoIndices);
  const activeFilter = useSessionStore((state) => state.activeFilter);
  const thermalTone = useSessionStore((state) => state.thermalTone);
  const activeFrame = useSessionStore((state) => state.activeFrame);
  const actions = useSessionStore((state) => state.actions);
  const sessionId = useSessionStore((state) => state.sessionId);

  const [statusMessage, setStatusMessage] = useState(t('printing.renderingStrip'));
  const [isPrinting, setIsPrinting] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [activeCopy, setActiveCopy] = useState<number>(0);
  const [completedCopies, setCompletedCopies] = useState<number>(0);
  const [failedCopy, setFailedCopy] = useState<number | null>(null);

  const hasStartedRef = useRef(false);
  const totalCopies = Math.max(1, quantity);
  const selectedPhotoUris = useMemo(
    () =>
      selectedPhotoIndices
        .map((index) => capturedPhotos[index])
        .filter((value): value is string => Boolean(value)),
    [capturedPhotos, selectedPhotoIndices]
  );

  const ensureThermalAdapterReady = useCallback(async () => {
    const printerConfig = settingsStore.getSettings().printerConfig;
    const { printManager } = await import('../modules/print/PrintManager');

    if (printerConfig.transport === 'classic') {
      const { ClassicThermalAdapter } = await import('../modules/print/adapters/ClassicThermalAdapter');
      printManager.registerAdapter(new ClassicThermalAdapter());
      return printManager;
    }

    if (printerConfig.transport === 'ble') {
      const { BleThermalAdapter } = await import('../modules/print/adapters/BleThermalAdapter');
      printManager.registerAdapter(new BleThermalAdapter());
      return printManager;
    }

    throw new Error(`Printer transport "${printerConfig.transport}" is not supported for thermal print yet.`);
  }, []);

  const skipToShare = useCallback(() => {
    actions.transitionTo('SHARING');
    navigation.replace('Share');
  }, [actions, navigation]);

  const runPrint = useCallback(
    async (startFromCopy = 1) => {
      if (!selectedLayout) {
        setHasError(true);
        setStatusMessage(t('printing.errorMissingLayout'));
        return;
      }

      if (selectedPhotoUris.length === 0) {
        setHasError(true);
        setStatusMessage(t('printing.errorMissingPhotos'));
        return;
      }

      setIsPrinting(true);
      setHasError(false);
      setFailedCopy(null);
      let workingCopy = startFromCopy;

      try {
        const activeTone = thermalTone === 'bw' ? t('finalize.tones.bw') : t('finalize.tones.grayscale');
        setStatusMessage(`${t('printing.renderingStrip')} (${activeTone})`);
        const printManager = await ensureThermalAdapterReady();
        const prepared = await printManager.prepare({
          id: `print-${sessionId ?? Date.now()}-prepared`,
          mode: 'thermal',
          copies: 1,
          layout: selectedLayout,
          sourceUris: selectedPhotoUris,
          filterPreset: activeFilter,
          thermalTone,
          framePreset: activeFrame,
        });

        for (let copyIndex = startFromCopy; copyIndex <= totalCopies; copyIndex += 1) {
          workingCopy = copyIndex;
          setActiveCopy(copyIndex);
          setStatusMessage(t('printing.sendingCopyProgress', { current: copyIndex, total: totalCopies }));
          await printManager.printPrepared(prepared);
          setCompletedCopies(copyIndex);
        }

        setActiveCopy(0);
        setStatusMessage(t('printing.doneMovingToShare'));
        actions.transitionTo('SHARING');
        navigation.replace('Share');
      } catch (error) {
        actions.transitionTo('ERROR_PRINT');
        setHasError(true);
        setFailedCopy(workingCopy);

        if (error instanceof Error) {
          setStatusMessage(t('printing.errorWithMessage', { copy: workingCopy, message: error.message }));
        } else {
          setStatusMessage(t('printing.errorGeneric', { copy: workingCopy }));
        }
      } finally {
        setIsPrinting(false);
      }
    },
    [actions, activeFilter, activeFrame, ensureThermalAdapterReady, navigation, selectedLayout, selectedPhotoUris, sessionId, t, thermalTone, totalCopies]
  );

  useEffect(() => {
    actions.transitionTo('PRINTING');
    if (hasStartedRef.current) {
      return;
    }

    hasStartedRef.current = true;
    void runPrint(1);
  }, [actions, runPrint]);

  const copyStatuses = useMemo(() => {
    return Array.from({ length: totalCopies }, (_, index) => {
      const copyNumber = index + 1;

      let status: CopyStatus = 'queued';
      if (copyNumber <= completedCopies) {
        status = 'done';
      }
      if (activeCopy === copyNumber && isPrinting) {
        status = 'printing';
      }
      if (failedCopy === copyNumber) {
        status = 'failed';
      }

      return {
        copyNumber,
        status,
      };
    });
  }, [activeCopy, completedCopies, failedCopy, isPrinting, totalCopies]);

  const retryFailed = () => {
    const restartFrom = failedCopy ?? completedCopies + 1;
    void runPrint(Math.max(1, restartFrom));
  };

  return (
    <ScreenFrame subtitle={t('printing.queuedCopies', { count: totalCopies })} title={t('printing.title')}>
      <View style={styles.statusCard}>
        <Text style={styles.statusText}>{statusMessage}</Text>
      </View>

      <View style={styles.progressList}>
        {copyStatuses.map((copy) => (
          <View key={copy.copyNumber} style={styles.progressRow}>
            <Text style={styles.progressLabel}>{t('printing.copyLabel', { copy: copy.copyNumber })}</Text>
            <Text style={[styles.progressValue, copy.status === 'failed' && styles.failedValue]}>
              {t(copyStatusKey(copy.status))}
            </Text>
          </View>
        ))}
      </View>

      {hasError ? (
        <View style={styles.actions}>
          <GhostButton
            label={t('printing.skip')}
            onPress={skipToShare}
            disabled={isPrinting}
            testID="printing-skip-button"
          />
          <PrimaryButton
            label={isPrinting ? t('printing.retrying') : t('printing.retry')}
            onPress={retryFailed}
            disabled={isPrinting}
            testID="printing-retry-button"
          />
        </View>
      ) : null}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  statusCard: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 88,
    padding: spacing.md,
  },
  statusText: {
    color: colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
  },
  progressList: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  progressRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    color: colors.textPrimary,
    fontSize: 14,
  },
  progressValue: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  failedValue: {
    color: colors.error,
  },
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
