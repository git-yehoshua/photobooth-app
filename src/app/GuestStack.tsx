import { createNativeStackNavigator } from '@react-navigation/native-stack';

import type { GuestStackParamList } from './navigationTypes';
import { CameraScreen } from '../screens/CameraScreen';
import { FilterFinalizeScreen } from '../screens/FilterFinalizeScreen';
import { LayoutSelectScreen } from '../screens/LayoutSelectScreen';
import { PaymentScreen } from '../screens/PaymentScreen';
import { PhotoSelectScreen } from '../screens/PhotoSelectScreen';
import { PrintingScreen } from '../screens/PrintingScreen';
import { QuantityScreen } from '../screens/QuantityScreen';
import { ShareScreen } from '../screens/ShareScreen';
import { StripReviewScreen } from '../screens/StripReviewScreen';
import { WelcomeScreen } from '../screens/WelcomeScreen';

const Stack = createNativeStackNavigator<GuestStackParamList>();

export function GuestStack() {
  return (
    <Stack.Navigator initialRouteName="Welcome" screenOptions={{ headerShown: false }}>
      <Stack.Screen component={WelcomeScreen} name="Welcome" />
      <Stack.Screen component={LayoutSelectScreen} name="LayoutSelect" />
      <Stack.Screen component={QuantityScreen} name="Quantity" />
      <Stack.Screen component={PaymentScreen} name="Payment" />
      <Stack.Screen component={CameraScreen} name="Camera" />
      <Stack.Screen component={PhotoSelectScreen} name="PhotoSelect" />
      <Stack.Screen component={FilterFinalizeScreen} name="FilterFinalize" />
      <Stack.Screen component={StripReviewScreen} name="StripReview" />
      <Stack.Screen component={PrintingScreen} name="Printing" />
      <Stack.Screen component={ShareScreen} name="Share" />
    </Stack.Navigator>
  );
}
