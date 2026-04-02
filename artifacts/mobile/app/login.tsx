import React, { useState, useRef } from 'react';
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
  Dimensions,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { signIn } from '../services/authService';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { height } = Dimensions.get('window');

const C = {
  primary: '#E8581A',
  primaryDark: '#C4410A',
  primaryDeep: '#7A2308',
  bg: '#FFFFFF',
  surface: '#F7F7F7',
  border: '#EBEBEB',
  text: '#111111',
  textSub: '#555555',
  textMuted: '#AAAAAA',
  error: '#DC2626',
  errorBg: '#FEF2F2',
};

function Field({
  label,
  icon,
  value,
  onChangeText,
  placeholder,
  keyboard,
  secure,
}: {
  label: string;
  icon: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  keyboard?: any;
  secure?: boolean;
}) {
  const [showPass, setShowPass] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <View style={fStyles.wrap}>
      <Text style={fStyles.label}>{label}</Text>
      <View style={[fStyles.row, focused && fStyles.rowFocused]}>
        <MaterialIcons name={icon as any} size={18} color={focused ? C.primary : C.textMuted} style={fStyles.icon} />
        <TextInput
          style={fStyles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={C.textMuted}
          keyboardType={keyboard}
          autoCapitalize="none"
          secureTextEntry={secure && !showPass}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {secure && (
          <Pressable onPress={() => setShowPass(s => !s)} hitSlop={10}>
            <MaterialIcons name={showPass ? 'visibility' : 'visibility-off'} size={18} color={C.textMuted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const fStyles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  label: { fontSize: 12, fontWeight: '600', color: C.textSub, marginBottom: 7, letterSpacing: 0.4, textTransform: 'uppercase' },
  row: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.surface, borderRadius: 14,
    borderWidth: 1.5, borderColor: C.border,
    paddingHorizontal: 14, minHeight: 54,
  },
  rowFocused: { borderColor: C.primary, backgroundColor: '#FFF8F5' },
  icon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15, color: C.text, paddingVertical: 10 },
});

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const btnScale = useRef(new Animated.Value(1)).current;

  const pressIn  = () => Animated.spring(btnScale, { toValue: 0.96, useNativeDriver: true, speed: 50 }).start();
  const pressOut = () => Animated.spring(btnScale, { toValue: 1,    useNativeDriver: true, speed: 50 }).start();

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Preencha e-mail e senha');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { error: err } = await signIn(email.trim(), password);
      setLoading(false);
      if (err) {
        const m = err.message || '';
        if (m.includes('Email not confirmed')) setError('E-mail ainda não confirmado.');
        else if (m.includes('Invalid login') || m.includes('invalid_credentials')) setError('E-mail ou senha incorretos.');
        else if (m.includes('User not found')) setError('Usuário não encontrado.');
        else setError('Erro ao entrar: ' + m);
      }
    } catch (e: any) {
      setLoading(false);
      setError('Erro inesperado: ' + (e?.message || String(e)));
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={{ flex: 1, backgroundColor: C.primary }}>

        {/* ── TOPO LARANJA ── */}
        <View style={[styles.topSection, { paddingTop: insets.top + 24 }]}>
          <View style={styles.logoRing}>
            <Image
              source={require('../assets/images/icon.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.tagline}>Painel do Restaurante</Text>
          <Text style={styles.taglineSub}>Gerencie pedidos, cardápio e muito mais</Text>
        </View>

        {/* ── CARD BRANCO ── */}
        <ScrollView
          style={styles.card}
          contentContainerStyle={[styles.cardContent, { paddingBottom: insets.bottom + 32 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Entrar na sua conta</Text>
          <Text style={styles.subtitle}>Acesse o painel do seu restaurante</Text>

          {error ? (
            <View style={styles.errorBox}>
              <MaterialIcons name="error-outline" size={16} color={C.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Field
            label="E-mail"
            icon="email"
            value={email}
            onChangeText={setEmail}
            placeholder="restaurante@email.com"
            keyboard="email-address"
          />
          <Field
            label="Senha"
            icon="lock"
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secure
          />

          <Animated.View style={{ transform: [{ scale: btnScale }], marginTop: 8 }}>
            <Pressable
              style={[styles.loginBtn, loading && { opacity: 0.75 }]}
              onPress={handleLogin}
              onPressIn={pressIn}
              onPressOut={pressOut}
              disabled={loading}
            >
              {loading ? (
                <Text style={styles.loginBtnText}>Entrando…</Text>
              ) : (
                <>
                  <MaterialIcons name="storefront" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.loginBtnText}>Entrar no Painel</Text>
                </>
              )}
            </Pressable>
          </Animated.View>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>ou</Text>
            <View style={styles.dividerLine} />
          </View>

          <Pressable style={styles.registerBtn} onPress={() => router.push('/register')}>
            <MaterialIcons name="add-business" size={18} color={C.primary} />
            <Text style={styles.registerBtnText}>Cadastrar meu restaurante</Text>
          </Pressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  topSection: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 40,
    backgroundColor: C.primary,
  },
  logoRing: {
    width: 96,
    height: 96,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  logo: { width: 74, height: 74, borderRadius: 18 },
  tagline: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  taglineSub: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 13,
    marginTop: 5,
    textAlign: 'center',
    letterSpacing: 0.1,
  },

  card: {
    flex: 1,
    backgroundColor: C.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -4,
  },
  cardContent: {
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: C.text,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: C.textSub,
    marginBottom: 24,
  },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.errorBg,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderLeftWidth: 3,
    borderLeftColor: C.error,
  },
  errorText: { color: C.error, fontSize: 13, flex: 1 },

  loginBtn: {
    backgroundColor: C.primary,
    borderRadius: 16,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
    gap: 10,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: C.border },
  dividerText: { color: C.textMuted, fontSize: 13 },

  registerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: C.primary + '40',
    height: 52,
    backgroundColor: '#FFF8F5',
  },
  registerBtnText: {
    color: C.primary,
    fontSize: 15,
    fontWeight: '700',
  },
});
