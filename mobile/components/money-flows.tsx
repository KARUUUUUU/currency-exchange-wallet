import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WalletScreen, Header, Primary, Secondary, Detail, styles as common } from './wallet-ui';
import { colors } from './ui';
import { formatPhp, formatUsd, useWallet } from '../context/WalletContext';
import { formatMoney, pairRate } from '../lib/rates';

const flow = (screen: string, amount?: string, recipient?: string, currency?: string) => ({ pathname: '/flow/[screen]' as const, params: { screen, ...(amount ? { amount } : {}), ...(recipient ? { recipient } : {}), ...(currency ? { currency } : {}) } });
const numeric = (text: string | string[] | undefined, fallback = 0) => Number(Array.isArray(text) ? text[0] : text) || fallback;

export function ExchangeReview() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { amount, from, to, expectedRate } = useLocalSearchParams<{ amount: string; from: string; to: string; expectedRate: string }>();
  const value = numeric(amount);
  const { state, rateFeed, exchangeGlobal } = useWallet();
  const currentRate = pairRate(rateFeed, from, to);
  const quotedRate = Number(expectedRate);
  const rateChanged = !currentRate || !Number.isFinite(quotedRate) || Math.abs(currentRate / quotedRate - 1) > 0.000001;
  const balance = state.balances[from] ?? 0;
  return <WalletScreen>
    <Header title="Review exchange" backTo="/(tabs)/exchange" /><Text style={[common.subtitle, common.centered, { marginTop: 18 }]}>Check the live rate before you confirm</Text>
    <View style={[common.card, { marginTop: 28, marginBottom: 25, padding: 24 }]}>
      <View style={s.reviewCurrency}><View style={[s.largeCoin, { backgroundColor: '#e7f7ee' }]}><Text style={[s.coinText, { color: colors.green }]}>{from}</Text></View><View><Text style={common.eyebrow}>FROM {from} WALLET</Text><Text style={s.reviewAmount}>{formatMoney(value, from)}</Text></View></View>
      <Ionicons name="arrow-down" size={26} color={colors.purple} style={{ marginLeft: 10, marginVertical: 8 }} />
      <View style={s.reviewCurrency}><View style={[s.largeCoin, { backgroundColor: '#f1eaff' }]}><Text style={[s.coinText, { color: colors.purple }]}>{to}</Text></View><View><Text style={common.eyebrow}>TO {to} WALLET</Text><Text style={s.reviewAmount}>{formatMoney(value * currentRate, to)}</Text></View></View>
    </View>
    <Text style={[common.section, { marginBottom: 12 }]}>Exchange details</Text><Detail label="Rate" value={'1 ' + from + ' = ' + currentRate.toPrecision(7) + ' ' + to} /><Detail label="Exchange amount" value={formatMoney(value, from)} /><Detail label="Exchange fee" value={formatMoney(0, from)} /><View style={common.divider} /><Detail label="Total you pay" value={formatMoney(value, from)} prominent />
    <View style={s.notice}><Ionicons name="wallet-outline" size={18} color={colors.purple} /><View><Text style={common.small}>{from} wallet after exchange</Text><Text style={s.noticeValue}>{formatMoney(balance - value, from)} remaining</Text></View></View>
    {rateChanged && <Text style={s.error}>The rate changed. Return to Exchange to review it again.</Text>}
    {!!error && <Text style={s.error}>{error}</Text>}
    <View style={{ marginTop: 20 }}><Primary label={busy ? 'Exchanging…' : 'Confirm exchange'} disabled={busy || rateChanged || !/^[A-Z]{3}$/.test(from || '') || !/^[A-Z]{3}$/.test(to || '') || from === to || value <= 0 || value > 100000 || value > balance} onPress={() => { setBusy(true); setError(''); void exchangeGlobal(from, to, value, quotedRate).then(receipt => router.replace({ pathname: '/flow/[screen]', params: { screen: 'exchange-complete', amount: String(value), from, to, received: String(receipt.received), reference: receipt.reference, transactionId: receipt.id } })).catch(problem => setError(problem.message ?? 'Exchange failed')).finally(() => setBusy(false)); }} /></View>
    <Text style={[common.small, common.centered, { marginTop: 14 }]}>Demo transaction · No real money is moved</Text>
    <Pressable onPress={() => { void Linking.openURL('https://www.exchangerate-api.com'); }} style={{ alignItems: 'center', marginTop: 8 }}><Text style={common.link}>Rates By Exchange Rate API</Text></Pressable>
  </WalletScreen>;
}

export function MoneyForm({ mode }: { mode: 'add' | 'send' }) {
  const router = useRouter();
  const { state } = useWallet();
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');
  const [currency, setCurrency] = useState<'PHP' | 'USD'>('PHP');
  const value = Number(amount) || 0;
  const adding = mode === 'add';
  const valid = /^\d+(\.\d{1,2})?$/.test(amount) && value > 0 && value <= 100000 && (adding || (value <= state.php && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient.trim())));
  return <WalletScreen>
    <Header title={adding ? 'Demo deposit' : 'Wallet transfer'} backTo={adding ? '/flow/cash-in' : '/flow/transfer'} />
    <Text style={[common.subtitle, common.centered, { marginTop: 18 }]}>{adding ? `Top up your ${currency} wallet` : 'Send from your PHP wallet'}</Text>
    {adding && <View style={s.currencySwitch}>{(['PHP', 'USD'] as const).map(option => <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: currency === option }} onPress={() => setCurrency(option)} style={[s.currencyChoice, currency === option && s.currencySelected]}><Text style={[s.currencyChoiceText, currency === option && s.currencySelectedText]}>{option}</Text></Pressable>)}</View>}
    <View style={[common.card, { marginTop: 18, padding: 20 }]}>
      <Text style={common.muted}>Amount</Text><View style={s.formAmount}><Text style={s.currencyPrefix}>{adding && currency === 'USD' ? '$' : '₱'}</Text><TextInput accessibilityLabel={`${adding ? currency : 'PHP'} amount`} keyboardType="decimal-pad" value={amount} onChangeText={setAmount} style={s.formInput} /></View>
      <Text style={common.small}>Wallet balance: {adding && currency === 'USD' ? formatUsd(state.usd) : formatPhp(state.php)}</Text>
    </View>
    <Text style={[common.section, { fontSize: 17, marginTop: 36, marginBottom: 16 }]}>{adding ? 'From' : 'To'}</Text>
    {adding ? <View style={[common.card, s.method]}><View style={s.methodIcon}><Ionicons name="wallet-outline" size={21} color={colors.purple} /></View><View style={{ flex: 1 }}><Text style={s.methodName}>Demo top up</Text><Text style={[common.small, { marginTop: 5 }]}>Demo funds for this portfolio app</Text></View></View>
      : <View style={[common.card, { marginBottom: 12 }]}><Text style={common.muted}>Recipient’s confirmed email</Text><TextInput accessibilityLabel="Recipient email" autoCapitalize="none" keyboardType="email-address" placeholder="person@example.com" value={recipient} onChangeText={setRecipient} style={s.recipientInput} /></View>}
    {adding && <View style={s.info}><Ionicons name="information-circle-outline" size={16} color={colors.purple} /><Text style={common.small}>Demo funds are added instantly to your selected wallet.</Text></View>}
    <View style={{ flex: 1, minHeight: 70 }} />
    <Primary label={adding ? 'Continue' : 'Review transfer'} disabled={!valid} onPress={() => router.push(flow(adding ? 'review-top-up' : 'review-transfer', amount, recipient, adding ? currency : undefined))} />
  </WalletScreen>;
}

export function MoneyReview({ mode }: { mode: 'add' | 'send' }) {
  const router = useRouter();
  const { amount, recipient, currency } = useLocalSearchParams<{ amount: string; recipient: string; currency: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const value = numeric(amount);
  const { state, addMoney, sendMoney } = useWallet();
  const adding = mode === 'add';
  const selectedCurrency = adding && currency === 'USD' ? 'USD' : 'PHP';
  const displayAmount = selectedCurrency === 'USD' ? formatUsd(value) : formatPhp(value);
  return <WalletScreen>
    <Header title={adding ? 'Review demo deposit' : 'Review transfer'} backTo={adding ? '/flow/add-money' : '/flow/send-money'} />
    <Text style={[common.subtitle, common.centered, { marginTop: 18 }]}>Check the details before you confirm</Text>
    <View style={[common.card, s.summary]}><Text style={common.eyebrow}>{adding ? `ADDING TO YOUR ${selectedCurrency} WALLET` : 'SENDING TO RECIPIENT'}</Text><Text style={s.summaryValue}>{displayAmount}</Text></View>
    <Text style={[common.section, { marginTop: 30, marginBottom: 15 }]}>{adding ? 'Top up details' : 'Transfer details'}</Text>
    <Detail label={adding ? 'From' : 'Recipient'} value={adding ? 'Demo top up' : recipient || 'No recipient'} /><Detail label={adding ? 'To' : 'From'} value={`${selectedCurrency} wallet`} /><Detail label="Amount" value={displayAmount} /><View style={common.divider} /><Detail label="Total" value={displayAmount} prominent />
    {!adding && <View style={s.notice}><Ionicons name="wallet-outline" size={18} color={colors.purple} /><View><Text style={common.small}>PHP wallet after transfer</Text><Text style={s.noticeValue}>{formatPhp(state.php - value)} remaining</Text></View></View>}
    <View style={{ flex: 1, minHeight: 90 }} />
    {!!error && <Text style={s.error}>{error}</Text>}
    <Primary label={busy ? 'Processing…' : adding ? 'Confirm top up' : 'Confirm transfer'} disabled={busy || !Number.isFinite(value) || value <= 0 || value > 100000 || (!adding && (value > state.php || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((recipient || '').trim())))} onPress={() => { setBusy(true); setError(''); const operation = adding ? addMoney(value, selectedCurrency) : sendMoney(value, recipient); void operation.then(receipt => router.replace({ pathname: '/flow/[screen]', params: { screen: adding ? 'top-up-complete' : 'transfer-complete', amount: String(value), recipient, currency: selectedCurrency, reference: receipt.reference, transactionId: receipt.id } })).catch(problem => setError(problem.message ?? 'Transaction failed')).finally(() => setBusy(false)); }} />
    <Text style={[common.small, common.centered, { marginTop: 15 }]}>Demo transaction · No real money is moved</Text>
  </WalletScreen>;
}

export function MoneyComplete({ mode }: { mode: 'exchange' | 'add' | 'send' }) {
  const router = useRouter();
  const { amount, recipient, currency, from, to, received, reference, transactionId } = useLocalSearchParams<{ amount: string; recipient: string; currency: string; from: string; to: string; received: string; reference: string; transactionId: string }>();
  const value = numeric(amount);
  const { state } = useWallet();
  const selectedCurrency = mode === 'add' && currency === 'USD' ? 'USD' : 'PHP';
  const title = mode === 'exchange' ? 'Exchange complete' : mode === 'add' ? 'Demo deposit added' : 'Transfer complete';
  const description = mode === 'exchange' ? 'Your money is right where you need it.' : mode === 'add' ? 'Your wallet is topped up' : 'Your transfer is complete.';
  const headline = mode === 'exchange' ? 'ADDED TO YOUR ' + (to || 'DESTINATION') + ' WALLET' : mode === 'add' ? 'ADDED TO YOUR WALLET' : 'SENT TO RECIPIENT';
  return <WalletScreen>
    <View style={s.successHalo}><View style={s.successCircle}><Ionicons name="checkmark" size={42} color={colors.green} /></View></View>
    <Text style={[common.pageTitle, common.centered, { marginTop: 16 }]}>{title}</Text><Text style={[common.subtitle, common.centered, { marginTop: 11 }]}>{description}</Text>
    <View style={[common.card, s.completeCard]}><Text style={common.eyebrow}>{headline}</Text><Text style={s.completeValue}>{mode === 'exchange' ? formatMoney(numeric(received), to || 'PHP') : selectedCurrency === 'USD' ? formatUsd(value) : formatPhp(value)}</Text><View style={s.completedBadge}><Ionicons name="checkmark-circle" size={14} color={colors.green} /><Text style={s.completedText}>Completed</Text></View></View>
    <Detail label={mode === 'exchange' ? 'From ' + from + ' wallet' : mode === 'add' ? 'From' : 'Recipient'} value={mode === 'exchange' ? formatMoney(value, from || 'USD') : mode === 'add' ? 'Demo top up' : recipient || 'Recipient'} />
    {!!transactionId && <Detail label="Transaction ID" value={transactionId} />}{!!reference && <Detail label="Reference" value={reference} />}<Detail label={(mode === 'exchange' ? to : selectedCurrency) + ' wallet balance'} value={mode === 'exchange' ? formatMoney(state.balances[to] ?? 0, to || 'PHP') : selectedCurrency === 'USD' ? formatUsd(state.usd) : formatPhp(state.php)} />
    <View style={{ flex: 1, minHeight: 46 }} />
    <Primary label="Back to wallet" onPress={() => router.replace('/(tabs)')} />
    <Pressable onPress={() => transactionId ? router.replace({ pathname: '/flow/[screen]', params: { screen: 'receipt', id: transactionId, from: 'activity' } }) : router.replace('/(tabs)/activity')} style={{ alignItems: 'center', padding: 20 }}><Text style={common.link}>View transaction receipt</Text></Pressable>
  </WalletScreen>;
}

const s = StyleSheet.create({
  currencySwitch: { flexDirection: 'row', gap: 10, marginTop: 25 },
  currencyChoice: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  currencySelected: { backgroundColor: colors.purple, borderColor: colors.purple },
  currencyChoiceText: { color: colors.ink, fontWeight: '700' },
  currencySelectedText: { color: '#fff' },
  reviewCurrency: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  largeCoin: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  coinText: { fontSize: 14, fontWeight: '800' },
  reviewAmount: { color: colors.ink, fontSize: 26, fontWeight: '800', marginTop: 5 },
  notice: { flexDirection: 'row', gap: 13, alignItems: 'center', backgroundColor: '#f1eaff', borderRadius: 13, padding: 18, marginTop: 25 },
  noticeValue: { color: colors.ink, fontSize: 15, fontWeight: '800', marginTop: 5 },
  formAmount: { flexDirection: 'row', alignItems: 'center', gap: 3, marginVertical: 9, width: '100%', minWidth: 0 },
  currencyPrefix: { color: colors.ink, fontSize: 32, fontWeight: '800' },
  formInput: { color: colors.ink, fontSize: 32, fontWeight: '800', flex: 1, minWidth: 0, maxWidth: '100%', padding: 0 },
  method: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  methodIcon: { width: 40, height: 40, backgroundColor: '#f1eaff', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  methodName: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  info: { flexDirection: 'row', gap: 9, alignItems: 'center', backgroundColor: '#f3edff', borderRadius: 12, padding: 14, marginTop: 23 },
  summary: { alignItems: 'center', marginTop: 45, paddingVertical: 30 },
  summaryValue: { color: colors.ink, fontSize: 33, fontWeight: '800', marginTop: 12 },
  successHalo: { width: 116, height: 116, borderRadius: 58, backgroundColor: '#e7f7ee', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 75 },
  successCircle: { width: 78, height: 78, borderRadius: 39, backgroundColor: '#d1f0e1', alignItems: 'center', justifyContent: 'center' },
  completeCard: { alignItems: 'center', marginTop: 44, marginBottom: 24, paddingVertical: 27 },
  completeValue: { color: colors.ink, fontSize: 35, fontWeight: '800', marginTop: 12 },
  recipientInput: { color: colors.ink, fontSize: 15, marginTop: 8, minHeight: 44, borderBottomWidth: 1, borderBottomColor: colors.border },
  error: { color: '#9e2b2b', fontSize: 12, marginBottom: 10 },
  completedBadge: { flexDirection: 'row', gap: 5, alignItems: 'center', backgroundColor: '#e7f7ee', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, marginTop: 12 },
  completedText: { color: colors.green, fontSize: 11, fontWeight: '700' },
});
