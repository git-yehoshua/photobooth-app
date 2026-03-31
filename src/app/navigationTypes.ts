import type { NavigatorScreenParams } from '@react-navigation/native';

export type GuestStackParamList = {
  Welcome: undefined;
  LayoutSelect: undefined;
  Quantity: undefined;
  Payment: undefined;
  Camera: undefined;
  PhotoSelect: undefined;
  FilterFinalize: undefined;
  StripReview: undefined;
  Printing: undefined;
  Share: undefined;
};

export type AdminStackParamList = {
  AdminSettings: undefined;
  PrinterSetup: undefined;
  PinSettings: undefined;
};

export type RootStackParamList = {
  GuestFlow: NavigatorScreenParams<GuestStackParamList> | undefined;
  AdminAccess: {
    redirectTo?: keyof AdminStackParamList;
  } | undefined;
  AdminFlow: NavigatorScreenParams<AdminStackParamList> | undefined;
};
