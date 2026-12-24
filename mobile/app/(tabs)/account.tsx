import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WalletScreen, MenuRow, styles as common } from '../../components/wallet-ui';
import { colors } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';

export default function AccountScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const name = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Your account';
  const open = (screen: string) => router.push({ pathname: '/flow/[screen]', params: { screen } });
  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert('Sign out failed', error.message);
  }
  return <WalletScreen>
    <View style={s.heading}><Pressable onPress={() => router.replace('/(tabs)')} accessibilityRole="button" accessibilityLabel="Back to Home" style={s.back}><Ionicons name="chevron-back" size={22} color={colors.ink} /></Pressable><Text style={common.pageTitle}>Your account</Text></View>
    <View style={s.profile}><View style={s.avatar}><Text style={s.initials}>{String(name).slice(0, 2).toUpperCase()}</Text></View><Text style={s.name}>{name}</Text><Text style={common.muted}>Personal wallet</Text>{user?.email_confirmed_at && <View style={s.verified}><Ionicons name="checkmark-circle" size={15} color={colors.green} /><Text style={s.verifiedText}>Email confirmed</Text></View>}</View>
    <MenuRow icon="person-outline" title="Personal details" subtitle="Your profile and contact information" onPress={() => open('personal-details')} />
    <MenuRow icon="link-outline" title="Saved banks" subtitle="View your bank references" onPress={() => open('saved-banks')} />
    <MenuRow icon="shield-checkmark-outline" title="Security" subtitle="App lock and account protection" onPress={() => open('security')} />
    <MenuRow icon="notifications-outline" title="Notifications" subtitle="Updates about your wallet" onPress={() => open('notifications')} />
    <MenuRow icon="help-circle-outline" title="Help & support" subtitle="Answers to common questions" onPress={() => open('help')} />
    <Pressable onPress={signOut} style={{ alignSelf: 'center', marginTop: 28 }}><Text style={common.link}>Sign out</Text></Pressable>
  </WalletScreen>;
}

const s = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  profile: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 18, alignItems: 'center', padding: 24, marginTop: 26, marginBottom: 26 },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#f1eaff', alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.purple, fontSize: 17, fontWeight: '800' },
  name: { color: colors.ink, fontSize: 17, fontWeight: '800', marginTop: 13, marginBottom: 4 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#e7f7ee', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, marginTop: 15 },
  verifiedText: { color: colors.green, fontSize: 11, fontWeight: '700' },
});
