export type ActivityKind = 'exchange' | 'money_in' | 'money_out';

export type WalletActivity = {
  id: string;
  reference: string;
  kind: ActivityKind;
  title: string;
  detail: string;
  amount: number;
  currency: string;
  occurredAt: string;
  createdAt: string;
};

export type WalletNotification = {
  id: string;
  transactionId: string | null;
  title: string;
  body: string;
  time: string;
  read: boolean;
};

export type WalletState = {
  php: number;
  usd: number;
  balances: Record<string, number>;
  activities: WalletActivity[];
  notifications: WalletNotification[];
  appLock: boolean;
};
