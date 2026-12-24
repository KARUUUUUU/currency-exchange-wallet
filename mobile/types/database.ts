export type Currency = 'PHP' | 'USD';
export type TransactionKind = 'exchange' | 'money_in' | 'money_out';

export interface WalletAccountRow {
  id: string;
  user_id: string;
  currency: Currency;
  balance: number;
  created_at: string;
}

export interface WalletTransactionRow {
  id: string;
  user_id: string;
  kind: TransactionKind;
  title: string;
  detail: string;
  amount: number;
  currency: Currency;
  source_amount: number | null;
  fee: number | null;
  reference: string;
  created_at: string;
}

export interface WalletNotificationRow {
  id: string;
  user_id: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface WalletSettingsRow {
  id: string;
  user_id: string;
  app_lock: boolean;
  created_at: string;
}

export interface WalletExchangeRateRow {
  id: string;
  from_currency: Currency;
  to_currency: Currency;
  rate: number;
  fee: number;
  created_at: string;
}

// Database functions in wallet_backend.sql own all balance and transaction writes.
// The mobile client only reads these rows and invokes the RPC functions.
