export type PaymentMethod = 'cash' | 'gcash' | 'maya' | 'appleGooglePay';

export type PaymentState =
  | 'IDLE'
  | 'METHOD_SELECTED'
  | 'WAITING'
  | 'CONFIRMED'
  | 'TIMED_OUT'
  | 'CANCEL_CONFIRMATION';
