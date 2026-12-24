import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';
import type { WalletActivity, WalletNotification, WalletState } from '../types/wallet';
import { loadRates, pairRate, type RateFeed } from '../lib/rates';

const emptyState = (): WalletState => ({
  php: 0, usd: 0, balances: {}, activities: [], notifications: [], appLock: false,
});

type WalletContextValue = {
  state: WalletState;
  ready: boolean;
  error: string | null;
  rate: number;
  feeUsd: number;
  totalPhp: number;
  rateFeed: RateFeed | null;
  rateError: string | null;
  refreshRates: (force?: boolean) => Promise<void>;
  exchangeGlobal: (from: string, to: string, amount: number, expectedRate: number) => Promise<{ id: string; reference: string; received: number; from: string; to: string; rate: number }>;
  refresh: () => Promise<void>;
  exchange: (usdAmount: number) => Promise<void>;
  addMoney: (amount: number, currency: 'PHP' | 'USD') => Promise<{ id: string; reference: string }>;
  sendMoney: (phpAmount: number, recipientEmail: string) => Promise<{ id: string; reference: string }>;
  markNotificationsRead: () => Promise<void>;
  toggleAppLock: () => Promise<void>;
};

const WalletContext = createContext<WalletContextValue | null>(null);
type AccountRow = { currency: string; balance: number | string };
type TransactionRow = { id: string; kind: WalletActivity['kind']; title: string; detail: string; amount: number | string; currency: string; reference: string; created_at: string };
type NotificationRow = { id: string; title: string; body: string; created_at: string; is_read: boolean; transaction_id: string | null };

export function groupDate(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return 'Today';
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString('en-PH', { day: 'numeric', month: 'long' });
}

export function WalletProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const [state, setState] = useState<WalletState>(emptyState);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rate, setRate] = useState(0);
  const [feeUsd, setFeeUsd] = useState(0);
  const [rateFeed, setRateFeed] = useState<RateFeed | null>(null);
  const [rateError, setRateError] = useState<string | null>(null);
  const refreshRates = useCallback(async (force = false) => {
    try { setRateError(null); setRateFeed(await loadRates(force)); }
    catch (problem) { setRateError(problem instanceof Error ? problem.message : 'Could not load live rates'); }
  }, []);
  useEffect(() => { if (user) void refreshRates(); else setRateFeed(null); }, [user, refreshRates]);

  const refresh = useCallback(async () => {
    if (!user) return;
    setError(null);
    try {
      const ensured = await supabase.rpc('ensure_wallet');
      if (ensured.error) throw ensured.error;
      const [accounts, transactions, notifications, settings, rates] = await Promise.all([
        supabase.from('wallet_accounts').select('currency,balance').eq('user_id', user.id),
        supabase.from('wallet_transactions').select('id,kind,title,detail,amount,currency,reference,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100),
        supabase.from('wallet_notifications').select('id,title,body,is_read,created_at,transaction_id').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50),
        supabase.from('wallet_settings').select('app_lock').eq('user_id', user.id).single(),
        supabase.from('wallet_exchange_rates').select('rate,fee').eq('from_currency', 'USD').eq('to_currency', 'PHP').single(),
      ]);
      const failure = [accounts, transactions, notifications, settings, rates].find(result => result.error)?.error;
      if (failure) throw failure;
      const balances = (accounts.data ?? []) as AccountRow[];
      const activity = (transactions.data ?? []) as TransactionRow[];
      const alerts = (notifications.data ?? []) as NotificationRow[];
      setRate(Number(rates.data?.rate ?? 0));
      setFeeUsd(Number(rates.data?.fee ?? 0));
      const byCurrency = Object.fromEntries(balances.map(item => [item.currency, Number(item.balance)]));
      setState({
        balances: byCurrency,
        php: Number(balances.find(item => item.currency === 'PHP')?.balance ?? 0),
        usd: Number(balances.find(item => item.currency === 'USD')?.balance ?? 0),
        activities: activity.map(item => ({
          id: item.id, reference: item.reference, kind: item.kind, title: item.title, detail: item.detail,
          amount: Number(item.amount), currency: item.currency, occurredAt: groupDate(item.created_at), createdAt: item.created_at,
        })),
        notifications: alerts.map(item => ({
          id: item.id, transactionId: item.transaction_id, title: item.title, body: item.body, time: groupDate(item.created_at),
          read: item.is_read,
        } as WalletNotification)),
        appLock: Boolean(settings.data?.app_lock),
      });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not load wallet data.');
    } finally {
      setReady(true);
    }
  }, [user]);

  useEffect(() => {
    if (!user) { setState(emptyState()); setReady(false); setError(null); return; }
    setReady(false);
    void refresh();
  }, [user, refresh]);

  const exchangeGlobal = useCallback(async (from: string, to: string, amount: number, expectedRate: number) => {
    const { data, error } = await supabase.functions.invoke('global-exchange', { body: { from, to, amount, expectedRate } });
    if (error) {
      const context = error.context as Response | undefined;
      const payload = context && typeof context.json === 'function' ? await context.json().catch(() => null) : null;
      throw new Error(payload?.error || error.message);
    }
    const receipt = await supabase.from('wallet_transactions').select('id').eq('reference', data.reference).eq('user_id', user!.id).single();
    if (receipt.error) throw receipt.error;
    await refresh();
    return { ...data, id: receipt.data.id } as { id: string; reference: string; received: number; from: string; to: string; rate: number };
  }, [refresh, user]);

  const exchange = useCallback(async (usdAmount: number) => {
    const result = await supabase.rpc('exchange_money', { p_usd_amount: usdAmount, p_expected_rate: rate, p_expected_fee: feeUsd });
    if (result.error) throw result.error;
    await refresh();
  }, [refresh, rate, feeUsd]);

  const addMoney = useCallback(async (amount: number, currency: 'PHP' | 'USD') => {
    const result = await supabase.rpc('demo_top_up_currency', { p_amount: amount, p_currency: currency });
    if (result.error) throw result.error;
    const receipt = await supabase.from('wallet_transactions').select('reference').eq('id', result.data).single();
    if (receipt.error) throw receipt.error;
    await refresh();
    return { id: result.data as string, reference: receipt.data.reference as string };
  }, [refresh]);

  const sendMoney = useCallback(async (phpAmount: number, recipientEmail: string) => {
    const result = await supabase.rpc('send_money', { p_amount: phpAmount, p_recipient_email: recipientEmail.trim() });
    if (result.error) throw result.error;
    const receipt = await supabase.from('wallet_transactions').select('reference').eq('id', result.data).single();
    if (receipt.error) throw receipt.error;
    await refresh();
    return { id: result.data as string, reference: receipt.data.reference as string };
  }, [refresh]);

  const markNotificationsRead = useCallback(async () => {
    if (!user) return;
    const result = await supabase.from('wallet_notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
    if (result.error) throw result.error;
    await refresh();
  }, [user, refresh]);

  const toggleAppLock = useCallback(async () => {
    if (!user) return;
    const result = await supabase.from('wallet_settings').update({ app_lock: !state.appLock }).eq('user_id', user.id);
    if (result.error) throw result.error;
    await refresh();
  }, [user, state.appLock, refresh]);

  const value = useMemo<WalletContextValue>(() => ({
    state, ready, error, rate, feeUsd, rateFeed, rateError, refreshRates, exchangeGlobal, totalPhp: rateFeed ? Math.round(Object.entries(state.balances).reduce((sum, [code, balance]) => sum + balance * pairRate(rateFeed, code, 'PHP'), 0) * 100) / 100 : state.php,
    refresh, exchange, addMoney, sendMoney, markNotificationsRead, toggleAppLock,
  }), [state, ready, error, rate, feeUsd, rateFeed, rateError, refreshRates, exchangeGlobal, refresh, exchange, addMoney, sendMoney, markNotificationsRead, toggleAppLock]);

  if (user && !ready) return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator size="large" color="#7145d6" /></View>;
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const value = useContext(WalletContext);
  if (!value) throw new Error('WalletProvider is missing');
  return value;
}

export const formatPhp = (amount: number) => '₱' + amount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatUsd = (amount: number) => '$' + amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
