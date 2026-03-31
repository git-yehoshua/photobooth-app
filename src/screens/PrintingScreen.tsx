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
import { BleThermalAdapter, printManager } from '../modules/print';
import { useSessionStore } from '../modules/session/sessionStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'Printing'>;

type CopyStatus = 'queued' | 'printing' | 'done' | 'failed';

function copyStatusLabel(status: CopyStatus): string {
  switch (status) {
    case 'printing':
      return 'Printing';
    case 'done':
      return 'Done';
    case 'failed':
      return 'Failed';
    default:
      return 'Queued';
  }
}

export function PrintingScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const quantity = useSessionStore((state) => state.quantity);
  const selectedLayout = useSessionStore((state) => state.selectedLayout);
  const activeFilter = useSessionStore((state) => state.activeFilter);
  const capturedPhotos = useSessionStore((state) => state.capturedPhotos);
  const selectedPhotoIndices = useSessionStore((state) => state.selectedPhotoIndices);
  const actions = useSessionStore((state) => state.actions);
  const sessionId = useSessionStore((state) => state.sessionId);

  const [statusMessage, setStatusMessage] = useState('Preparing print job...');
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

  useEffect(() => {
    printManager.registerAdapter(new BleThermalAdapter());
  }, []);

  const skipToShare = useCallback(() => {
    actions.transitionTo('SHARING');
    navigation.replace('Share');
  }, [actions, navigation]);

  const runPrint = useCallback(
    async (startFromCopy = 1) => {
      if (!selectedLayout) {
        setHasError(true);
        setStatusMessage('Missing layout. Go back and choose a layout first.');
        return;
      }

      if (selectedPhotoUris.length === 0) {
        setHasError(true);
        setStatusMessage('No selected photos available. Go back and choose photos first.');
        return;
      }

      setIsPrinting(true);
      setHasError(false);
      setFailedCopy(null);
      let workingCopy = startFromCopy;

      try {
        for (let copyIndex = startFromCopy; copyIndex <= totalCopies; copyIndex += 1) {
          workingCopy = copyIndex;
          setActiveCopy(copyIndex);
          setStatusMessage(`Printing copy ${copyIndex} of ${totalCopies}...`);

          await printManager.print({
            id: `print-${sessionId ?? Date.now()}-${copyIndex}`,
            mode: 'thermal',
            copies: 1,
            layout: selectedLayout,
            sourceUris: selectedPhotoUris,
            filterPreset: activeFilter,
          });

          setCompletedCopies(copyIndex);
        }

        setActiveCopy(0);
        setStatusMessage('All copies sent to printer. Moving to share...');
        actions.transitionTo('SHARING');
        navigation.replace('Share');
      } catch (error) {
        actions.transitionTo('ERROR_PRINT');
        setHasError(true);
        setFailedCopy(workingCopy);

        if (error instanceof Error) {
          setStatusMessage(`Print failed on copy ${workingCopy}: ${error.message}`);
        } else {
          setStatusMessage(`Print failed on copy ${workingCopy}.`);
        }
      } finally {
        setIsPrinting(false);
      }
    },
    [actions, activeFilter, navigation, selectedLayout, selectedPhotoUris, sessionId, totalCopies]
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
    <ScreenFrame subtitle={`Queued copies: ${totalCopies}`} title={t('printing.title')}>
      <View style={styles.statusCard}>
        <Text style={styles.statusText}>{statusMessage}</Text>
      </View>

      <View style={styles.progressList}>
        {copyStatuses.map((copy) => (
          <View key={copy.copyNumber} style={styles.progressRow}>
            <Text style={styles.progressLabel}>Copy {copy.copyNumber}</Text>
            <Text style={[styles.progressValue, copy.status === 'failed' && styles.failedValue]}>
              {copyStatusLabel(copy.status)}
            </Text>
          </View>
        ))}
      </View>

      {hasError ? (
        <View style={styles.actions}>
          <GhostButton
            label="Skip for now"
            onPress={skipToShare}
            disabled={isPrinting}
            testID="printing-skip-button"
          />
          <PrimaryButton
            label={isPrinting ? 'Retrying...' : 'Try again'}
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
    borderColor: 'rgba(200,214,245,0.14)',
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
    borderColor: 'rgba(200,214,245,0.14)',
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
