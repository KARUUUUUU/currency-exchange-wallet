import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WalletScreen, ActivityRow, styles as common } from '../../components/wallet-ui';
import { colors } from '../../components/ui';
import { useWallet } from '../../context/WalletContext';
import type { ActivityKind } from '../../types/wallet';

const filters = ['All', 'Exchanges', 'Money in', 'Money out'] as const;
type Filter = typeof filters[number];
const kind: Partial<Record<Filter, ActivityKind>> = { Exchanges: 'exchange', 'Money in': 'money_in', 'Money out': 'money_out' };

export default function ActivityScreen() {
  const router = useRouter();
  const { state, refresh } = useWallet();
  const [filter, setFilter] = useState<Filter>('All');
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  const activities = state.activities.filter(item => filter === 'All' || item.kind === kind[filter]);
  const groups = filter === 'All' ? [...new Set(activities.map(item => item.occurredAt))] : [filter];
  return <WalletScreen>
    <View style={s.heading}><Pressable onPress={() => router.replace('/(tabs)')} accessibilityRole="button" accessibilityLabel="Back to Home" style={s.back}><Ionicons name="chevron-back" size={22} color={colors.ink} /></Pressable><Text style={common.pageTitle}>Activity</Text></View>
    <Text style={common.subtitle}>All your money movements, in one place.</Text>
    <Pressable onPress={() => router.push({ pathname: '/flow/[screen]', params: { screen: 'activity-search' } })} style={s.search}><Ionicons name="search-outline" size={18} color={colors.muted} /><Text style={common.muted}>Search activity</Text></Pressable>
    <View style={s.filters}>{filters.map(option => <Pressable key={option} onPress={() => setFilter(option)} style={[s.filter, filter === option && s.activeFilter]}><Text style={[s.filterText, filter === option && s.activeFilterText]}>{option}</Text></Pressable>)}</View>
    {groups.map(group => <View key={group}><Text style={[common.eyebrow, { marginTop: 22, marginBottom: 8 }]}>{group.toUpperCase()}</Text>{activities.filter(item => filter !== 'All' || item.occurredAt === group).map(item => <ActivityRow key={item.id} item={item} />)}</View>)}
    {activities.length === 0 && <Text style={[common.muted, common.centered, { marginTop: 60 }]}>No activity in this category yet</Text>}
    <Text style={[common.small, common.centered, { marginTop: 42 }]}>You’re all caught up</Text>
  </WalletScreen>;
}

const s = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  search: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 16, marginTop: 22 },
  filters: { flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginTop: 18, marginBottom: 8 },
  filter: { minHeight: 34, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 11 },
  activeFilter: { backgroundColor: colors.purple },
  filterText: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  activeFilterText: { color: '#fff' },
});
