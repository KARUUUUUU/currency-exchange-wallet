import { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Header, WalletScreen, styles as common } from './wallet-ui';
import { colors } from './ui';
import { useWallet } from '../context/WalletContext';
import { currencyName, pairRate } from '../lib/rates';

export function LiveRatesScreen() {
  const { rateFeed, rateError, refreshRates } = useWallet();
  const [base, setBase] = useState('USD');
  const [query, setQuery] = useState('');
  const [choosingBase, setChoosingBase] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  useFocusEffect(useCallback(() => { void refreshRates(); }, [refreshRates]));

  const codes = useMemo(() => Object.keys(rateFeed?.rates ?? {}).sort(), [rateFeed]);
  const results = useMemo(() => codes.filter(code => {
    if (code === base && !choosingBase) return false;
    const term = query.trim().toLowerCase();
    return !term || code.toLowerCase().includes(term) || currencyName(code).toLowerCase().includes(term);
  }), [codes, base, choosingBase, query]);

  async function reload() {
    setRefreshing(true);
    try { await refreshRates(true); } finally { setRefreshing(false); }
  }

  return <WalletScreen>
    <Header title="Worldwide rates" backTo="/(tabs)/exchange" />
    <Text style={[common.subtitle, common.centered, { marginBottom: 23 }]}>Current published rates for supported currencies</Text>

    <View style={s.summary}>
      <Text style={common.eyebrow}>BASE CURRENCY</Text>
      <Pressable accessibilityRole="button" onPress={() => { setChoosingBase(!choosingBase); setQuery(''); }} style={s.baseButton}>
        <View style={{ flex: 1 }}><Text style={s.baseCode}>{base}</Text><Text style={common.muted}>{currencyName(base)}</Text></View>
        <Ionicons name="chevron-down" color={colors.purple} size={19} />
      </Pressable>
      <Text style={common.small}>Each rate shows how much 1 {base} is worth in the listed currency.</Text>
      <View style={common.divider} />
      <Text style={common.small}>Published: {rateFeed ? new Date(rateFeed.updatedAt).toLocaleString() : 'Waiting for connection'}</Text>
      <Text style={common.small}>Next provider update: {rateFeed ? new Date(rateFeed.nextUpdateAt).toLocaleString() : '—'}</Text>
      <Pressable accessibilityRole="button" disabled={refreshing} onPress={() => { void reload(); }} style={s.refresh}>
        <Ionicons name="refresh" color={colors.purple} size={16} /><Text style={common.link}>{refreshing ? 'Checking…' : 'Check for updates'}</Text>
      </Pressable>
    </View>

    {rateError && <Text style={s.error}>{rateError}. Previously loaded rates may still be shown.</Text>}
    <Text style={[common.section, { marginTop: 24, marginBottom: 12 }]}>{choosingBase ? 'Choose base currency' : 'Exchange rates'}</Text>
    <TextInput accessibilityLabel="Search currencies" placeholder="Search code or currency name" value={query} onChangeText={setQuery} autoCapitalize="none" style={s.search} />
    {!rateFeed && !rateError && <Text style={common.muted}>Loading rates…</Text>}
    {rateFeed && results.length === 0 && <Text style={common.muted}>No matching supported currency.</Text>}
    {results.map(code => <Pressable key={code} disabled={!choosingBase} onPress={() => { setBase(code); setChoosingBase(false); setQuery(''); }} style={s.row}>
      <View style={{ flex: 1, minWidth: 0 }}><Text style={s.code}>{code}</Text><Text numberOfLines={1} style={common.small}>{currencyName(code)}</Text></View>
      {choosingBase ? <Ionicons name="chevron-forward" size={17} color={colors.purple} /> : <Text style={s.value}>{pairRate(rateFeed, base, code).toLocaleString('en-US', { maximumSignificantDigits: 8 })}</Text>}
    </Pressable>)}
    <Text style={[common.small, { marginTop: 20 }]}>Published reference rates update about once per day. Your final exchange rate is checked again when you confirm a conversion.</Text>
    <Pressable onPress={() => { void Linking.openURL('https://www.exchangerate-api.com'); }} style={{ alignItems: 'center', padding: 15 }}><Text style={common.link}>Rates By Exchange Rate API</Text></Pressable>
  </WalletScreen>;
}

const s = StyleSheet.create({
  summary: { ...common.card, gap: 10 },
  baseButton: { flexDirection: 'row', alignItems: 'center', paddingVertical: 3 },
  baseCode: { color: colors.ink, fontSize: 25, fontWeight: '800', marginBottom: 3 },
  refresh: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 7 },
  error: { color: '#a12737', backgroundColor: '#fff0f1', padding: 13, borderRadius: 10, marginTop: 14, fontSize: 12 },
  search: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, color: colors.ink, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 13, paddingHorizontal: 15, minHeight: 62 },
  code: { color: colors.ink, fontSize: 14, fontWeight: '800', marginBottom: 2 },
  value: { color: colors.ink, fontSize: 13, fontWeight: '700', textAlign: 'right', maxWidth: '54%' },
});
