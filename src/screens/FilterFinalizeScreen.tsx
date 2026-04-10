import { ActivityIndicator, Image, InteractionManager, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList, RootStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { SelectionCheckmark } from '../components/SelectionCheckmark';
import { StripLayoutPreview } from '../components/StripLayoutPreview';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { buildStripBrandingLines } from '../modules/print/stripBranding';
import { getStripLayoutMetrics } from '../modules/print/stripLayoutMetrics';
import { STRIP_STYLE_OPTIONS, getStripStyleLabelKey, getThermalTuneLabelKey } from '../modules/print/stripThemes';
import { getPrinterReadiness } from '../modules/print/printerReadiness';
import { useSessionStore } from '../modules/session/sessionStore';
import { settingsStore } from '../modules/settings/SettingsStore';
import type { FilterPreset, ThermalTone } from '../types';

type Props = NativeStackScreenProps<GuestStackParamList, 'FilterFinalize'>;

const THERMAL_TONES: ThermalTone[] = ['bw', 'grayscale'];
const THERMAL_TUNING_OPTIONS: FilterPreset[] = ['original', 'bright', 'film', 'glow'];

function normalizeThermalFilterPreset(filterPreset: FilterPreset, fallbackPreset: FilterPreset = 'original'): FilterPreset {
  if (THERMAL_TUNING_OPTIONS.includes(filterPreset)) {
    return filterPreset;
  }

  return THERMAL_TUNING_OPTIONS.includes(fallbackPreset) ? fallbackPreset : 'original';
}

export function FilterFinalizeScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { height, width } = useWindowDimensions();
  const settings = settingsStore.getSettings();
  const defaultThermalFilterPreset = normalizeThermalFilterPreset(settings.defaultThermalFilterPreset ?? 'original');
  const paperWidthMM = settings.printerConfig.paperWidthMM;
  const printerReadiness = getPrinterReadiness(settings.printerConfig);
  const selectedLayout = useSessionStore((state) => state.selectedLayout);
  const capturedPhotos = useSessionStore((state) => state.capturedPhotos);
  const selectedPhotoIndices = useSessionStore((state) => state.selectedPhotoIndices);
  const selectedCount = useSessionStore((state) => state.selectedPhotoIndices.length);
  const activeFilter = normalizeThermalFilterPreset(useSessionStore((state) => state.activeFilter), defaultThermalFilterPreset);
  const thermalTone = useSessionStore((state) => state.thermalTone);
  const activeFrame = useSessionStore((state) => state.activeFrame);
  const composedStripUri = useSessionStore((state) => state.composedStripUri);
  const actions = useSessionStore((state) => state.actions);
  const [renderedPreviewUri, setRenderedPreviewUri] = useState<string | null>(composedStripUri);
  const [isRenderingPreview, setIsRenderingPreview] = useState(false);
  const [pendingAction, setPendingAction] = useState<'printerSetup' | 'print' | null>(null);
  const brandingLines = useMemo(
    () =>
      buildStripBrandingLines({
        eventName: settings.eventName,
        showDateOnStrip: settings.showDateOnStrip,
        showEventNameOnStrip: settings.showEventNameOnStrip,
      }),
    [settings.eventName, settings.showDateOnStrip, settings.showEventNameOnStrip]
  );
  const selectedUris = useMemo(
    () =>
      selectedPhotoIndices
        .map((index) => capturedPhotos[index])
        .filter((value): value is string => Boolean(value)),
    [capturedPhotos, selectedPhotoIndices]
  );
  const previewMetrics = useMemo(
    () =>
      getStripLayoutMetrics({
        brandingLineCount: brandingLines.length,
        bottomFeedDots: settings.printerConfig.bottomFeedDots,
        framePreset: activeFrame,
        horizontalOffsetDots: settings.printerConfig.horizontalOffsetDots,
        layout: selectedLayout ?? 'classic',
        layoutScalePercent: settings.printerConfig.layoutScalePercent,
        paperWidthMM,
        topFeedDots: settings.printerConfig.topFeedDots,
      }),
    [
      activeFrame,
      brandingLines.length,
      paperWidthMM,
      selectedLayout,
      settings.printerConfig.bottomFeedDots,
      settings.printerConfig.horizontalOffsetDots,
      settings.printerConfig.layoutScalePercent,
      settings.printerConfig.topFeedDots,
    ]
  );
  const previewMaxWidth = Math.max(180, width - spacing.md * 4);
  const previewMaxHeight = Math.max(300, Math.min(440, Math.floor(height * 0.46)));
  const previewStageHeight =
    previewMetrics.stripAspectRatio >= 1
      ? Math.min(previewMaxHeight, Math.floor(previewMaxWidth / previewMetrics.stripAspectRatio))
      : previewMaxHeight;
  const previewStageWidth = Math.min(
    previewMaxWidth,
    Math.max(112, Math.round(previewStageHeight * previewMetrics.stripAspectRatio))
  );
  const previewLongEdge = previewMetrics.stripAspectRatio >= 1 ? previewStageWidth : previewStageHeight;
  const previewHeroHeight = previewStageHeight + spacing.md * 2;
  const hasSelectedPhotos = selectedUris.length > 0;
  const hasRenderedPreview = Boolean(renderedPreviewUri);
  const showPlacementPreview = hasSelectedPhotos && !hasRenderedPreview;

  useEffect(() => {
    actions.transitionTo('FILTER_FINALIZE');
  }, [actions]);

  useEffect(() => {
    return navigation.addListener('blur', () => {
      setPendingAction(null);
    });
  }, [navigation]);

  useEffect(() => {
    let cancelled = false;
    let delayTimer: ReturnType<typeof setTimeout> | null = null;
    let interactionTask: ReturnType<typeof InteractionManager.runAfterInteractions> | null = null;

    const renderThermalPreview = async () => {
      if (selectedUris.length === 0) {
        setRenderedPreviewUri(null);
        actions.setComposedStrip(null);
        return;
      }

      setIsRenderingPreview(true);
      try {
        const { buildThermalPreviewDataUri } = await import('../modules/print/thermal/preview');
        const previewUri = await buildThermalPreviewDataUri({
          filterPreset: activeFilter,
          framePreset: activeFrame,
          layout: selectedLayout ?? 'classic',
          paperWidthMM,
          photoUris: selectedUris,
          tone: thermalTone,
        });

        if (!cancelled) {
          setRenderedPreviewUri(previewUri);
          actions.setComposedStrip(previewUri);
        }
      } catch (error) {
        // Keep the last successful preview on-screen so the user never sees
        // a contradictory raw fallback while the next render is recomputing.
        console.warn('Failed to build thermal preview for finalize screen.', error);
      } finally {
        if (!cancelled) {
          setIsRenderingPreview(false);
        }
      }
    };

    if (!pendingAction) {
      delayTimer = setTimeout(() => {
        interactionTask = InteractionManager.runAfterInteractions(() => {
          void renderThermalPreview();
        });
      }, 140);
    }

    return () => {
      cancelled = true;
      if (delayTimer) {
        clearTimeout(delayTimer);
      }
      interactionTask?.cancel();
    };
  }, [actions, activeFilter, activeFrame, paperWidthMM, pendingAction, selectedLayout, selectedUris, thermalTone]);

  const selectTone = (tone: ThermalTone) => {
    if (pendingAction) {
      return;
    }

    actions.setThermalTone(tone);
  };

  const selectThermalTune = (filterPreset: FilterPreset) => {
    if (pendingAction) {
      return;
    }

    actions.setFilter(filterPreset);
  };

  const selectStripStyle = (framePreset: (typeof STRIP_STYLE_OPTIONS)[number]['framePreset']) => {
    if (pendingAction) {
      return;
    }

    actions.setFrame(framePreset);
  };

  const openPrinterSetup = () => {
    setPendingAction('printerSetup');
    const parent = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
    requestAnimationFrame(() => {
      parent?.navigate('AdminAccess', { redirectTo: 'PrinterSetup' });
    });
  };

  const proceed = () => {
    if (pendingAction) {
      return;
    }

    if (!printerReadiness.ready) {
      openPrinterSetup();
      return;
    }

    setPendingAction('print');
    actions.transitionTo('PRINTING');
    requestAnimationFrame(() => {
      navigation.navigate('Printing');
    });
  };

  const actionStatusMessage =
    pendingAction === 'printerSetup'
      ? t('review.openingPrinterSetup')
      : pendingAction === 'print'
        ? t('review.preparingPrint')
        : null;
  const isActionPending = pendingAction !== null;

  return (
    <ScreenFrame subtitle={t('finalize.subtitle', { mode: t(`finalize.tones.${thermalTone}`) })} title={t('finalize.title')}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.contentScroll} showsVerticalScrollIndicator={false}>
        <View style={styles.previewCard}>
          <Text style={styles.previewLabel}>{t('finalize.previewLabel')}</Text>

          <View style={[styles.previewHero, { minHeight: previewHeroHeight }]}>
            <View style={[styles.previewStage, { height: previewStageHeight, width: previewStageWidth }]}>
              {renderedPreviewUri ? (
                <Image
                  resizeMode="contain"
                  source={{ uri: renderedPreviewUri }}
                  style={[styles.previewHeroImage, { height: previewStageHeight, width: previewStageWidth }]}
                />
              ) : (
                <View style={showPlacementPreview ? styles.previewPlacementWrap : styles.previewPlaceholderWrap}>
                  <StripLayoutPreview
                    brandingLines={brandingLines}
                    displayMode={showPlacementPreview ? 'schematic' : 'print'}
                    framePreset={activeFrame}
                    layout={selectedLayout ?? 'classic'}
                    longEdge={previewLongEdge}
                    photoUris={showPlacementPreview ? selectedUris : []}
                  />
                </View>
              )}

              {isRenderingPreview ? (
                <View style={styles.previewOverlay}>
                  <ActivityIndicator color={colors.textPrimary} size="small" />
                  <Text style={styles.previewOverlayText}>
                    {showPlacementPreview ? t('finalize.renderingPlacement') : t('finalize.rendering')}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          <Text style={styles.previewMeta}>{t('finalize.selectedCount', { count: selectedCount })}</Text>
          <Text style={styles.previewMetaSecondary}>
            {t(getThermalTuneLabelKey(activeFilter))} / {t(getStripStyleLabelKey(activeFrame))}
          </Text>
        </View>

        <View style={styles.optionGroup}>
          <Text style={styles.optionLabel}>{t('finalize.toneLabel')}</Text>
          <View style={styles.filterRow}>
            {THERMAL_TONES.map((tone) => (
              <Pressable
                key={tone}
                onPress={() => selectTone(tone)}
                testID={`thermal-tone-${tone}`}
                disabled={isActionPending}
                style={[styles.filterChip, thermalTone === tone && styles.selectedFilterChip, isActionPending && styles.disabledChip]}
              >
                <SelectionCheckmark size="sm" visible={thermalTone === tone} style={styles.filterCheckmark} />
                <Text style={styles.filterLabel}>{t(`finalize.tones.${tone}`)}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.optionGroup}>
          <Text style={styles.optionLabel}>{t('finalize.tuningLabel')}</Text>
          <View style={styles.filterRow}>
            {THERMAL_TUNING_OPTIONS.map((filterPreset) => (
              <Pressable
                key={filterPreset}
                onPress={() => selectThermalTune(filterPreset)}
                testID={`thermal-tune-${filterPreset}`}
                disabled={isActionPending}
                style={[styles.filterChip, activeFilter === filterPreset && styles.selectedFilterChip, isActionPending && styles.disabledChip]}
              >
                <SelectionCheckmark size="sm" visible={activeFilter === filterPreset} style={styles.filterCheckmark} />
                <Text style={styles.filterLabel}>{t(getThermalTuneLabelKey(filterPreset))}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.optionGroup}>
          <Text style={styles.optionLabel}>{t('finalize.styleLabel')}</Text>
          <View style={styles.filterRow}>
            {STRIP_STYLE_OPTIONS.map((option) => (
              <Pressable
                key={option.framePreset}
                onPress={() => selectStripStyle(option.framePreset)}
                testID={`thermal-style-${option.framePreset}`}
                disabled={isActionPending}
                style={[styles.filterChip, activeFrame === option.framePreset && styles.selectedFilterChip, isActionPending && styles.disabledChip]}
              >
                <SelectionCheckmark size="sm" visible={activeFrame === option.framePreset} style={styles.filterCheckmark} />
                <Text style={styles.filterLabel}>{t(option.labelKey)}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.readinessCard} testID="filter-printer-readiness-card">
          <Text style={styles.readinessTitle}>{t('review.printerStatus', { status: printerReadiness.statusLabel })}</Text>
          <Text style={styles.readinessReason}>{printerReadiness.reason}</Text>
          {!printerReadiness.ready ? (
            <GhostButton
              label={t('review.configurePrinter')}
              loading={pendingAction === 'printerSetup'}
              loadingLabel={t('review.openingPrinterSetup')}
              onPress={openPrinterSetup}
              testID="filter-configure-printer-button"
            />
          ) : null}
        </View>
      </ScrollView>

      <View style={styles.actions}>
        <GhostButton
          label={t('common.back')}
          onPress={() => navigation.goBack()}
          disabled={isActionPending}
          testID="filter-back-button"
        />
        <PrimaryButton
          label={printerReadiness.ready ? t('review.printNow') : t('review.fixPrinter')}
          loading={isActionPending}
          loadingLabel={pendingAction === 'printerSetup' ? t('review.openingPrinterSetup') : t('review.preparingPrint')}
          onPress={proceed}
          testID="filter-next-button"
        />
        {actionStatusMessage ? <Text style={styles.actionStatus}>{actionStatusMessage}</Text> : null}
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  contentScroll: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  previewCard: {
    alignItems: 'center',
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  previewHero: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    width: '100%',
  },
  previewStage: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  previewPlaceholderWrap: {
    opacity: 0.78,
  },
  previewPlacementWrap: {
    opacity: 0.92,
  },
  previewOverlay: {
    alignItems: 'center',
    backgroundColor: 'rgba(248,250,252,0.92)',
    borderColor: colors.borderSubtle,
    borderRadius: 999,
    borderWidth: 1,
    bottom: spacing.xs,
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    position: 'absolute',
  },
  previewOverlayText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  previewHeroImage: {
    maxHeight: '100%',
    maxWidth: '100%',
  },
  previewLabel: {
    color: colors.textMuted,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  previewMeta: {
    color: colors.textMuted,
    fontSize: 14,
    textAlign: 'center',
  },
  previewMetaSecondary: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  optionGroup: {
    gap: spacing.sm,
  },
  optionLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  filterChip: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingRight: spacing.xl,
  },
  disabledChip: {
    opacity: 0.45,
  },
  selectedFilterChip: {
    borderColor: colors.accentGlow,
    borderWidth: 1.5,
  },
  filterLabel: {
    color: colors.textPrimary,
    fontSize: 13,
  },
  filterCheckmark: {
    right: 10,
    top: 12,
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
  actions: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  actionStatus: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
});

