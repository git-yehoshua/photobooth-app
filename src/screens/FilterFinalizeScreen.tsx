import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { GhostButton } from '../components/GhostButton';
import { PlaceholderCard } from '../components/PlaceholderCard';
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
  const actions = useSessionStore((state) => state.actions);

  return (
    <ScreenFrame subtitle={`Active filter: ${activeFilter}`} title={t('finalize.title')}>
      <PlaceholderCard body="Strip composition preview, frame picker, and compare-hold behavior are queued after pipeline module setup." />
      <View style={styles.filterRow}>
        {FILTERS.map((filter) => (
          <Pressable
            key={filter}
            onPress={() => actions.setFilter(filter)}
            style={[styles.filterChip, activeFilter === filter && styles.selectedFilterChip]}
          >
            <Text style={styles.filterLabel}>{filter}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.actions}>
        <GhostButton label={t('common.back')} onPress={() => navigation.goBack()} />
        <PrimaryButton label={t('common.next')} onPress={() => navigation.navigate('StripReview')} />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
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
