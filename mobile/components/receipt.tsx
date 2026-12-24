import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Detail, Header, WalletScreen, styles as common } from './wallet-ui';
import { colors } from './ui';
import { formatMoney } from '../lib/rates';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

type Receipt = {
  id: string; kind: 'exchange' | 'money_in' | 'money_out'; title: string; detail: string;
  amount: number | string; currency: string; source_amount: number | string | null;
  fee: number | string | null; reference: string; created_at: string;
};
type Notice = { title: string; body: string; created_at: string; transaction_id: string | null };

export function ReceiptScreen() {
  const { id, notificationId, from } = useLocalSearchParams<{ id?: string; notificationId?: string; from?: string }>();
  const { user } = useAuth();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const backTo = from === 'home' ? '/(tabs)' : from === 'search' ? '/flow/activity-search' : from === 'notifications-home' ? '/flow/notifications?from=home' : from === 'notifications-account' ? '/flow/notifications?from=account' : '/(tabs)/activity';

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user || (!id && !notificationId)) { setError('Receipt not found.'); setLoading(false); return; }
      setLoading(true); setError('');
      try {
        let transactionId = id;
        if (notificationId) {
          const result = await supabase.from('wallet_notifications').select('title,body,created_at,transaction_id').eq('id', notificationId).eq('user_id', user.id).single();
          if (result.error) throw result.error;
          if (active) setNotice(result.data as Notice);
          transactionId = result.data.transaction_id ?? undefined;
          if (!transactionId) {
            const kind = result.data.title === 'Exchange complete' ? 'exchange' : result.data.title === 'Money sent' ? 'money_out' : ['Money added', 'Money received'].includes(result.data.title) ? 'money_in' : null;
            if (kind) {
              const occurred = new Date(result.data.created_at).getTime();
              const matches = await supabase.from('wallet_transactions').select('id').eq('user_id', user.id).eq('kind', kind)
                .gte('created_at', new Date(occurred - 5000).toISOString()).lte('created_at', new Date(occurred + 5000).toISOString()).limit(2);
              if (!matches.error && matches.data?.length === 1) transactionId = matches.data[0].id;
            }
          }
        }
        if (transactionId) {
          const result = await supabase.from('wallet_transactions').select('id,kind,title,detail,amount,currency,source_amount,fee,reference,created_at').eq('id', transactionId).eq('user_id', user.id).single();
          if (result.error) throw result.error;
          if (active) setReceipt(result.data as Receipt);
        }
      } catch (problem) {
        if (active) setError(problem instanceof Error ? problem.message : 'Could not load receipt.');
      } finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [id, notificationId, user]);

  const source = receipt?.kind === 'exchange' ? (receipt.detail.match(/^Exchange from ([A-Z]{3})$/)?.[1] ?? receipt.title.match(/^([A-Z]{3}) → [A-Z]{3}$/)?.[1] ?? '') : '';
  return <WalletScreen>
    <Header title={receipt ? 'Transaction receipt' : 'Notification'} backTo={backTo} />
    {loading && <ActivityIndicator color={colors.purple} style={{ marginTop: 70 }} />}
    {!!error && <Text style={s.error}>{error}</Text>}
    {!loading && receipt && <>
      <View style={s.icon}><Ionicons name="checkmark" color={colors.green} size={33} /></View>
      <Text style={[common.pageTitle, common.centered, { fontSize: 24 }]}>{receipt.title}</Text>
      <Text style={[common.subtitle, common.centered, { marginBottom: 25 }]}>Completed · {new Date(receipt.created_at).toLocaleString()}</Text>
      <View style={[common.card, { alignItems: 'center', marginBottom: 20 }]}><Text style={common.eyebrow}>{receipt.kind === 'money_out' ? 'SENT' : receipt.kind === 'exchange' ? 'RECEIVED' : 'ADDED'}</Text><Text style={s.amount}>{formatMoney(Math.abs(Number(receipt.amount)), receipt.currency)}</Text></View>
      <View style={common.card}>
        <Detail label="Transaction ID" value={receipt.id} />
        <View style={common.divider} /><Detail label="Reference" value={receipt.reference} />
        <View style={common.divider} /><Detail label="Type" value={receipt.kind === 'exchange' ? 'Currency exchange' : receipt.kind === 'money_in' ? 'Money in' : 'Money out'} />
        <View style={common.divider} /><Detail label="Details" value={receipt.detail} />
        {receipt.kind === 'exchange' && source && receipt.source_amount && <><View style={common.divider} /><Detail label="You exchanged" value={formatMoney(Number(receipt.source_amount), source)} /><View style={common.divider} /><Detail label="Exchange rate" value={'1 ' + source + ' = ' + (Number(receipt.amount) / Number(receipt.source_amount)).toLocaleString('en-US', { maximumSignificantDigits: 8 }) + ' ' + receipt.currency} /></>}
        {receipt.fee !== null && <><View style={common.divider} /><Detail label="Fee" value={formatMoney(Number(receipt.fee), source || receipt.currency)} /></>}
      </View>
      <Text style={[common.small, common.centered, { marginTop: 22 }]}>This receipt records a demo wallet transaction. No real money moved.</Text>
    </>}
    {!loading && !receipt && !error && notice && <View style={[common.card, { marginTop: 25 }]}><Text style={common.section}>{notice.title}</Text><Text style={[common.muted, { marginTop: 12 }]}>{notice.body}</Text><Text style={[common.small, { marginTop: 18 }]}>{new Date(notice.created_at).toLocaleString()}</Text><Text style={[common.small, { marginTop: 15 }]}>This notification is not linked to a transaction receipt.</Text></View>}
  </WalletScreen>;
}

const s = StyleSheet.create({
  icon: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#e7f7ee', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 35, marginBottom: 18 },
  amount: { color: colors.ink, fontSize: 29, fontWeight: '800', marginTop: 10 },
  error: { color: '#a12737', backgroundColor: '#fff0f1', padding: 14, borderRadius: 10, marginTop: 25 },
});
