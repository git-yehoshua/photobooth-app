import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { SelectionCheckmark } from '../components/SelectionCheckmark';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';
import { settingsStore } from '../modules/settings/SettingsStore';
import type { PaymentMethod } from '../types';

type Props = NativeStackScreenProps<GuestStackParamList, 'Payment'>;

export function PaymentScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const paymentMethod = useSessionStore((state) => state.paymentMethod);
  const quantity = useSessionStore((state) => state.quantity);
  const actions = useSessionStore((state) => state.actions);
  const settings = settingsStore.getSettings();

  useEffect(() => {
    actions.transitionTo('PAYMENT_PENDING');
    if (settings.freeMode) {
      actions.confirmPayment();
      navigation.replace('Camera');
    }
  }, [actions, navigation, settings.freeMode]);

  const enabledMethods = (Object.keys(settings.paymentMethods) as PaymentMethod[]).filter(
    (method) => settings.paymentMethods[method]
  );
  const total = (quantity * settings.pricePerCopy) / 100;
  const paymentMethodLabels = useMemo<Record<PaymentMethod, string>>(
    () => ({
      cash: t('payment.methods.cash'),
      gcash: t('payment.methods.gcash'),
      maya: t('payment.methods.maya'),
      appleGooglePay: t('payment.methods.appleGooglePay'),
    }),
    [t]
  );

  const confirmPayment = () => {
    if (!paymentMethod) {
      return;
    }
    actions.confirmPayment();
    navigation.replace('Camera');
  };

  return (
    <ScreenFrame setupStep={3} title={t('payment.title')}>
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>{t('payment.totalLabel')}</Text>
        <Text style={styles.summaryValue}>PHP {total.toFixed(2)}</Text>
      </View>

      <View style={styles.methods}>
        {enabledMethods.map((method) => {
          const selected = paymentMethod === method;
          return (
            <Pressable
              key={method}
              onPress={() => actions.setPaymentMethod(method)}
              testID={`payment-method-${method}`}
              style={[styles.methodRow, selected && styles.selectedMethodRow]}
            >
              <SelectionCheckmark visible={selected} />
              <Text style={styles.methodLabel}>{paymentMethodLabels[method]}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.footerActions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.goBack()} testID="payment-back-button" />
        <PrimaryButton
          disabled={!paymentMethod}
          label={t('payment.confirm')}
          onPress={confirmPayment}
          testID="payment-confirm-button"
        />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 16,
    borderWidth: 1,
    padding: spacing.lg,
  },
  summaryLabel: {
    color: colors.textMuted,
    fontSize: 13,
    textTransform: 'uppercase',
  },
  summaryValue: {
    color: colors.textPrimary,
    fontSize: 32,
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  methods: {
    gap: spacing.sm,
  },
  methodRow: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  selectedMethodRow: {
    borderColor: colors.accentGlow,
    borderWidth: 1.5,
  },
  methodLabel: {
    color: colors.textPrimary,
    fontSize: 16,
  },
  footerActions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
