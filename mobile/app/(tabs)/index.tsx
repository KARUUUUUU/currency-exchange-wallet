import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WalletScreen, ActivityRow, styles as common } from '../../components/wallet-ui';
import { colors } from '../../components/ui';
import { formatPhp, useWallet } from '../../context/WalletContext';
import { formatMoney, pairRate } from '../../lib/rates';
import { useAuth } from '../../context/AuthContext';

export default function WalletHome() {
  const router = useRouter();
  const { state, totalPhp, refresh, rateFeed } = useWallet();
  const { user } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning,' : hour < 18 ? 'Good afternoon,' : 'Good evening,';
  const firstName = user?.user_metadata?.first_name || user?.email?.split('@')[0] || 'Your wallet';
  const initials = firstName.slice(0, 2).toUpperCase();
  const unread = state.notifications.some(item => !item.read);
  const topCurrencies = Object.entries(state.balances)
    .map(([code, amount]) => ({ code, amount, valuePhp: rateFeed ? amount * pairRate(rateFeed, code, 'PHP') : (code === 'PHP' ? amount : 0) }))
    .sort((a, b) => b.valuePhp - a.valuePhp || a.code.localeCompare(b.code))
    .slice(0, 2);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  return <WalletScreen>
    <View style={s.greeting}>
      <Pressable accessibilityRole="button" accessibilityLabel="Open your account" onPress={() => router.push('/(tabs)/account')} style={s.profileLink}>
        <View style={s.avatar}><Text style={s.avatarText}>{initials}</Text></View>
        <View style={{ flex: 1 }}><Text style={common.muted}>{greeting}</Text><Text style={s.name}>{firstName}</Text></View>
      </Pressable>
      <Pressable onPress={() => router.push({ pathname: '/flow/[screen]', params: { screen: 'notifications', from: 'home' } })} accessibilityLabel="Notifications" style={s.bell}><Ionicons name="notifications-outline" size={21} color={colors.ink} />{unread && <View style={s.dot} />}</Pressable>
    </View>
    <View style={s.balance}><View style={s.ring} /><Text style={s.balanceLabel}>TOTAL BALANCE</Text><Text style={s.total}>{formatPhp(totalPhp)}</Text><Text style={s.balanceCaption}>{rateFeed ? 'Across your currency wallets' : 'Live rates unavailable; PHP balance shown'}</Text>
      <View style={s.actions}><Pressable onPress={() => router.push({ pathname: '/flow/[screen]', params: { screen: 'cash-in' } })} style={s.addButton}><Text style={s.addText}>+ Cash in / Deposit</Text></Pressable><Pressable onPress={() => router.push({ pathname: '/flow/[screen]', params: { screen: 'transfer' } })} style={s.sendButton}><Text style={s.sendText}>↗ Transfer</Text></Pressable></View>
    </View>
    <Pressable onPress={() => { void Linking.openURL('https://www.exchangerate-api.com'); }} style={{ marginTop: 8 }}><Text style={common.small}>Rates By Exchange Rate API</Text></Pressable>
    <View style={[common.rowHeading, { marginTop: 24, marginBottom: 16 }]}><Text style={common.section}>Your currencies</Text><Pressable onPress={() => router.push({ pathname: '/flow/[screen]', params: { screen: 'currencies' } })}><Text style={common.link}>Manage</Text></Pressable></View>
    <View style={s.currencies}>
      {topCurrencies.map(({ code, amount }) => <View key={code} style={s.currencyCard}><View style={s.currencyName}><View style={s.pesoIcon}><Text style={s.pesoSymbol}>{code.slice(0, 1)}</Text></View><Text style={s.code}>{code}</Text></View><Text style={s.currencyValue}>{formatMoney(amount, code)}</Text></View>)}
      {topCurrencies.length === 0 && <Text style={common.muted}>Your currency wallets will appear here.</Text>}
    </View>
    <Pressable onPress={() => router.push('/(tabs)/exchange')} style={s.promo}><View style={s.promoIcon}><Ionicons name="swap-horizontal" size={20} color={colors.purple} /></View><View style={{ flex: 1 }}><Text style={s.promoTitle}>Move money across currencies</Text><Text style={common.small}>Exchange using live daily rates</Text></View><Ionicons name="chevron-forward" size={17} color={colors.muted} /></Pressable>
    <View style={[common.rowHeading, { marginTop: 32, marginBottom: 12 }]}><Text style={common.section}>Recent activity</Text><Pressable onPress={() => router.push('/(tabs)/activity')}><Text style={common.link}>See all</Text></Pressable></View>
    {state.activities.length === 0 && <Text style={common.muted}>No activity yet. Add demo funds to get started.</Text>}
    {state.activities.slice(0, 2).map(item => <ActivityRow key={item.id} item={item} from="home" />)}
  </WalletScreen>;
}

const s = StyleSheet.create({
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 26 },
  profileLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#f1eaff', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.purple, fontSize: 12, fontWeight: '800' },
  name: { color: colors.ink, fontSize: 18, fontWeight: '800', marginTop: 3 },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', right: 11, top: 8, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.purple },
  balance: { backgroundColor: colors.purple, borderRadius: 23, height: 200, padding: 22, overflow: 'hidden' },
  ring: { position: 'absolute', right: -70, top: -80, width: 190, height: 190, borderRadius: 95, borderWidth: 35, borderColor: '#ffffff12' },
  balanceLabel: { color: '#e3d8fa', fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  total: { color: '#fff', fontSize: 38, fontWeight: '800', letterSpacing: -1.3, marginTop: 9 },
  balanceCaption: { color: '#e3d8fa', fontSize: 12, marginTop: 6 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 18 },
  addButton: { width: 143, height: 40, backgroundColor: '#fff', borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  sendButton: { width: 143, height: 40, backgroundColor: '#ffffff24', borderWidth: 1, borderColor: '#ffffff40', borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  addText: { color: colors.purple, fontSize: 13, fontWeight: '800' },
  sendText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  currencies: { flexDirection: 'row', gap: 12 },
  currencyCard: { flex: 1, minWidth: 0, height: 116, borderRadius: 15, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', padding: 14 },
  currencyName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pesoIcon: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#f1eaff', alignItems: 'center', justifyContent: 'center' },
  dollarIcon: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#e7f7ee', alignItems: 'center', justifyContent: 'center' },
  pesoSymbol: { color: colors.purple, fontSize: 14, fontWeight: '800' },
  dollarSymbol: { color: colors.green, fontSize: 14, fontWeight: '800' },
  code: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  currencyValue: { color: colors.ink, fontSize: 20, fontWeight: '800', marginTop: 10, marginBottom: 5 },
  promo: { flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 78, backgroundColor: '#fff', borderColor: colors.border, borderWidth: 1, borderRadius: 15, padding: 14, marginTop: 19 },
  promoIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#f1eaff', alignItems: 'center', justifyContent: 'center' },
  promoTitle: { color: colors.ink, fontSize: 13, fontWeight: '800', marginBottom: 5 },
});
