import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '../components/ui/Button';
import { signIn } from '../services/authService';
import { Spacing, FontSize, FontWeight, Radius } from '../constants/theme';
import { MaterialIcons } from '@expo/vector-icons';

const L = {
  bg: '#FFFFFF',
  surface: '#F5F5F5',
  border: '#E8E8E8',
  text: '#1A1A1A',
  textSecondary: '#666666',
  textMuted: '#AAAAAA',
  primary: '#E8581A',
  error: '#EF4444',
  errorBg: '#FEF2F2',
  errorBorder: '#FECACA',
};

function PasswordField({
  value,
  onChangeText,
}: {
  value: string;
  onChangeText: (v: string) => void;
}) {
  const [show, setShow] = useState(false);
  return (
    <View style={[styles.inputField, value.length > 0 && styles.inputActive, styles.rowField]}>
      <TextInput
        style={[styles.textInput, { flex: 1 }]}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={!show}
        placeholder="Sua senha"
        placeholderTextColor={L.textMuted}
        autoCapitalize="none"
      />
      <Pressable onPress={() => setShow(!show)} style={styles.eyeBtn} hitSlop={8}>
        <MaterialIcons name={show ? 'visibility' : 'visibility-off'} size={20} color={L.textMuted} />
      </Pressable>
    </View>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Preencha todos os campos');
      return;
    }
    setLoading(true);
    setError('');
    let result;
    try {
      result = await signIn(email.trim(), password);
    } catch (e: any) {
      setLoading(false);
      setError('Erro inesperado: ' + (e?.message || String(e)));
      console.error('[Login] Exceção:', e);
      return;
    }
    const { error: err } = result;
    console.log('[Login] resultado:', err ? 'ERRO: ' + err.message : 'OK');
    setLoading(false);
    if (err) {
      const msg = err.message || '';
      if (msg.includes('Email not confirmed')) {
        setError('Email ainda não confirmado. Verifique sua caixa de entrada.');
      } else if (msg.includes('Invalid login credentials') || msg.includes('invalid_credentials')) {
        setError('Email ou senha incorretos. Verifique seus dados.');
      } else if (msg.includes('User not found') || msg.includes('user_not_found')) {
        setError('Usuário não encontrado. Cadastre seu restaurante primeiro.');
      } else {
        setError('Erro ao entrar: ' + msg);
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.logoWrapper}>
            <Image
              source={require('../assets/images/icon.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.brandName}>UP Empresas</Text>
          <Text style={styles.brandSub}>Painel do Restaurante</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Entrar</Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabel}>Email</Text>
            <View style={[styles.inputField, email.length > 0 && styles.inputActive]}>
              <TextInput
                style={styles.textInput}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="seu@email.com"
                placeholderTextColor={L.textMuted}
              />
            </View>
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabel}>Senha</Text>
            <PasswordField value={password} onChangeText={setPassword} />
          </View>

          <Button
            label="Entrar"
            onPress={handleLogin}
            loading={loading}
            style={styles.loginBtn}
          />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Ainda não tem conta? </Text>
          <Pressable onPress={() => router.push('/register')} hitSlop={8}>
            <Text style={styles.footerLink}>Cadastre seu restaurante</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: L.bg },
  container: { flex: 1, backgroundColor: L.bg },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 60,
    paddingBottom: Spacing.xl,
    justifyContent: 'center',
  },
  header: { alignItems: 'center', marginBottom: Spacing.xl },
  logoWrapper: {
    width: 100,
    height: 100,
    borderRadius: 26,
    backgroundColor: '#F8F8F8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: Spacing.md,
    overflow: 'hidden',
  },
  logo: { width: 82, height: 82 },
  brandName: {
    fontSize: 24,
    fontWeight: FontWeight.bold,
    color: '#1A1A1A',
    letterSpacing: 0.3,
  },
  brandSub: {
    fontSize: FontSize.sm,
    color: '#888888',
    marginTop: 4,
  },
  card: {
    backgroundColor: L.bg,
    borderRadius: 24,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: L.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    marginBottom: Spacing.lg,
  },
  cardTitle: {
    color: L.text,
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.bold,
    marginBottom: Spacing.lg,
  },
  errorBox: {
    backgroundColor: L.errorBg,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: L.errorBorder,
  },
  errorText: { color: L.error, fontSize: FontSize.sm, textAlign: 'center' },
  inputWrapper: { marginBottom: Spacing.md },
  inputLabel: {
    color: L.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.medium,
    marginBottom: 6,
  },
  inputField: {
    backgroundColor: L.surface,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: L.border,
    minHeight: 52,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
  },
  inputActive: { borderColor: L.primary },
  rowField: { flexDirection: 'row', alignItems: 'center' },
  textInput: {
    color: L.text,
    fontSize: FontSize.md,
    paddingVertical: Spacing.sm,
    includeFontPadding: false,
  },
  eyeBtn: { padding: 4 },
  loginBtn: { marginTop: Spacing.xs },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  footerText: { color: L.textSecondary, fontSize: FontSize.sm },
  footerLink: { color: L.primary, fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
});
