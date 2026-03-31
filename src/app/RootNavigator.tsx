import { createNativeStackNavigator } from '@react-navigation/native-stack';

import type { RootStackParamList } from './navigationTypes';
import { AdminStack } from './AdminStack';
import { GuestStack } from './GuestStack';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <Stack.Navigator initialRouteName="GuestFlow" screenOptions={{ headerShown: false }}>
      <Stack.Screen component={GuestStack} name="GuestFlow" />
      <Stack.Screen component={AdminStack} name="AdminFlow" />
    </Stack.Navigator>
  );
}
