import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useEffect, useMemo } from 'react';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList, RootStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { LAYOUT_CONFIGS } from '../constants/layouts';
import { spacing } from '../constants/spacing';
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
  const actions = useSessionStore((state) => state.actions);
  const printerReadiness = getPrinterReadiness(settingsStore.getSettings().printerConfig);

  useEffect(() => {
    actions.transitionTo('STRIP_REVIEW');
  }, [actions]);

  const proceedToPrint = () => {
    if (!printerReadiness.ready) {
      return;
    }

    actions.transitionTo('PRINTING');
    navigation.navigate('Printing');
  };

  const openPrinterSetup = () => {
    const parent = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
    parent?.navigate('AdminAccess', { redirectTo: 'PrinterSetup' });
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

  return (
    <ScreenFrame
      maxWidth={isWide ? 760 : undefined}
      subtitle={t('review.subtitle', { selected: selectedUris.length, copies: quantity })}
      title={t('review.title')}
    >
      <View style={styles.contentBody}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLine}>{t('review.summaryLayout', { layout: layoutLabel })}</Text>
          <Text style={styles.summaryLine}>{t('review.summaryFilter', { filter: t(`filters.${activeFilter}`) })}</Text>
          <Text style={styles.summaryLine}>{t('review.summaryCopies', { copies: quantity })}</Text>
        </View>

        <Text style={styles.caption}>{t('review.caption')}</Text>
        <View style={styles.readinessCard} testID="strip-review-printer-readiness-card">
          <Text style={styles.readinessTitle}>{t('review.printerStatus', { status: printerReadiness.statusLabel })}</Text>
          <Text style={styles.readinessReason}>{printerReadiness.reason}</Text>
          {!printerReadiness.ready ? (
            <GhostButton
              label={t('review.configurePrinter')}
              onPress={openPrinterSetup}
              testID="strip-review-configure-printer-button"
            />
          ) : null}
        </View>
      </View>

      <View style={styles.actionsRow}>
        <GhostButton label={t('review.edit')} onPress={() => navigation.goBack()} testID="strip-review-edit-button" />
        <PrimaryButton
          label={printerReadiness.ready ? t('review.printNow') : t('review.fixPrinter')}
          onPress={printerReadiness.ready ? proceedToPrint : openPrinterSetup}
          testID="strip-review-print-button"
        />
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
});
