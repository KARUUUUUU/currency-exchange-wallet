import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WalletScreen, Header, Primary, ActivityRow, Detail, styles as common } from './wallet-ui';
import { colors } from './ui';
import { formatPhp, formatUsd, groupDate, useWallet } from '../context/WalletContext';
import { formatMoney, pairRate } from '../lib/rates';
import { Linking } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import type { WalletActivity } from '../types/wallet';

export function CurrenciesScreen() {
  const router = useRouter();
  const { state, rateFeed, rateError, refreshRates } = useWallet();
  const balances = Object.entries(state.balances).sort(([a], [b]) => a.localeCompare(b));
  return <WalletScreen>
    <Header title="Your currencies" backTo="/(tabs)" />
    <Text style={[common.subtitle, { marginTop: 24, marginBottom: 25 }]}>Your balances across available wallets.</Text>
    {balances.map(([code, amount]) => <View key={code} style={[common.card, s.currencyCard]}><Text style={s.cardTitle}>{code} wallet</Text><Text style={s.currencyAmount}>{formatMoney(amount, code)}</Text>{code !== 'PHP' && rateFeed && <Text style={common.small}>≈ {formatMoney(amount * pairRate(rateFeed, code, 'PHP'), 'PHP')}</Text>}</View>)}
    {rateError && <Pressable onPress={() => { void refreshRates(true); }}><Text style={common.link}>Live rates unavailable. Tap to retry.</Text></Pressable>}
    <View style={s.tip}><Text style={common.link}>{rateFeed ? Object.keys(rateFeed.rates).length + ' supported currencies' : 'Loading supported currencies…'}</Text><Text style={[common.small, { marginTop: 8 }]}>Rates updated {rateFeed ? new Date(rateFeed.updatedAt).toLocaleString() : 'when online'}</Text><Pressable onPress={() => { void Linking.openURL('https://www.exchangerate-api.com'); }}><Text style={[common.link, { marginTop: 8 }]}>Rates By Exchange Rate API</Text></Pressable></View>
    <View style={{ flex: 1, minHeight: 60 }} /><Primary label="Exchange money" onPress={() => router.replace('/(tabs)/exchange')} />
  </WalletScreen>;
}

export function PersonalDetailsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const name = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Your account';
  const [editedName, setEditedName] = useState(String(name));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  async function saveName() {
    if (!editedName.trim()) { setMessage('Enter your name.'); return; }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ data: { full_name: editedName.trim(), first_name: editedName.trim().split(' ')[0] } });
    setMessage(error ? error.message : 'Your name was saved.');
    setSaving(false);
  }
  return <WalletScreen>
    <Header title="Personal details" backTo="/(tabs)/account" />
    <View style={s.personalAvatar}><Text style={s.personalInitials}>{String(name).slice(0, 2).toUpperCase()}</Text></View>
    <Text style={[common.pageTitle, common.centered, { fontSize: 22 }]}>{name}</Text>
    <Text style={[common.subtitle, common.centered, { marginBottom: 28 }]}>{user?.email_confirmed_at ? 'Email confirmed' : 'Email confirmation pending'}</Text>
    <View style={[common.card, { marginBottom: 15 }]}><Text style={common.eyebrow}>FULL NAME</Text><TextInput accessibilityLabel="Full name" value={editedName} onChangeText={setEditedName} style={s.nameInput} /></View>
    <View style={[common.card, { marginBottom: 15 }]}><Text style={common.eyebrow}>EMAIL ADDRESS</Text><Text style={s.fieldValue}>{user?.email || 'Not available'}</Text></View>
    <View style={[common.card, { marginBottom: 15 }]}><Text style={common.eyebrow}>ACCOUNT TYPE</Text><Text style={s.fieldValue}>Personal wallet</Text></View>
    {!!message && <Text style={[common.muted, { marginTop: 8 }]}>{message}</Text>}
    <View style={{ flex: 1, minHeight: 55 }} /><Primary label={saving ? 'Saving…' : 'Save changes'} disabled={saving} onPress={() => { void saveName(); }} />
    <Pressable onPress={() => router.replace('/(tabs)/account')} style={{ alignItems: 'center', padding: 18 }}><Text style={common.link}>Back to account</Text></Pressable>
  </WalletScreen>;
}

export function NotificationsScreen() {
  const router = useRouter();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const backTo = from === 'home' ? '/(tabs)' : '/(tabs)/account';
  const backLabel = from === 'home' ? 'Back to home' : 'Back to account';
  const { state, markNotificationsRead } = useWallet();
  const unread = state.notifications.some(item => !item.read);
  const [error, setError] = useState('');
  return <WalletScreen>
    <Header title="Notifications" backTo={backTo} />
    {state.notifications.some(item => item.time === 'Today') && <Text style={[common.eyebrow, { marginTop: 35, marginBottom: 15 }]}>TODAY</Text>}
    {state.notifications.length === 0 && <Text style={[common.muted, { marginBottom: 20 }]}>No notifications yet</Text>}
    {state.notifications.filter(item => item.time === 'Today').map(item => <Pressable key={item.id} onPress={() => router.push({ pathname: '/flow/[screen]', params: { screen: 'receipt', notificationId: item.id, from: from === 'home' ? 'notifications-home' : 'notifications-account' } })} style={[common.card, s.notification, !item.read && s.unread]}><View style={s.notificationHead}><View style={s.notificationIcon}><Ionicons name="checkmark" size={16} color={colors.purple} /></View><Text style={s.notificationTitle}>{item.title}</Text>{!item.read && <View style={s.unreadDot} />}</View><Text style={s.notificationBody}>{item.body}</Text><Text style={[common.small, { marginTop: 13 }]}>{item.time}</Text></Pressable>)}
    {state.notifications.some(item => item.time !== 'Today') && <Text style={[common.eyebrow, { marginTop: 21, marginBottom: 15 }]}>EARLIER</Text>}
    {state.notifications.filter(item => item.time !== 'Today').map(item => <Pressable key={item.id} onPress={() => router.push({ pathname: '/flow/[screen]', params: { screen: 'receipt', notificationId: item.id, from: from === 'home' ? 'notifications-home' : 'notifications-account' } })} style={[common.card, s.notification, !item.read && s.unread]}><View style={s.notificationHead}><View style={s.notificationIcon}><Ionicons name="checkmark" size={16} color={colors.purple} /></View><Text style={s.notificationTitle}>{item.title}</Text>{!item.read && <View style={s.unreadDot} />}</View><Text style={s.notificationBody}>{item.body}</Text><Text style={[common.small, { marginTop: 13 }]}>{item.time}</Text></Pressable>)}
    <View style={{ flex: 1, minHeight: 55 }} />
    {!!error && <Text style={s.error}>{error}</Text>}
    <Primary label={unread ? 'Mark all as read' : '✓ All notifications read'} onPress={() => { void markNotificationsRead().catch(problem => setError(problem.message ?? 'Could not update notifications')); }} disabled={!unread} />
    <Text style={[common.small, common.centered, { marginTop: 20 }]}>You’re up to date</Text>
    <Pressable onPress={() => router.replace(backTo)} style={{ padding: 12 }}><Text style={[common.link, common.centered]}>{backLabel}</Text></Pressable>
  </WalletScreen>;
}

export function SecurityScreen() {
  const router = useRouter();
  const { state, toggleAppLock } = useWallet();
  const [error, setError] = useState('');
  return <WalletScreen>
    <Header title="Security" backTo="/(tabs)/account" /><Text style={[common.subtitle, { marginTop: 20, marginBottom: 30 }]}>Your wallet, under your control</Text>
    <View style={[common.card, s.securityCard]}><View style={{ flex: 1 }}><Text style={s.cardTitle}>App lock</Text><Text style={[common.small, { marginTop: 17 }]}>{state.appLock ? 'On · Unlock when opening the app' : 'Off · App opens without an extra lock'}</Text></View><Pressable accessibilityRole="switch" accessibilityState={{ checked: state.appLock }} accessibilityLabel="App lock" onPress={() => { void toggleAppLock().catch(problem => setError(problem.message ?? 'Could not update preference')); }} style={[s.switch, state.appLock && s.switchOn]}><View style={[s.knob, state.appLock && s.knobOn]} /></Pressable></View>
    {!!error && <Text style={s.error}>{error}</Text>}
    <View style={[common.card, s.securityInfo]}><Text style={s.cardTitle}>Password unlock</Text><Text style={[common.small, { marginTop: 16 }]}>When app lock is on, enter your account password after reopening the app.</Text></View>
    <View style={[common.card, s.securityInfo]}><Text style={s.cardTitle}>Your session</Text><Text style={[common.small, { marginTop: 16 }]}>You can sign out from the lock screen or Account page.</Text></View>
    <View style={{ flex: 1, minHeight: 70 }} /><Primary label="Back to account" onPress={() => router.replace('/(tabs)/account')} />
  </WalletScreen>;
}

export function HelpScreen() {
  const router = useRouter();
  const questions = [
    ['How does an exchange work?', 'Choose the currency wallets, review the rate and fee, then confirm. Your balances update after the exchange is complete.'],
    ['Are transfers instant?', 'Transfers between confirmed users of this app update both demo wallets immediately.'],
    ['Am I moving real money?', 'No. Top ups create demo funds, transfers go between confirmed users of this app, and exchange rates are illustrative. No bank or payment service is connected.'],
  ];
  return <WalletScreen>
    <Header title="Help & support" backTo="/(tabs)/account" /><Text style={[common.subtitle, { marginTop: 21, marginBottom: 30 }]}>A little clarity for your next move</Text>
    {questions.map(([question, answer]) => <View key={question} style={[common.card, s.helpCard]}><Text style={s.cardTitle}>{question}</Text><Text style={[common.muted, { marginTop: 15, lineHeight: 21 }]}>{answer}</Text></View>)}
    <View style={{ flex: 1, minHeight: 65 }} /><Primary label="Back to account" onPress={() => router.replace('/(tabs)/account')} />
  </WalletScreen>;
}

export function ActivitySearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<WalletActivity[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  useEffect(() => {
    if (!query.trim()) { setFound([]); setSearchError(''); setSearching(false); return; }
    let active = true;
    setSearching(true);
    const timer = setTimeout(() => {
      void supabase.rpc('search_wallet_activity', { p_query: query.trim() }).then(({ data, error }) => {
        if (!active) return;
        if (error) setSearchError(error.message);
        else {
          setSearchError('');
          setFound((data ?? []).map((item: { id: string; reference: string; kind: WalletActivity['kind']; title: string; detail: string; amount: number | string; currency: WalletActivity['currency']; created_at: string }) => ({
            id: item.id, reference: item.reference, kind: item.kind, title: item.title, detail: item.detail,
            amount: Number(item.amount), currency: item.currency, occurredAt: groupDate(item.created_at), createdAt: item.created_at,
          })));
        }
        setSearching(false);
      });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);
  return <WalletScreen>
    <Header title="Search activity" backTo="/(tabs)/activity" />
    <View style={s.search}><Ionicons name="search-outline" size={18} color={colors.muted} /><TextInput accessibilityLabel="Search activity" value={query} onChangeText={setQuery} placeholder="Search activity" style={s.searchInput} autoCapitalize="none" /></View>
    <Text style={[common.eyebrow, { marginTop: 31, marginBottom: 19 }]}>{searching ? 'SEARCHING…' : query.trim() ? `${found.length} RESULT${found.length === 1 ? '' : 'S'} FOR “${query.toUpperCase()}”` : 'SEARCH YOUR ACTIVITY'}</Text>
    {found.map(item => <ActivityRow key={item.id} item={item} from="search" />)}
    {!!searchError && <Text style={s.error}>{searchError}</Text>}
    {query.trim() && !searching && !searchError && found.length === 0 && <Text style={[common.muted, { marginTop: 15 }]}>No matching activity</Text>}
    <View style={{ marginTop: 35 }}><Primary label="Clear search" disabled={!query} onPress={() => setQuery('')} /></View>
    <View style={{ flex: 1, minHeight: 60 }} /><Primary label="Back to activity" onPress={() => router.replace('/(tabs)/activity')} />
  </WalletScreen>;
}

const s = StyleSheet.create({
  currencyCard: { minHeight: 135, marginBottom: 15 },
  currencyHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  peso: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1eaff' },
  dollar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e7f7ee' },
  pesoText: { color: colors.purple, fontSize: 22, fontWeight: '800' },
  dollarText: { color: colors.green, fontSize: 22, fontWeight: '800' },
  cardTitle: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  currencyAmount: { color: colors.ink, fontSize: 25, fontWeight: '800', marginTop: 18 },
  tip: { borderRadius: 13, backgroundColor: '#f2eaff', padding: 16, marginTop: 10 },
  personalAvatar: { alignSelf: 'center', marginTop: 45, marginBottom: 17, width: 78, height: 78, borderRadius: 39, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1eaff' },
  personalInitials: { color: colors.purple, fontSize: 24, fontWeight: '800' },
  fieldValue: { color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: 11 },
  nameInput: { color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: 7, minHeight: 36 },
  notification: { marginBottom: 16, minHeight: 110 },
  unread: { borderColor: '#e3d5fa' },
  notificationHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  notificationIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1eaff' },
  notificationTitle: { color: colors.ink, fontSize: 14, fontWeight: '800', flex: 1 },
  notificationBody: { color: colors.muted, fontSize: 12, marginTop: 11 },
  unreadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.purple },
  securityCard: { flexDirection: 'row', alignItems: 'center', minHeight: 108, marginBottom: 37 },
  securityInfo: { minHeight: 95, marginBottom: 37 },
  switch: { width: 49, height: 28, borderRadius: 14, backgroundColor: '#d8d3df', padding: 3 },
  switchOn: { backgroundColor: colors.purple },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },
  knobOn: { alignSelf: 'flex-end' },
  helpCard: { minHeight: 126, marginBottom: 20 },
  search: { height: 48, backgroundColor: '#fff', borderColor: colors.border, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 15, marginTop: 35 },
  searchInput: { color: colors.ink, fontSize: 14, flex: 1 },
  error: { color: '#9e2b2b', fontSize: 12, marginBottom: 12 },
});
