import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useEffect, useMemo, useState } from 'react';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList, RootStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { StripLayoutPreview } from '../components/StripLayoutPreview';
import { colors } from '../constants/colors';
import { LAYOUT_CONFIGS } from '../constants/layouts';
import { spacing } from '../constants/spacing';
import { buildStripBrandingLines } from '../modules/print/stripBranding';
import { getStripStyleLabelKey, getThermalTuneLabelKey } from '../modules/print/stripThemes';
import { getPrinterReadiness } from '../modules/print/printerReadiness';
import { useSessionStore } from '../modules/session/sessionStore';
import { settingsStore } from '../modules/settings/SettingsStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'StripReview'>;

export function StripReviewScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const quantity = useSessionStore((state) => state.quantity);
  const capturedPhotos = useSessionStore((state) => state.capturedPhotos);
  const selectedIndices = useSessionStore((state) => state.selectedPhotoIndices);
  const selectedLayout = useSessionStore((state) => state.selectedLayout);
  const activeFilter = useSessionStore((state) => state.activeFilter);
  const thermalTone = useSessionStore((state) => state.thermalTone);
  const activeFrame = useSessionStore((state) => state.activeFrame);
  const composedStripUri = useSessionStore((state) => state.composedStripUri);
  const actions = useSessionStore((state) => state.actions);
  const settings = settingsStore.getSettings();
  const printerReadiness = getPrinterReadiness(settings.printerConfig);
  const [pendingAction, setPendingAction] = useState<'printerSetup' | 'print' | null>(null);

  useEffect(() => {
    actions.transitionTo('STRIP_REVIEW');
  }, [actions]);

  useEffect(() => {
    return navigation.addListener('blur', () => {
      setPendingAction(null);
    });
  }, [navigation]);

  const proceedToPrint = () => {
    if (pendingAction || !printerReadiness.ready) {
      return;
    }

    setPendingAction('print');
    if (!printerReadiness.ready) {
      return;
    }

    actions.transitionTo('PRINTING');
    requestAnimationFrame(() => {
      navigation.navigate('Printing');
    });
  };

  const openPrinterSetup = () => {
    if (pendingAction) {
      return;
    }

    setPendingAction('printerSetup');
    const parent = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
    requestAnimationFrame(() => {
      parent?.navigate('AdminAccess', { redirectTo: 'PrinterSetup' });
    });
  };

  const selectedUris = useMemo(
    () =>
      selectedIndices
        .map((index) => capturedPhotos[index])
        .filter((value): value is string => Boolean(value)),
    [capturedPhotos, selectedIndices]
  );
  const isWide = width >= 900;
  const layoutLabel = selectedLayout ? LAYOUT_CONFIGS[selectedLayout].label : '-';
  const brandingLines = buildStripBrandingLines({
    eventName: settings.eventName,
    showDateOnStrip: settings.showDateOnStrip,
    showEventNameOnStrip: settings.showEventNameOnStrip,
  });
  const actionStatusMessage =
    pendingAction === 'printerSetup'
      ? t('review.openingPrinterSetup')
      : pendingAction === 'print'
        ? t('review.preparingPrint')
        : null;
  const isActionPending = pendingAction !== null;

  return (
    <ScreenFrame
      maxWidth={isWide ? 760 : undefined}
      subtitle={t('review.subtitle', { selected: selectedUris.length, copies: quantity })}
      title={t('review.title')}
    >
      <View style={styles.contentBody}>
        <View style={styles.previewCard}>
          {composedStripUri ? (
            <Image resizeMode="contain" source={{ uri: composedStripUri }} style={styles.previewImage} />
          ) : (
            <StripLayoutPreview
              brandingLines={brandingLines}
              framePreset={activeFrame}
              layout={selectedLayout ?? 'classic'}
              photoUris={selectedUris}
              size="lg"
            />
          )}
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLine}>{t('review.summaryLayout', { layout: layoutLabel })}</Text>
          <Text style={styles.summaryLine}>{t('review.summaryFilter', { filter: t(getThermalTuneLabelKey(activeFilter)) })}</Text>
          <Text style={styles.summaryLine}>{t('review.summaryTone', { tone: t(`finalize.tones.${thermalTone}`) })}</Text>
          <Text style={styles.summaryLine}>{t('review.summaryStyle', { style: t(getStripStyleLabelKey(activeFrame)) })}</Text>
          <Text style={styles.summaryLine}>{t('review.summaryCopies', { copies: quantity })}</Text>
        </View>

        <Text style={styles.caption}>{t('review.caption')}</Text>
        <View style={styles.readinessCard} testID="strip-review-printer-readiness-card">
          <Text style={styles.readinessTitle}>{t('review.printerStatus', { status: printerReadiness.statusLabel })}</Text>
          <Text style={styles.readinessReason}>{printerReadiness.reason}</Text>
          {!printerReadiness.ready ? (
            <GhostButton
              label={t('review.configurePrinter')}
              loading={pendingAction === 'printerSetup'}
              loadingLabel={t('review.openingPrinterSetup')}
              onPress={openPrinterSetup}
              testID="strip-review-configure-printer-button"
            />
          ) : null}
        </View>
      </View>

      <View style={styles.actionsRow}>
        <GhostButton
          label={t('review.edit')}
          onPress={() => navigation.goBack()}
          disabled={isActionPending}
          testID="strip-review-edit-button"
        />
        <PrimaryButton
          label={printerReadiness.ready ? t('review.printNow') : t('review.fixPrinter')}
          loading={isActionPending}
          loadingLabel={pendingAction === 'printerSetup' ? t('review.openingPrinterSetup') : t('review.preparingPrint')}
          onPress={printerReadiness.ready ? proceedToPrint : openPrinterSetup}
          testID="strip-review-print-button"
        />
        {actionStatusMessage ? <Text style={styles.actionStatus}>{actionStatusMessage}</Text> : null}
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  contentBody: {
    gap: spacing.md,
  },
  summaryCard: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
  previewCard: {
    alignItems: 'center',
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 16,
    borderWidth: 1,
    padding: spacing.md,
  },
  previewImage: {
    height: 320,
    maxWidth: '100%',
    width: '100%',
  },
  summaryLine: {
    color: colors.textPrimary,
    fontSize: 14,
  },
  caption: {
    color: colors.textMuted,
    fontSize: 14,
  },
  readinessCard: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 14,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  readinessTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  readinessReason: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  actionsRow: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
  actionStatus: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
});
