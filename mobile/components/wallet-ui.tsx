import { useState, type PropsWithChildren } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ScrollViewProps } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen, colors } from './ui';
import { formatPhp, formatUsd, useWallet } from '../context/WalletContext';
import { formatMoney } from '../lib/rates';
import type { WalletActivity } from '../types/wallet';

export const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 34, flexGrow: 1 },
  pageTitle: { fontSize: 30, lineHeight: 35, fontWeight: '800', color: colors.ink, letterSpacing: -0.7 },
  subtitle: { fontSize: 12, color: colors.muted, lineHeight: 18, marginTop: 7 },
  centered: { textAlign: 'center' },
  section: { fontSize: 19, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  rowHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { fontSize: 12, fontWeight: '700', color: colors.purple },
  card: { backgroundColor: '#fff', borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 18 },
  primary: { minHeight: 54, borderRadius: 12, backgroundColor: colors.purple, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primaryText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  secondary: { minHeight: 50, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  secondaryText: { color: colors.purple, fontSize: 13, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 12 },
  small: { color: colors.muted, fontSize: 11 },
  bold: { color: colors.ink, fontWeight: '700' },
  detail: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, gap: 10 },
  detailLabel: { color: colors.muted, fontSize: 13 },
  detailValue: { color: colors.ink, fontSize: 13, fontWeight: '700', textAlign: 'right' },
  divider: { height: 1, backgroundColor: colors.border },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 17 },
  activityIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#f1eaff', alignItems: 'center', justifyContent: 'center' },
  activityCopy: { flex: 1, minWidth: 0, gap: 5 },
  activityTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  activityAmount: { fontSize: 13, fontWeight: '700', color: colors.ink, textAlign: 'right' },
  activityStatus: { color: colors.green, fontSize: 11, textAlign: 'right', marginTop: 5 },
  eyebrow: { color: colors.muted, fontSize: 10, letterSpacing: 0.7, fontWeight: '700' },
  successTint: { backgroundColor: '#e7f7ee' },
});

export function WalletScreen({ children, contentContainerStyle, ...props }: PropsWithChildren<ScrollViewProps>) {
  const { error, refresh } = useWallet();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = () => { setRefreshing(true); void refresh().finally(() => setRefreshing(false)); };
  return <Screen><ScrollView keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.purple} />} contentContainerStyle={[styles.scroll, contentContainerStyle]} {...props}>
    {error && <Pressable onPress={() => { void refresh(); }} style={{ backgroundColor: '#fff0f0', padding: 13, borderRadius: 12, marginBottom: 16 }}><Text style={{ color: colors.ink, fontSize: 12 }}>Wallet data unavailable: {error}. Tap to retry.</Text></Pressable>}
    {children}
  </ScrollView></Screen>;
}

export function Header({ title, backTo }: { title: string; backTo: string }) {
  const router = useRouter();
  return <View style={{ height: 47, justifyContent: 'center', alignItems: 'center' }}>
    <Pressable onPress={() => router.replace(backTo as never)} accessibilityLabel="Back" style={{ position: 'absolute', left: 0, width: 40, height: 40, backgroundColor: '#fff', borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-back" size={20} color={colors.ink} /></Pressable>
    <Text style={{ color: colors.ink, fontSize: 19, fontWeight: '800' }}>{title}</Text>
  </View>;
}

export function Primary({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={[styles.primary, disabled && { opacity: 0.5 }]}><Text style={styles.primaryText}>{label}</Text></Pressable>;
}

export function Secondary({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.secondary}><Text style={styles.secondaryText}>{label}</Text></Pressable>;
}

export function Detail({ label, value, prominent }: { label: string; value: string; prominent?: boolean }) {
  return <View style={styles.detail}><Text style={[styles.detailLabel, prominent && styles.bold]}>{label}</Text><Text style={[styles.detailValue, prominent && { fontSize: 18 }]}>{value}</Text></View>;
}

export function ActivityRow({ item, from = 'activity' }: { item: WalletActivity; from?: 'home' | 'activity' | 'search' }) {
  const router = useRouter();
  const icon = item.kind === 'exchange' ? 'swap-horizontal' : item.kind === 'money_in' ? 'arrow-down' : 'arrow-up';
  const value = formatMoney(Math.abs(item.amount), item.currency);
  return <Pressable accessibilityRole="button" accessibilityLabel={`View receipt for ${item.title}`} onPress={() => router.push({ pathname: '/flow/[screen]', params: { screen: 'receipt', id: item.id, from } })}><View style={styles.activityRow}>
    <View style={[styles.activityIcon, item.kind === 'money_in' && styles.successTint]}><Ionicons name={icon} size={20} color={item.kind === 'money_in' ? colors.green : colors.purple} /></View>
    <View style={styles.activityCopy}><Text numberOfLines={1} style={styles.activityTitle}>{item.title}</Text><Text numberOfLines={1} style={styles.small}>{item.detail}</Text></View>
    <View><Text style={styles.activityAmount}>{item.amount >= 0 ? '+ ' : '− '}{value}</Text><Text style={styles.activityStatus}>Completed</Text></View>
  </View><View style={styles.divider} /></Pressable>;
}

export function MenuRow({ icon, title, subtitle, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; subtitle?: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 12, paddingVertical: 17 }]}>
    <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#f1eaff', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={19} color={colors.purple} /></View>
    <View style={{ flex: 1 }}><Text style={{ color: colors.ink, fontSize: 13, fontWeight: '700' }}>{title}</Text>{subtitle && <Text style={[styles.small, { marginTop: 4 }]}>{subtitle}</Text>}</View>
    <Ionicons name="chevron-forward" size={16} color={colors.muted} />
  </Pressable>;
}
