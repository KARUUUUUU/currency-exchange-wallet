import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WalletScreen, Header, Primary, styles as common } from './wallet-ui';
import { colors } from './ui';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

type Kind = 'bank' | 'ewallet' | 'counter' | 'biller' | 'mobile_load' | 'wallet_user';
type Destination = { id: string; flow: 'cash' | 'transfer'; kind: Kind; provider: string; label: string; account_hint: string | null; recipient_email: string | null; favorite: boolean; last_used_at: string | null };
const cashOptions: { title: string; detail: string; icon: keyof typeof Ionicons.glyphMap; kind: Kind }[] = [
  { title: 'Over the counter', detail: 'Cash deposit locations', icon: 'storefront-outline', kind: 'counter' },
  { title: 'Local banks', detail: 'Philippine bank transfer', icon: 'business-outline', kind: 'bank' },
  { title: 'International banks', detail: 'Cross border bank deposit', icon: 'globe-outline', kind: 'bank' },
  { title: 'Linked banks', detail: 'Your saved bank references', icon: 'link-outline', kind: 'bank' },
  { title: 'Demo deposit', detail: 'Add test funds to this wallet', icon: 'wallet-outline', kind: 'wallet_user' },
];
const transferOptions: { title: string; detail: string; icon: keyof typeof Ionicons.glyphMap; kind: Kind }[] = [
  { title: 'Other bank', detail: 'Bank transfer', icon: 'business-outline', kind: 'bank' },
  { title: 'E-wallets', detail: 'External wallet transfer', icon: 'phone-portrait-outline', kind: 'ewallet' },
  { title: 'Buy load', detail: 'Mobile top up', icon: 'phone-portrait-outline', kind: 'mobile_load' },
  { title: 'Pay bills', detail: 'Biller payment', icon: 'receipt-outline', kind: 'biller' },
  { title: 'Linked accounts', detail: 'Your saved bank references', icon: 'link-outline', kind: 'bank' },
  { title: 'Wallet user', detail: 'Transfer to another user of this app', icon: 'people-outline', kind: 'wallet_user' },
];
const route = (screen: string) => ({ pathname: '/flow/[screen]' as const, params: { screen } });

export function MoneyMethods({ mode }: { mode: 'cash' | 'transfer' }) {
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState<Destination[]>([]);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const options = mode === 'cash' ? cashOptions : transferOptions;
  const visibleItems = items.filter(item => item.flow === mode || item.provider !== 'App method');
  const load = useCallback(async () => {
    if (!user) return;
    const result = await supabase.from('wallet_destinations').select('id,flow,kind,provider,label,account_hint,recipient_email,favorite,last_used_at').eq('user_id', user.id).order('created_at', { ascending: false });
    if (result.error) setError(result.error.message); else { setError(''); setItems((result.data ?? []) as Destination[]); }
  }, [user]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  async function useOption(title: string) {
    setSelected(title);
    if (user) {
      const existing = items.find(item => item.flow === mode && item.label === title && item.provider === 'App method');
      const result = existing
        ? await supabase.from('wallet_destinations').update({ last_used_at: new Date().toISOString() }).eq('id', existing.id).eq('user_id', user.id)
        : await supabase.from('wallet_destinations').insert({ user_id: user.id, flow: mode, kind: options.find(option => option.title === title)?.kind ?? 'bank', provider: 'App method', label: title, last_used_at: new Date().toISOString() });
      if (result.error) setError(result.error.message); else await load();
    }
    if (title === 'Demo deposit') router.push(route('add-money'));
    else if (title === 'Wallet user') router.push(route('send-money'));
  }
  function openSaved(item: Destination) {
    setSelected(item.label);
    void supabase.from('wallet_destinations').update({ last_used_at: new Date().toISOString() }).eq('id', item.id).then(({ error }) => { if (error) setError(error.message); else void load(); });
    if (item.label === 'Demo deposit') router.push(route('add-money'));
    else if (item.label === 'Wallet user') router.push(route('send-money'));
  }
  async function toggleFavorite(item: Destination) {
    const result = await supabase.from('wallet_destinations').update({ favorite: !item.favorite }).eq('id', item.id);
    if (result.error) setError(result.error.message); else await load();
  }
  return <WalletScreen>
    <Header title={mode === 'cash' ? 'Cash in / Deposit' : 'Transfer'} backTo="/(tabs)" />
    <Text style={[common.subtitle, { marginTop: 18, marginBottom: 20 }]}>Choose where your money {mode === 'cash' ? 'comes from' : 'goes'}.</Text>
    {!!error && <Text style={s.error}>{error}</Text>}
    {visibleItems.some(item => item.favorite) && <><Text style={s.section}>Favorites</Text>{visibleItems.filter(item => item.favorite).map(item => <Saved key={item.id} item={item} onFavorite={() => { void toggleFavorite(item); }} onPress={() => openSaved(item)} />)}</>}
    {visibleItems.some(item => item.last_used_at) && <><Text style={s.section}>Recent</Text>{visibleItems.filter(item => item.last_used_at).sort((a,b) => String(b.last_used_at).localeCompare(String(a.last_used_at))).slice(0,3).map(item => <Saved key={item.id} item={item} onFavorite={() => { void toggleFavorite(item); }} onPress={() => { setSelected(item.label); }} />)}</>}
    <Text style={s.section}>All methods</Text>
    {options.map(option => <Pressable key={option.title} onPress={() => { void useOption(option.title); }} style={s.row}><View style={s.icon}><Ionicons name={option.icon} size={21} color={colors.purple} /></View><View style={s.copy}><Text style={s.title}>{option.title}</Text><Text style={common.small}>{option.detail}</Text></View><Ionicons name="chevron-forward" size={17} color={colors.muted} /></Pressable>)}
    <Text style={s.section}>Saved banks</Text>
    {items.filter(item => item.provider !== 'App method').map(item => <Saved key={item.id} item={item} onFavorite={() => { void toggleFavorite(item); }} onPress={() => openSaved(item)} />)}
    {items.every(item => item.provider === 'App method') && <Text style={common.muted}>No bank references saved yet.</Text>}
    <View style={{ marginTop: 16 }}><Primary label="Add bank reference" onPress={() => router.push(route('link-bank'))} /></View>
    {!!selected && !['Demo deposit','Wallet user'].includes(selected) && <View style={s.notice}><Text style={s.title}>{selected}</Text><Text style={[common.muted, { marginTop: 7, lineHeight: 19 }]}>This route is not connected to a bank or payment provider. No real deposit or transfer can be initiated here. You can save a bank reference and mark it as a favorite.</Text></View>}
  </WalletScreen>;
}

function Saved({ item, onFavorite, onPress }: { item: Destination; onFavorite: () => void; onPress: () => void }) {
  return <View style={s.row}><Pressable onPress={onPress} style={s.copy}><Text style={s.title}>{item.label}</Text><Text style={common.small}>{item.provider}{item.account_hint ? ' ·•••• ' + item.account_hint : ''}</Text></Pressable><Pressable onPress={onFavorite} accessibilityRole="button" accessibilityLabel={item.favorite ? 'Remove favorite' : 'Add favorite'} style={s.star}><Ionicons name={item.favorite ? 'star' : 'star-outline'} size={21} color={colors.purple} /></Pressable></View>;
}

export function LinkBankScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [provider, setProvider] = useState('');
  const [label, setLabel] = useState('');
  const [last4, setLast4] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function save() {
    if (!user || provider.trim().length < 2 || label.trim().length < 2 || !/^\d{4}$/.test(last4)) { setError('Enter a bank, nickname, and exactly four account digits.'); return; }
    setSaving(true); setError('');
    const result = await supabase.from('wallet_destinations').insert({ user_id: user.id, flow: 'cash', kind: 'bank', provider: provider.trim(), label: label.trim(), account_hint: last4, favorite: false });
    setSaving(false);
    if (result.error) setError(result.error.message); else router.back();
  }
  return <WalletScreen>
    <Header title="Save a bank" backTo="/flow/saved-banks" />
    <Text style={[common.subtitle, { marginTop: 18, marginBottom: 25, lineHeight: 19 }]}>Save a bank reference for quick access. This does not connect to your bank or authorize payments.</Text>
    <Text style={s.label}>Bank name</Text><TextInput accessibilityLabel="Bank name" value={provider} onChangeText={setProvider} placeholder="Your bank" maxLength={80} style={s.input} />
    <Text style={s.label}>Nickname</Text><TextInput accessibilityLabel="Bank nickname" value={label} onChangeText={setLabel} placeholder="My savings account" maxLength={80} style={s.input} />
    <Text style={s.label}>Last four account digits</Text><TextInput accessibilityLabel="Last four account digits" value={last4} onChangeText={setLast4} keyboardType="number-pad" maxLength={4} placeholder="1234" style={s.input} />
    <Text style={common.small}>Do not enter your full account number, password, or one-time code.</Text>
    {!!error && <Text style={s.error}>{error}</Text>}
    <View style={{ marginTop: 25 }}><Primary label={saving ? 'Saving…' : 'Save bank reference'} disabled={saving} onPress={() => { void save(); }} /></View>
  </WalletScreen>;
}

export function SavedBanksScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState<Destination[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!user) return;
    const result = await supabase.from('wallet_destinations').select('id,flow,kind,provider,label,account_hint,recipient_email,favorite,last_used_at').eq('user_id', user.id).eq('kind', 'bank').neq('provider', 'App method').order('created_at', { ascending: false });
    if (result.error) setError(result.error.message); else { setError(''); setItems((result.data ?? []) as Destination[]); }
  }, [user]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  async function change(item: Destination, remove: boolean) {
    const result = remove ? await supabase.from('wallet_destinations').delete().eq('id', item.id) : await supabase.from('wallet_destinations').update({ favorite: !item.favorite }).eq('id', item.id);
    if (result.error) setError(result.error.message); else await load();
  }
  return <WalletScreen>
    <Header title="Saved banks" backTo="/(tabs)/account" />
    <Text style={[common.subtitle, { marginTop: 18, marginBottom: 24 }]}>Bank references only. No bank connection is active.</Text>
    {!!error && <Text style={s.error}>{error}</Text>}
    {items.length === 0 && <Text style={common.muted}>No bank references saved yet.</Text>}
    {items.map(item => <View key={item.id} style={s.row}><View style={s.copy}><Text style={s.title}>{item.label}</Text><Text style={common.small}>{item.provider} ·•••• {item.account_hint}</Text></View><Pressable accessibilityLabel={item.favorite ? 'Remove favorite' : 'Add favorite'} onPress={() => { void change(item, false); }} style={s.star}><Ionicons name={item.favorite ? 'star' : 'star-outline'} size={20} color={colors.purple} /></Pressable><Pressable accessibilityLabel="Remove bank reference" onPress={() => { void change(item, true); }} style={s.star}><Ionicons name="trash-outline" size={19} color={colors.muted} /></Pressable></View>)}
    <View style={{ marginTop: 20 }}><Primary label="Add bank reference" onPress={() => router.push(route('link-bank'))} /></View>
  </WalletScreen>;
}

const s = StyleSheet.create({
  section: { color: colors.ink, fontSize: 17, fontWeight: '800', marginTop: 28, marginBottom: 12 },
  row: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 14, minHeight: 70, flexDirection: 'row', alignItems: 'center', padding: 13, gap: 12, marginBottom: 9 },
  icon: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#f1eaff', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: 4 },
  title: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  star: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  notice: { backgroundColor: '#f2eaff', borderRadius: 14, padding: 16, marginTop: 18 },
  label: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: 8 },
  input: { width: '100%', minWidth: 0, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', borderRadius: 12, height: 52, paddingHorizontal: 14, marginBottom: 20, color: colors.ink },
  error: { color: '#a22', fontSize: 12, marginVertical: 12 },
});
