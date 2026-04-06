/* eslint-disable @typescript-eslint/no-require-imports */
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import type { GuestStackParamList } from './navigationTypes';

const Stack = createNativeStackNavigator<GuestStackParamList>();

export function GuestStack() {
  return (
    <Stack.Navigator initialRouteName="Welcome" screenOptions={{ headerShown: false }}>
      <Stack.Screen getComponent={() => require('../screens/WelcomeScreen').WelcomeScreen} name="Welcome" />
      <Stack.Screen getComponent={() => require('../screens/LayoutSelectScreen').LayoutSelectScreen} name="LayoutSelect" />
      <Stack.Screen getComponent={() => require('../screens/QuantityScreen').QuantityScreen} name="Quantity" />
      <Stack.Screen getComponent={() => require('../screens/PaymentScreen').PaymentScreen} name="Payment" />
      <Stack.Screen getComponent={() => require('../screens/CameraScreen').CameraScreen} name="Camera" />
      <Stack.Screen getComponent={() => require('../screens/PhotoSelectScreen').PhotoSelectScreen} name="PhotoSelect" />
      <Stack.Screen getComponent={() => require('../screens/FilterFinalizeScreen').FilterFinalizeScreen} name="FilterFinalize" />
      <Stack.Screen getComponent={() => require('../screens/PrintingScreen').PrintingScreen} name="Printing" />
      <Stack.Screen getComponent={() => require('../screens/ShareScreen').ShareScreen} name="Share" />
    </Stack.Navigator>
  );
}
