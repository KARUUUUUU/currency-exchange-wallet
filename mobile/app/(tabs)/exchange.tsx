import { useCallback, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WalletScreen, Header, Primary, Detail, styles as common } from '../../components/wallet-ui';
import { colors } from '../../components/ui';
import { useWallet } from '../../context/WalletContext';
import { currencyName, formatMoney, pairRate } from '../../lib/rates';

function CurrencyPicker({ visible, codes, selected, onClose, onSelect }: { visible: boolean; codes: string[]; selected: string; onClose: () => void; onSelect: (code: string) => void }) {
  const [query, setQuery] = useState('');
  const choices = codes.filter(code => code.includes(query.trim().toUpperCase()) || currencyName(code).toLowerCase().includes(query.trim().toLowerCase()));
  if (!visible) return null;
  return <View style={s.pickerBackdrop}><View style={s.pickerShell}><View style={common.rowHeading}><Text style={common.pageTitle}>Choose currency</Text><Pressable onPress={onClose} accessibilityLabel="Close currency picker"><Ionicons name="close" size={25} color={colors.ink} /></Pressable></View><TextInput accessibilityLabel="Search currency code" autoCapitalize="characters" placeholder="Search currency code" value={query} onChangeText={setQuery} style={s.search} /><FlatList data={choices} keyExtractor={item => item} renderItem={({ item }) => <Pressable onPress={() => { onSelect(item); setQuery(''); onClose(); }} style={s.choice}><Text style={[s.choiceCode, item === selected && { color: colors.purple }]}>{item} · {currencyName(item)}</Text>{item === selected && <Ionicons name="checkmark" color={colors.purple} size={18} />}</Pressable>} ListEmptyComponent={<Text style={common.muted}>No matching supported currency</Text>} /></View></View>;
}

export default function ExchangeScreen() {
  const router = useRouter();
  const { state, rateFeed, rateError, refreshRates } = useWallet();
  useFocusEffect(useCallback(() => { void refreshRates(); }, [refreshRates]));
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState('PHP');
  const [amount, setAmount] = useState('');
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const codes = Object.keys(rateFeed?.rates ?? {}).sort();
  const rate = pairRate(rateFeed, from, to);
  const value = Number(amount);
  const balance = state.balances[from] ?? 0;
  const received = value * rate;
  const valid = /^\d+(\.\d{1,4})?$/.test(amount) && value > 0 && value <= 100000 && value <= balance && from !== to && rate > 0 && received >= 0.0001;
  return <View style={s.screenFrame}><WalletScreen>
    <Header title="Exchange money" backTo="/(tabs)" />
    <Text style={[common.subtitle, common.centered, { marginBottom: 25 }]}>Convert between currencies supported by the live rate feed</Text>
    {rateError && <Pressable onPress={() => { void refreshRates(true); }} style={s.rate}><Text style={s.rateText}>{rateError}. Tap to retry.</Text></Pressable>}
    <View style={s.rate}><Ionicons name="information-circle-outline" size={16} color={colors.purple} /><Text style={s.rateText}>{rate > 0 ? '1 ' + from + ' = ' + rate.toPrecision(7) + ' ' + to : 'Loading live rates…'}</Text></View>
    <Pressable onPress={() => router.push('/flow/live-rates')} style={{ alignSelf: 'flex-end', marginTop: -12, marginBottom: 20, padding: 5 }}><Text style={common.link}>View worldwide rates →</Text></Pressable>
    <View style={s.amountCard}><Text style={common.muted}>You exchange</Text><View style={s.amountRow}><TextInput accessibilityLabel="Exchange amount" keyboardType="decimal-pad" placeholder="0.00" value={amount} onChangeText={setAmount} style={s.amountInput} /><Pressable onPress={() => setPicking('from')} style={s.currencyPill}><Text style={s.currencyPillText}>{from} ⌄</Text></Pressable></View><View style={common.rowHeading}><Text style={common.small}>Available: {formatMoney(balance, from)}</Text><Pressable onPress={() => setAmount(Math.max(0, Math.min(100000, balance)).toFixed(4))}><Text style={common.link}>Use max</Text></Pressable></View></View>
    <Pressable accessibilityLabel="Swap currencies" onPress={() => { setFrom(to); setTo(from); setAmount(''); }} style={s.swap}><Ionicons name="swap-vertical" size={21} color="#fff" /></Pressable>
    <View style={[s.amountCard, { height: 132, marginTop: -12 }]}><Text style={common.muted}>You receive</Text><View style={s.amountRow}><Text style={s.receive}>{received > 0 ? received.toLocaleString('en-US', { maximumFractionDigits: 4 }) : '0.00'}</Text><Pressable onPress={() => setPicking('to')} style={s.currencyPill}><Text style={s.currencyPillText}>{to} ⌄</Text></Pressable></View><Text style={common.small}>To your {to} wallet</Text></View>
    <Text style={[common.section, { fontSize: 16, marginTop: 28, marginBottom: 8 }]}>Exchange details</Text>
    <Detail label="Exchange amount" value={formatMoney(value || 0, from)} /><Detail label="Exchange fee" value={formatMoney(0, from)} /><View style={common.divider} /><Detail label="Total from wallet" value={formatMoney(value || 0, from)} prominent />
    <View style={{ marginTop: 26 }}><Primary label="Review exchange" disabled={!valid} onPress={() => router.push({ pathname: '/flow/[screen]', params: { screen: 'exchange-review', amount, from, to, expectedRate: String(rate) } })} /></View>
    <Text style={[common.small, common.centered, { marginTop: 17 }]}>Rates updated {rateFeed ? new Date(rateFeed.updatedAt).toLocaleString() : 'when online'} · Demo balances</Text>
    <Pressable onPress={() => { void Linking.openURL('https://www.exchangerate-api.com'); }} style={{ alignItems: 'center', padding: 12 }}><Text style={common.link}>Rates By Exchange Rate API</Text></Pressable>
  </WalletScreen>
    <CurrencyPicker visible={picking !== null} codes={codes} selected={picking === 'to' ? to : from} onClose={() => setPicking(null)} onSelect={code => { if (picking === 'from') setFrom(code); else setTo(code); }} />
  </View>;
}

const s = StyleSheet.create({
  screenFrame: { flex: 1, width: '100%', maxWidth: 412, alignSelf: 'center' },
  pickerShell: { width: '100%', height: '88%', maxHeight: 760, backgroundColor: '#faf9fd', borderRadius: 24, padding: 20, overflow: 'hidden' },
  pickerBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 20, backgroundColor: '#211b3666', alignItems: 'center', justifyContent: 'center', padding: 16 },
  rate: { minHeight: 48, backgroundColor: '#fff', borderRadius: 13, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 16, marginBottom: 21 },
  rateText: { color: colors.purple, fontWeight: '700', fontSize: 12, flex: 1 },
  amountCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 17, padding: 19, height: 145 },
  amountRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, marginBottom: 16 },
  amountInput: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 32, fontWeight: '800', padding: 0 },
  receive: { flex: 1, color: colors.ink, fontSize: 30, fontWeight: '800' },
  currencyPill: { minWidth: 92, height: 42, borderRadius: 10, backgroundColor: '#f2eaff', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  currencyPillText: { color: colors.purple, fontWeight: '800', fontSize: 12 },
  swap: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.purple, borderWidth: 4, borderColor: colors.background, justifyContent: 'center', alignItems: 'center', alignSelf: 'center', marginTop: -12, zIndex: 2 },
  picker: { flex: 1, backgroundColor: colors.background, padding: 24, paddingTop: 50 },
  search: { backgroundColor: '#fff', borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 14, marginVertical: 20 },
  choice: { backgroundColor: '#fff', padding: 17, borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between' },
  choiceCode: { color: colors.ink, fontWeight: '700', fontSize: 16 },
});
