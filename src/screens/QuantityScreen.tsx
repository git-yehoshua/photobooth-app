import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';
import { settingsStore } from '../modules/settings/SettingsStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'Quantity'>;

export function QuantityScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const quantity = useSessionStore((state) => state.quantity);
  const actions = useSessionStore((state) => state.actions);
  const perCopy = settingsStore.getSettings().pricePerCopy / 100;
  const total = perCopy * quantity;

  useEffect(() => {
    actions.transitionTo('QUANTITY_SELECT');
  }, [actions]);

  const proceed = () => {
    navigation.navigate('Payment');
  };

  return (
    <ScreenFrame setupStep={2} title={t('quantity.title')}>
      <View style={styles.quantityRow}>
        {[1, 2, 3, 4].map((option) => {
          const selected = quantity === option;
          return (
            <Pressable
              key={option}
              onPress={() => actions.setQuantity(option)}
              testID={`quantity-option-${option}`}
              style={[styles.quantityChip, selected && styles.selectedChip]}
            >
              <Text style={[styles.quantityLabel, selected && styles.selectedLabel]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.priceCard}>
        <Text style={styles.priceText}>{t('quantity.price', { price: perCopy.toFixed(2) })}</Text>
        <Text style={styles.totalText}>{t('quantity.total', { total: total.toFixed(2) })}</Text>
      </View>

      <View style={styles.footerActions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.goBack()} testID="quantity-back-button" />
        <PrimaryButton label={t('common.next')} onPress={proceed} testID="quantity-next-button" />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  quantityRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  quantityChip: {
    alignItems: 'center',
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(200,214,245,0.2)',
    borderRadius: 999,
    borderWidth: 1,
    flex: 1,
    minHeight: 56,
    justifyContent: 'center',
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
    color: colors.bgPrimary,
  },
  priceCard: {
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(200,214,245,0.14)',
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
  footerActions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
