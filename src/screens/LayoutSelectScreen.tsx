import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { LAYOUT_CONFIGS } from '../constants/layouts';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';
import type { LayoutType } from '../types';

type Props = NativeStackScreenProps<GuestStackParamList, 'LayoutSelect'>;

export function LayoutSelectScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const selectedLayout = useSessionStore((state) => state.selectedLayout);
  const actions = useSessionStore((state) => state.actions);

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
    <ScreenFrame setupStep={1} title={t('layout.title')}>
      <View style={styles.grid}>
        {(Object.keys(LAYOUT_CONFIGS) as LayoutType[]).map((layoutType) => {
          const isSelected = selectedLayout === layoutType;
          return (
            <Pressable
              key={layoutType}
              onPress={() => selectLayout(layoutType)}
              testID={`layout-option-${layoutType}`}
              style={[styles.card, isSelected && styles.selectedCard]}
            >
              <Text style={styles.cardLabel}>{LAYOUT_CONFIGS[layoutType].label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.footerActions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.navigate('Welcome')} testID="layout-back-button" />
        <PrimaryButton disabled={!selectedLayout} label={t('common.next')} onPress={proceed} testID="layout-next-button" />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  card: {
    alignItems: 'center',
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(200,214,245,0.18)',
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 120,
    minWidth: 140,
    paddingHorizontal: spacing.md,
    width: '46%',
  },
  selectedCard: {
    borderColor: colors.accentGlow,
    borderWidth: 1.5,
    transform: [{ scale: 1.02 }],
  },
  cardLabel: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  footerActions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
