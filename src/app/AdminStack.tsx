/* eslint-disable @typescript-eslint/no-require-imports */
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import type { AdminStackParamList } from './navigationTypes';

const Stack = createNativeStackNavigator<AdminStackParamList>();

export function AdminStack() {
  return (
    <Stack.Navigator initialRouteName="AdminSettings" screenOptions={{ headerShown: false }}>
      <Stack.Screen getComponent={() => require('../screens/AdminSettingsScreen').AdminSettingsScreen} name="AdminSettings" />
      <Stack.Screen getComponent={() => require('../screens/PrinterSetupScreen').PrinterSetupScreen} name="PrinterSetup" />
      <Stack.Screen getComponent={() => require('../screens/PinSettingsScreen').PinSettingsScreen} name="PinSettings" />
    </Stack.Navigator>
  );
}
