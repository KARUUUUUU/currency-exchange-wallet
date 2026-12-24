import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, Text, TextInput, View } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { WalletProvider, useWallet } from '../context/WalletContext';
import { supabase } from '../lib/supabase';
import { Screen } from '../components/ui';

function AuthGate() {
  const { user, loading, sessionUnlocked, lockSession } = useAuth();
  const { state } = useWallet();
  const [password, setPassword] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const backgrounded = useRef(false);
  const router = useRouter();
  const segments = useSegments();
  const group = segments[0];

  useEffect(() => {
    if (loading) return;
    if (!user && group !== '(auth)') router.replace('/(auth)/login');
    if (user && group !== '(tabs)' && group !== 'flow') router.replace('/(tabs)');
  }, [user, loading, group, router]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'background') backgrounded.current = true;
      if (next === 'active' && backgrounded.current) {
        backgrounded.current = false;
        if (state.appLock) lockSession();
      }
    });
    return () => subscription.remove();
  }, [state.appLock, lockSession]);

  async function unlock() {
    if (!user?.email || !password || unlocking) return;
    setUnlocking(true);
    setUnlockError('');
    const { error } = await supabase.auth.signInWithPassword({ email: user.email, password });
    if (error) setUnlockError(error.message);
    else setPassword('');
    setUnlocking(false);
  }

  if (loading) {
    return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator size="large" color="#7145d6" /></View>;
  }
  if (user && state.appLock && !sessionUnlocked) return <Screen><View style={{ flex: 1, justifyContent: 'center', padding: 28, width: '100%' }}><Text style={{ color: '#211b36', fontSize: 28, fontWeight: '800', marginBottom: 10 }}>Unlock your wallet</Text><Text style={{ color: '#777088', marginBottom: 24 }}>Enter your account password to continue.</Text><TextInput accessibilityLabel="Account password" secureTextEntry value={password} onChangeText={setPassword} placeholder="Password" onSubmitEditing={() => { void unlock(); }} style={{ backgroundColor: '#fff', borderColor: '#e8e3f1', borderWidth: 1, borderRadius: 12, padding: 16, marginBottom: 14 }} />{!!unlockError && <Text style={{ color: '#a22', marginBottom: 14 }}>{unlockError}</Text>}<Pressable disabled={unlocking || !password} onPress={() => { void unlock(); }} style={{ backgroundColor: '#7145d6', borderRadius: 12, padding: 17, alignItems: 'center', opacity: unlocking || !password ? 0.5 : 1 }}><Text style={{ color: '#fff', fontWeight: '800' }}>{unlocking ? 'Unlocking…' : 'Unlock wallet'}</Text></Pressable><Pressable onPress={() => { void supabase.auth.signOut(); }} style={{ padding: 18, alignItems: 'center' }}><Text style={{ color: '#7145d6' }}>Sign out</Text></Pressable></View></Screen>;
  return <Slot />;
}

export default function RootLayout() {
  return <AuthProvider><WalletProvider><AuthGate /></WalletProvider></AuthProvider>;
}
