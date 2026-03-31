import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { PlaceholderCard } from '../components/PlaceholderCard';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'Printing'>;

export function PrintingScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const quantity = useSessionStore((state) => state.quantity);
  const actions = useSessionStore((state) => state.actions);

  const finishMockPrint = () => {
    actions.transitionTo('SHARING');
    navigation.replace('Share');
  };

  return (
    <ScreenFrame subtitle={`Queued copies: ${quantity}`} title={t('printing.title')}>
      <PlaceholderCard body="Printer transport orchestration, progress animation, and ESC/POS job submission will be connected in the print subsystem phase." />
      <View style={styles.actions}>
        <PrimaryButton label="Simulate print success" onPress={finishMockPrint} />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  actions: {
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
