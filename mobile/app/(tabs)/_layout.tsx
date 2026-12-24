import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../components/ui';

export default function TabsLayout() {
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.purple, tabBarInactiveTintColor: colors.muted, tabBarLabelStyle: { fontSize: 11, marginTop: 2 }, tabBarStyle: { height: 76, paddingTop: 9, paddingBottom: 14, maxWidth: 412, width: '100%', alignSelf: 'center', borderTopColor: colors.border } }}>
    <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={String(color)} /> }} />
    <Tabs.Screen name="exchange" options={{ title: 'Exchange', tabBarIcon: ({ color, size }) => <Ionicons name="swap-horizontal-outline" size={size} color={String(color)} /> }} />
    <Tabs.Screen name="activity" options={{ title: 'Activity', tabBarIcon: ({ color, size }) => <Ionicons name="list-outline" size={size} color={String(color)} /> }} />
    <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={String(color)} /> }} />
  </Tabs>;
}
