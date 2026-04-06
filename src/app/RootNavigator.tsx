/* eslint-disable @typescript-eslint/no-require-imports */
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import type { RootStackParamList } from './navigationTypes';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <Stack.Navigator initialRouteName="GuestFlow" screenOptions={{ headerShown: false }}>
      <Stack.Screen getComponent={() => require('./GuestStack').GuestStack} name="GuestFlow" />
      <Stack.Screen getComponent={() => require('../screens/AdminAccessScreen').AdminAccessScreen} name="AdminAccess" />
      <Stack.Screen getComponent={() => require('./AdminStack').AdminStack} name="AdminFlow" />
    </Stack.Navigator>
  );
}
