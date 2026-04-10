import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { SelectionCheckmark } from '../components/SelectionCheckmark';
import { StripLayoutPreview } from '../components/StripLayoutPreview';
import { colors } from '../constants/colors';
import { LAYOUT_CONFIGS } from '../constants/layouts';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';
import type { LayoutType } from '../types';

type Props = NativeStackScreenProps<GuestStackParamList, 'LayoutSelect'>;

interface LayoutOptionCardProps {
  layoutType: LayoutType;
  onPress: (layout: LayoutType) => void;
  selected: boolean;
  shotsLabel: string;
  previewSize?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
}

function LayoutOptionCard({
  layoutType,
  onPress,
  selected,
  shotsLabel,
  previewSize = 'sm',
  style,
}: LayoutOptionCardProps) {
  const layoutMeta = LAYOUT_CONFIGS[layoutType];

  return (
    <Pressable
      onPress={() => onPress(layoutType)}
      style={[styles.card, style, selected && styles.selectedCard]}
      testID={`layout-option-${layoutType}`}
    >
      <SelectionCheckmark visible={selected} />
      <View style={styles.cardPreviewWrap}>
        <StripLayoutPreview displayMode="schematic" layout={layoutType} size={previewSize} />
      </View>
      <Text style={styles.cardLabel}>{layoutMeta.label}</Text>
      <Text style={styles.cardMeta}>{shotsLabel}</Text>
    </Pressable>
  );
}

export function LayoutSelectScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const selectedLayout = useSessionStore((state) => state.selectedLayout);
  const actions = useSessionStore((state) => state.actions);
  const layoutTypes = Object.keys(LAYOUT_CONFIGS) as LayoutType[];

  const isSingleColumn = width < 420;
  const isWide = width >= 920;
  const isCompactMosaic = width < 560;
  const activeLayout = selectedLayout ?? layoutTypes[0];
  const activeLayoutMeta = LAYOUT_CONFIGS[activeLayout];

  const topRowHeight = isCompactMosaic ? 170 : 190;
  const classicHeight = isCompactMosaic ? 294 : 324;
  const stackedHeight = isCompactMosaic ? 138 : 154;

  useEffect(() => {
    actions.transitionTo('LAYOUT_SELECT');
  }, [actions]);

  const selectLayout = (layout: LayoutType) => {
    actions.setLayout(layout);
  };

  const proceed = () => {
    if (!selectedLayout) {
      return;
    }
    actions.transitionTo('QUANTITY_SELECT');
    navigation.navigate('Quantity');
  };

  return (
    <ScreenFrame
      maxWidth={isWide ? 1140 : undefined}
      setupStep={1}
      subtitle={t('layout.subtitle')}
      title={t('layout.title')}
    >
      <View style={[styles.contentBody, isWide && styles.contentBodyWide]}>
        <View style={[styles.selectorPane, isWide && styles.selectorPaneWide]}>
          <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
            {isSingleColumn ? (
              <View style={styles.singleColumnGrid}>
                {layoutTypes.map((layoutType) => (
                  <LayoutOptionCard
                    key={layoutType}
                    layoutType={layoutType}
                    onPress={selectLayout}
                    previewSize="md"
                    selected={selectedLayout === layoutType}
                    shotsLabel={t('layout.shots', { count: LAYOUT_CONFIGS[layoutType].previewFrames })}
                    style={styles.cardSingleColumn}
                  />
                ))}
              </View>
            ) : (
              <View style={styles.mosaicGrid}>
                <View style={styles.mosaicRow}>
                  <LayoutOptionCard
                    layoutType="duo"
                    onPress={selectLayout}
                    selected={selectedLayout === 'duo'}
                    shotsLabel={t('layout.shots', { count: LAYOUT_CONFIGS.duo.previewFrames })}
                    style={[styles.cardFlex, { minHeight: topRowHeight }]}
                  />
                  <LayoutOptionCard
                    layoutType="grid"
                    onPress={selectLayout}
                    selected={selectedLayout === 'grid'}
                    shotsLabel={t('layout.shots', { count: LAYOUT_CONFIGS.grid.previewFrames })}
                    style={[styles.cardFlex, { minHeight: topRowHeight }]}
                  />
                </View>

                <View style={styles.mosaicRow}>
                  <LayoutOptionCard
                    layoutType="classic"
                    onPress={selectLayout}
                    previewSize={isWide ? 'lg' : 'md'}
                    selected={selectedLayout === 'classic'}
                    shotsLabel={t('layout.shots', { count: LAYOUT_CONFIGS.classic.previewFrames })}
                    style={[styles.cardFlex, { minHeight: classicHeight }]}
                  />

                  <View style={styles.stackColumn}>
                    <LayoutOptionCard
                      layoutType="solo"
                      onPress={selectLayout}
                      selected={selectedLayout === 'solo'}
                      shotsLabel={t('layout.shots', { count: LAYOUT_CONFIGS.solo.previewFrames })}
                      style={[styles.cardFill, { minHeight: stackedHeight }]}
                    />
                    <LayoutOptionCard
                      layoutType="wide"
                      onPress={selectLayout}
                      selected={selectedLayout === 'wide'}
                      shotsLabel={t('layout.shots', { count: LAYOUT_CONFIGS.wide.previewFrames })}
                      style={[styles.cardFill, { minHeight: stackedHeight }]}
                    />
                  </View>
                </View>
              </View>
            )}
          </ScrollView>
        </View>

        {isWide ? (
          <View style={styles.previewPane}>
            <View style={styles.previewCard}>
              <Text style={styles.previewLabel}>{t('layout.previewLabel')}</Text>
              <Text style={styles.previewTitle}>{activeLayoutMeta.label}</Text>
              <StripLayoutPreview displayMode="schematic" layout={activeLayout} size="lg" />
              <Text style={styles.previewMeta}>{t('layout.shots', { count: activeLayoutMeta.previewFrames })}</Text>
              <Text style={styles.previewHint}>{t('layout.previewHint')}</Text>
            </View>
          </View>
        ) : null}
      </View>

      <View style={styles.footerActions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.navigate('Welcome')} testID="layout-back-button" />
        <PrimaryButton disabled={!selectedLayout} label={t('common.next')} onPress={proceed} testID="layout-next-button" />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  contentBody: {
    flex: 1,
  },
  contentBodyWide: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  selectorPane: {
    flex: 1,
  },
  selectorPaneWide: {
    flex: 1.45,
  },
  grid: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  singleColumnGrid: {
    gap: spacing.md,
  },
  mosaicGrid: {
    gap: spacing.md,
  },
  mosaicRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  stackColumn: {
    flex: 1,
    gap: spacing.md,
  },
  card: {
    alignItems: 'center',
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
  },
  cardFlex: {
    flex: 1,
  },
  cardFill: {
    flex: 1,
    width: '100%',
  },
  cardSingleColumn: {
    minHeight: 196,
    width: '100%',
  },
  selectedCard: {
    borderColor: colors.accentGlow,
    borderWidth: 1.5,
  },
  cardPreviewWrap: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minHeight: 96,
    width: '100%',
  },
  cardLabel: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  cardMeta: {
    color: colors.textMuted,
    fontSize: 13,
  },
  previewPane: {
    flex: 1,
    minWidth: 300,
  },
  previewCard: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 18,
    borderWidth: 1,
    gap: spacing.sm,
    minHeight: 420,
    padding: spacing.lg,
  },
  previewLabel: {
    color: colors.textMuted,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  previewTitle: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '700',
  },
  previewMeta: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  previewHint: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  footerActions: {
    gap: spacing.md,
    marginTop: spacing.md,
    paddingBottom: spacing.md,
  },
});
