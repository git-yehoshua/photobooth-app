import { createNativeStackNavigator } from '@react-navigation/native-stack';

import type { AdminStackParamList } from './navigationTypes';
import { AdminSettingsScreen } from '../screens/AdminSettingsScreen';
import { PinSettingsScreen } from '../screens/PinSettingsScreen';
import { PrinterSetupScreen } from '../screens/PrinterSetupScreen';

const Stack = createNativeStackNavigator<AdminStackParamList>();

export function AdminStack() {
  return (
    <Stack.Navigator initialRouteName="AdminSettings" screenOptions={{ headerShown: false }}>
      <Stack.Screen component={AdminSettingsScreen} name="AdminSettings" />
      <Stack.Screen component={PrinterSetupScreen} name="PrinterSetup" />
      <Stack.Screen component={PinSettingsScreen} name="PinSettings" />
    </Stack.Navigator>
  );
}
