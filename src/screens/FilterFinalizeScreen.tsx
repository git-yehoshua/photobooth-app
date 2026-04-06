import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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
import { getPrinterReadiness } from '../modules/print/printerReadiness';
import { useSessionStore } from '../modules/session/sessionStore';
import { settingsStore } from '../modules/settings/SettingsStore';
import type { ThermalPreviewTone } from '../modules/print/thermal/preview';

type Props = NativeStackScreenProps<GuestStackParamList, 'FilterFinalize'>;

const THERMAL_TONES: ThermalPreviewTone[] = ['grayscale', 'bw'];

export function FilterFinalizeScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const activeFilter = useSessionStore((state) => state.activeFilter);
  const paperWidthMM = settingsStore.getSettings().printerConfig.paperWidthMM;
  const printerReadiness = getPrinterReadiness(settingsStore.getSettings().printerConfig);
  const selectedLayout = useSessionStore((state) => state.selectedLayout);
  const capturedPhotos = useSessionStore((state) => state.capturedPhotos);
  const selectedPhotoIndices = useSessionStore((state) => state.selectedPhotoIndices);
  const selectedCount = useSessionStore((state) => state.selectedPhotoIndices.length);
  const actions = useSessionStore((state) => state.actions);
  const [previewTone, setPreviewTone] = useState<ThermalPreviewTone>(activeFilter === 'bw' ? 'bw' : 'grayscale');
  const [renderedPreviewUri, setRenderedPreviewUri] = useState<string | null>(null);
  const [isRenderingPreview, setIsRenderingPreview] = useState(false);
  const heroHeight = Math.max(260, Math.min(380, Math.floor(height * 0.44)));
  const selectedUris = useMemo(
    () =>
      selectedPhotoIndices
        .map((index) => capturedPhotos[index])
        .filter((value): value is string => Boolean(value)),
    [capturedPhotos, selectedPhotoIndices]
  );

  useEffect(() => {
    actions.transitionTo('FILTER_FINALIZE');
  }, [actions]);

  useEffect(() => {
    actions.setFilter(previewTone === 'bw' ? 'bw' : 'original');
  }, [actions, previewTone]);

  useEffect(() => {
    let cancelled = false;

    const renderThermalPreview = async () => {
      if (selectedUris.length === 0) {
        setRenderedPreviewUri(null);
        return;
      }

      setIsRenderingPreview(true);
      try {
        const { buildThermalPreviewDataUri } = await import('../modules/print/thermal/preview');
        const previewUri = await buildThermalPreviewDataUri({
          layout: selectedLayout ?? 'classic',
          paperWidthMM,
          photoUris: selectedUris,
          tone: previewTone,
        });

        if (!cancelled) {
          setRenderedPreviewUri(previewUri);
        }
      } catch {
        if (!cancelled) {
          setRenderedPreviewUri(null);
        }
      } finally {
        if (!cancelled) {
          setIsRenderingPreview(false);
        }
      }
    };

    void renderThermalPreview();

    return () => {
      cancelled = true;
    };
  }, [paperWidthMM, previewTone, selectedLayout, selectedUris]);

  const selectTone = (tone: ThermalPreviewTone) => {
    setPreviewTone(tone);
    actions.setFilter(tone === 'bw' ? 'bw' : 'original');
  };

  const openPrinterSetup = () => {
    const parent = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
    parent?.navigate('AdminAccess', { redirectTo: 'PrinterSetup' });
  };

  const proceed = () => {
    actions.setFilter(previewTone === 'bw' ? 'bw' : 'original');

    if (!printerReadiness.ready) {
      openPrinterSetup();
      return;
    }

    actions.transitionTo('PRINTING');
    navigation.navigate('Printing');
  };

  return (
    <ScreenFrame subtitle={t('finalize.subtitle', { mode: t(`finalize.tones.${previewTone}`) })} title={t('finalize.title')}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.contentScroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.previewCard}>
          <Text style={styles.previewLabel}>{t('finalize.previewLabel')}</Text>

          <View style={[styles.previewHero, { minHeight: heroHeight }]}>
            {renderedPreviewUri ? (
              <Image
                resizeMode="contain"
                source={{ uri: renderedPreviewUri }}
                style={[styles.previewHeroImage, { height: heroHeight }]}
              />
            ) : (
              <StripLayoutPreview layout={selectedLayout ?? 'classic'} photoUris={selectedUris} size="xl" />
            )}
          </View>

          <Text style={styles.previewMeta}>{t('finalize.selectedCount', { count: selectedCount })}</Text>
          {isRenderingPreview ? <Text style={styles.renderingMeta}>{t('finalize.rendering')}</Text> : null}
        </View>

        <View style={styles.filterRow}>
          {THERMAL_TONES.map((tone) => (
            <Pressable
              key={tone}
              onPress={() => selectTone(tone)}
              testID={`thermal-tone-${tone}`}
              style={[styles.filterChip, previewTone === tone && styles.selectedFilterChip]}
            >
              <SelectionCheckmark size="sm" visible={previewTone === tone} style={styles.filterCheckmark} />
              <Text style={styles.filterLabel}>{t(`finalize.tones.${tone}`)}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.readinessCard} testID="filter-printer-readiness-card">
          <Text style={styles.readinessTitle}>{t('review.printerStatus', { status: printerReadiness.statusLabel })}</Text>
          <Text style={styles.readinessReason}>{printerReadiness.reason}</Text>
          {!printerReadiness.ready ? (
            <GhostButton
              label={t('review.configurePrinter')}
              onPress={openPrinterSetup}
              testID="filter-configure-printer-button"
            />
          ) : null}
        </View>
      </ScrollView>

      <View style={styles.actions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.goBack()} testID="filter-back-button" />
        <PrimaryButton
          label={printerReadiness.ready ? t('review.printNow') : t('review.fixPrinter')}
          onPress={proceed}
          testID="filter-next-button"
        />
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
  previewHeroImage: {
    maxWidth: '100%',
    width: '100%',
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
  renderingMeta: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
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
  selectedFilterChip: {
    borderColor: colors.accentGlow,
    borderWidth: 1.5,
  },
  filterLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    textTransform: 'capitalize',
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
});
