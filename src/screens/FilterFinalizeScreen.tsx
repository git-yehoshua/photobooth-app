import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';
import type { FilterPreset } from '../types';

type Props = NativeStackScreenProps<GuestStackParamList, 'FilterFinalize'>;

const FILTERS: FilterPreset[] = ['original', 'bright', 'warm', 'bw', 'cool', 'haze', 'film', 'glow'];

export function FilterFinalizeScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const activeFilter = useSessionStore((state) => state.activeFilter);
  const selectedCount = useSessionStore((state) => state.selectedPhotoIndices.length);
  const actions = useSessionStore((state) => state.actions);

  useEffect(() => {
    actions.transitionTo('FILTER_FINALIZE');
  }, [actions]);

  return (
    <ScreenFrame subtitle={`Active filter: ${activeFilter}`} title={t('finalize.title')}>
      <View style={styles.infoCard}>
        <Text style={styles.infoText}>Selected photos: {selectedCount}</Text>
        <Text style={styles.infoText}>Tap a filter preset to apply before print.</Text>
      </View>
      <View style={styles.filterRow}>
        {FILTERS.map((filter) => (
          <Pressable
            key={filter}
            onPress={() => actions.setFilter(filter)}
            testID={`filter-option-${filter}`}
            style={[styles.filterChip, activeFilter === filter && styles.selectedFilterChip]}
          >
            <Text style={styles.filterLabel}>{filter}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.actions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.goBack()} testID="filter-back-button" />
        <PrimaryButton label={t('common.next')} onPress={() => navigation.navigate('StripReview')} testID="filter-next-button" />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  infoCard: {
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(200,214,245,0.14)',
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
  infoText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  filterChip: {
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(200,214,245,0.2)',
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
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
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
