import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type { GuestStackParamList } from '../app/navigationTypes';
import { PlaceholderCard } from '../components/PlaceholderCard';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenFrame } from '../components/ScreenFrame';
import { colors } from '../constants/colors';
import { spacing } from '../constants/spacing';
import { useSessionStore } from '../modules/session/sessionStore';
import { settingsStore } from '../modules/settings/SettingsStore';

type Props = NativeStackScreenProps<GuestStackParamList, 'Share'>;

export function ShareScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const actions = useSessionStore((state) => state.actions);
  const idleTimeoutSeconds = settingsStore.getSettings().idleTimeoutSeconds;

  useEffect(() => {
    actions.transitionTo('SHARING');
    const timeoutId = setTimeout(() => {
      actions.transitionTo('RESETTING');
      actions.resetSession();
      navigation.popToTop();
    }, idleTimeoutSeconds * 1000);

    return () => clearTimeout(timeoutId);
  }, [actions, idleTimeoutSeconds, navigation]);

  const finish = () => {
    actions.transitionTo('RESETTING');
    actions.resetSession();
    navigation.popToTop();
  };

  return (
    <ScreenFrame title={t('share.title')}>
      <PlaceholderCard body="QR rendering, upload status, and retry queue indicators are staged for share module integration." />
      <Text style={styles.caption}>
        Session will auto-reset in {idleTimeoutSeconds}s, or tap Done now.
      </Text>
      <View style={styles.actions}>
        <PrimaryButton label={t('common.done')} onPress={finish} testID="share-done-button" />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  caption: {
    color: colors.textMuted,
    fontSize: 14,
  },
  actions: {
    marginTop: 'auto',
    paddingBottom: spacing.md,
  },
});
