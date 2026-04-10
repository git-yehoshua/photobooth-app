import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { SelectionCheckmark } from '../components/SelectionCheckmark';
import { StripLayoutPreview } from '../components/StripLayoutPreview';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { buildStripBrandingLines } from '../modules/print/stripBranding';
import { useSessionStore } from '../modules/session/sessionStore';
import { settingsStore } from '../modules/settings/SettingsStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'Quantity'>;

export function QuantityScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const quantity = useSessionStore((state) => state.quantity);
  const selectedLayout = useSessionStore((state) => state.selectedLayout);
  const activeFrame = useSessionStore((state) => state.activeFrame);
  const requiredSelections = useSessionStore((state) => state.requiredSelections);
  const actions = useSessionStore((state) => state.actions);
  const settings = settingsStore.getSettings();
  const perCopy = settings.pricePerCopy / 100;
  const total = perCopy * quantity;
  const isCompact = width < 390;
  const isWide = width >= 920;
  const brandingLines = buildStripBrandingLines({
    eventName: settings.eventName,
    showDateOnStrip: settings.showDateOnStrip,
    showEventNameOnStrip: settings.showEventNameOnStrip,
  });

  useEffect(() => {
    actions.transitionTo('QUANTITY_SELECT');
  }, [actions]);

  const proceed = () => {
    navigation.navigate('Payment');
  };

  return (
    <ScreenFrame
      maxWidth={isWide ? 980 : undefined}
      setupStep={2}
      subtitle={t('quantity.subtitle', { count: requiredSelections })}
      title={t('quantity.title')}
    >
      <View style={[styles.contentBody, isWide && styles.contentBodyWide]}>
        <View style={styles.selectionPane}>
          <View style={styles.quantityRow}>
            {[1, 2, 3, 4].map((option) => {
              const selected = quantity === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => actions.setQuantity(option)}
                  style={[
                    styles.quantityChip,
                    isCompact ? styles.quantityChipCompact : null,
                    selected && styles.selectedChip,
                  ]}
                  testID={`quantity-option-${option}`}
                >
                  <SelectionCheckmark visible={selected} />
                  <Text style={[styles.quantityLabel, selected && styles.selectedLabel]}>{option}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.priceCard}>
            <Text style={styles.priceText}>{t('quantity.price', { price: perCopy.toFixed(2) })}</Text>
            <Text style={styles.totalText}>{t('quantity.total', { total: total.toFixed(2) })}</Text>
          </View>
        </View>

        <View style={styles.previewPane}>
          <View style={styles.previewCard}>
            <Text style={styles.previewLabel}>{t('quantity.previewLabel')}</Text>
            <StripLayoutPreview
              brandingLines={brandingLines}
              displayMode="schematic"
              framePreset={activeFrame}
              layout={selectedLayout ?? 'classic'}
              size={isWide ? 'xl' : 'lg'}
            />
          </View>
        </View>
      </View>

      <View style={styles.footerActions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.goBack()} testID="quantity-back-button" />
        <PrimaryButton label={t('common.next')} onPress={proceed} testID="quantity-next-button" />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  contentBody: {
    flex: 1,
    gap: spacing.md,
  },
  contentBodyWide: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  selectionPane: {
    flex: 1,
    gap: spacing.md,
  },
  quantityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  quantityChip: {
    alignItems: 'center',
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 999,
    borderWidth: 1,
    flex: 1,
    minHeight: 56,
    justifyContent: 'center',
    minWidth: 68,
  },
  quantityChipCompact: {
    width: '47%',
    flexGrow: 0,
    flexShrink: 0,
  },
  selectedChip: {
    backgroundColor: colors.accentPink,
    borderColor: colors.accentPink,
  },
  quantityLabel: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  selectedLabel: {
    color: '#F8FAFC',
  },
  priceCard: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.lg,
  },
  priceText: {
    color: colors.accentSilver,
    fontSize: 16,
  },
  totalText: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '700',
  },
  previewPane: {
    justifyContent: 'flex-start',
    minWidth: 260,
  },
  previewCard: {
    alignItems: 'center',
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  previewLabel: {
    color: colors.textMuted,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  footerActions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
