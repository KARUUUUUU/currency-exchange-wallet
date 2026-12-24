import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';

export const colors = {
  background: '#faf9fc',
  surface: '#ffffff',
  ink: '#211938',
  muted: '#777184',
  purple: '#7145d6',
  border: '#eeeaf3',
  green: '#247c65',
};

export function Screen({ children }: PropsWithChildren) {
  return <SafeAreaView style={styles.screen}>{children}</SafeAreaView>;
}

export function PrimaryButton({ label, onPress, disabled, loading }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || loading} style={[styles.button, (disabled || loading) && styles.disabled]}>
    {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{label}</Text>}
  </Pressable>;
}

export function Message({ text }: { text: string }) {
  return <View style={styles.message}><Text style={styles.messageText}>{text}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 412, alignSelf: 'center', backgroundColor: colors.background },
  button: { minHeight: 54, backgroundColor: colors.purple, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  disabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  message: { backgroundColor: '#f1eaff', borderRadius: 12, padding: 16 },
  messageText: { color: colors.ink, fontSize: 14, lineHeight: 21 },
});
