import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen, PrimaryButton, colors } from '../../components/ui';
import { supabase } from '../../lib/supabase';

export default function LoginScreen() {
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  function showFeedback(title: string, text: string, error = true) {
    setFeedback({ text, error });
    if (Platform.OS !== 'web') Alert.alert(title, text);
  }

  async function submit() {
    if (loading || cooldown > 0) return;
    const normalizedEmail = email.trim().toLowerCase();
    setFeedback(null);
    if (!normalizedEmail || password.length < 6 || (signup && !fullName.trim())) {
      showFeedback('Check your details', 'Enter your name, email, and a password with at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const { data, error } = signup
        ? await supabase.auth.signUp({ email: normalizedEmail, password, options: { data: { full_name: fullName.trim(), first_name: fullName.trim().split(' ')[0] } } })
        : await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      if (error) throw error;
      if (signup && !data.session) {
        showFeedback('Check your email', 'Confirm your email address, then sign in.', false);
        setSignup(false);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try again.';
      const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 0;
      if (status === 429) {
        const seconds = Number(message.match(/after (\d+) seconds?/i)?.[1] ?? 30);
        setCooldown(seconds);
        showFeedback('Please wait', `Too many attempts. Try again in ${seconds} seconds. If you already signed up, check your email for a confirmation link.`);
      } else {
        showFeedback('Authentication failed', message);
      }
    } finally {
      setLoading(false);
    }
  }

  return <Screen><KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.shell}>
      <View style={styles.logo}><Ionicons name="swap-horizontal" color="#fff" size={27} /></View>
      <Text style={styles.eyebrow}>YOUR CURRENCY WALLET</Text>
      <Text style={styles.title}>{signup ? 'Make money move.' : 'Welcome back.'}</Text>
      <Text style={styles.subtitle}>{signup ? 'Create an account to hold and exchange currencies.' : 'Sign in to view your balances and exchange at current rates.'}</Text>
      <View style={styles.card}>
        {signup && <><Text style={styles.label}>Full name</Text><TextInput accessibilityLabel="Full name" autoComplete="name" value={fullName} onChangeText={setFullName} placeholder="Your name" style={styles.input} /></>}
        <Text style={styles.label}>Email address</Text>
        <TextInput accessibilityLabel="Email address" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="you@example.com" style={styles.input} />
        <Text style={styles.label}>Password</Text>
        <TextInput accessibilityLabel="Password" autoComplete={signup ? 'new-password' : 'current-password'} secureTextEntry value={password} onChangeText={setPassword} placeholder="At least 6 characters" style={styles.input} />
        {feedback && <View accessibilityRole="alert" style={[styles.feedback, feedback.error ? styles.feedbackError : styles.feedbackSuccess]}><Text style={styles.feedbackText}>{feedback.text}</Text></View>}
        <PrimaryButton label={cooldown > 0 ? `Try again in ${cooldown}s` : signup ? 'Create account' : 'Sign in'} onPress={submit} loading={loading} disabled={cooldown > 0} />
      </View>
      <Pressable accessibilityRole="button" onPress={() => { setSignup(!signup); setFeedback(null); }} style={styles.toggleButton}><Text style={styles.toggle}>{signup ? 'Already have an account? Sign in' : 'New here? Create an account'}</Text></Pressable>
      <Text style={styles.disclaimer}>Demo wallet balances. No bank connection or real funds.</Text>
      </View>
    </ScrollView>
  </KeyboardAvoidingView></Screen>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  shell: { width: '100%', maxWidth: 400, alignSelf: 'center' },
  logo: { width: 54, height: 54, borderRadius: 17, backgroundColor: colors.purple, justifyContent: 'center', alignItems: 'center', marginBottom: 30 },
  logoText: { color: '#fff', fontSize: 34 },
  eyebrow: { color: colors.purple, fontSize: 11, fontWeight: '800', letterSpacing: 1.8, marginBottom: 10 },
  title: { color: colors.ink, fontSize: 35, fontWeight: '800', letterSpacing: -1.2 },
  subtitle: { color: colors.muted, marginTop: 10, marginBottom: 28, fontSize: 14, lineHeight: 21 },
  card: { width: '100%', backgroundColor: colors.surface, borderRadius: 22, padding: 20, borderWidth: 1, borderColor: colors.border, gap: 9 },
  label: { color: colors.ink, fontSize: 13, fontWeight: '700', marginTop: 5 },
  input: { width: '100%', minWidth: 0, height: 52, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 15, color: colors.ink, marginBottom: 10, backgroundColor: '#fcfbfe' },
  feedback: { borderRadius: 12, padding: 13, marginBottom: 8 },
  feedbackError: { backgroundColor: '#fff0f0' },
  feedbackSuccess: { backgroundColor: '#e8f6ee' },
  feedbackText: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  toggleButton: { paddingVertical: 20, alignItems: 'center' },
  toggle: { color: colors.purple, textAlign: 'center', fontWeight: '700' },
  disclaimer: { color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: 8 },
});
