import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { signUp } from '../services/authService';
import { Spacing, FontSize, FontWeight, Radius } from '../constants/theme';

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

export default function RegisterScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleRegister = async () => {
    if (!name.trim() || !restaurantName.trim() || !email.trim() || !password.trim()) {
      setError('Preencha todos os campos obrigatórios (*)');
      return;
    }
    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres');
      return;
    }
    setLoading(true);
    setError('');

    const { data, error: err } = await signUp(email.trim(), password);
    if (err || !data?.user) {
      setLoading(false);
      setError(err?.message || 'Erro ao criar conta. Tente novamente.');
      return;
    }

    const apiDomain = process.env['EXPO_PUBLIC_DOMAIN'] || '';
    const apiBase = apiDomain ? `https://${apiDomain}/api` : '/api';

    const regRes = await fetch(`${apiBase}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: data.user.id,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        restaurant_name: restaurantName.trim(),
        description: description.trim() || null,
        address: address.trim() || null,
      }),
    });

    setLoading(false);
    if (!regRes.ok) {
      const body = await regRes.json().catch(() => ({}));
      setError('Erro ao salvar dados: ' + (body.error || regRes.status));
      return;
    }
    setSuccess(true);
  };

  if (success) {
    return (
      <View style={styles.successContainer}>
        <View style={styles.successIconWrapper}>
          <Text style={styles.successEmoji}>🎉</Text>
        </View>
        <Text style={styles.successTitle}>Cadastro Enviado!</Text>
        <Text style={styles.successText}>
          Seu restaurante foi cadastrado e aguarda aprovação da nossa equipe.
        </Text>
        <View style={styles.successCard}>
          <Text style={styles.successCardTitle}>Próximos passos:</Text>
          {['Nossa equipe analisa seus dados', 'Você é notificado da aprovação', 'Acesso liberado ao painel!'].map((step, i) => (
            <View key={i} style={styles.step}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepNum}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>
        <Button label="Ir para o login" onPress={() => router.replace('/login')} style={styles.successBtn} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.logoWrapper}>
            <Image source={require('../assets/images/icon.png')} style={styles.logo} resizeMode="contain" />
          </View>
          <Text style={styles.brandName}>UP Empresas</Text>
          <Text style={styles.title}>Cadastrar Restaurante</Text>
          <Text style={styles.subtitle}>Preencha os dados para solicitar acesso</Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Seus dados pessoais</Text>
          <Input label="Nome completo *" value={name} onChangeText={setName} placeholder="Ex: João Silva" leftIcon="person" />
          <Input label="Email *" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="seu@email.com" leftIcon="email" />
          <Input label="Telefone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="(11) 99999-9999" leftIcon="phone" />
          <Input label="Senha *" value={password} onChangeText={setPassword} secureTextEntry placeholder="Mínimo 6 caracteres" leftIcon="lock" />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Dados do restaurante</Text>
          <Input label="Nome do restaurante *" value={restaurantName} onChangeText={setRestaurantName} placeholder="Ex: Pizzaria do João" leftIcon="restaurant" />
          <Input label="Endereço" value={address} onChangeText={setAddress} placeholder="Rua, número, bairro, cidade" leftIcon="location-on" />
          <Input label="Descrição" value={description} onChangeText={setDescription} placeholder="Conte um pouco sobre seu restaurante..." multiline numberOfLines={3} />
        </View>

        <Button label="Solicitar cadastro" onPress={handleRegister} loading={loading} style={styles.btn} />

        <View style={styles.footer}>
          <Text style={styles.footerText}>Já tem conta? </Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.footerLink}>Fazer login</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: L.bg },
  container: { flex: 1, backgroundColor: L.bg },
  content: { flexGrow: 1, paddingHorizontal: Spacing.lg, paddingTop: 60, paddingBottom: Spacing.xl },
  header: { alignItems: 'center', marginBottom: Spacing.xl },
  logoWrapper: {
    width: 80, height: 80, borderRadius: 20,
    backgroundColor: '#F8F8F8', alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.md, overflow: 'hidden',
  },
  logo: { width: 68, height: 68 },
  brandName: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: L.text },
  title: { fontSize: FontSize.lg, fontWeight: FontWeight.semibold, color: L.text, marginTop: 4 },
  subtitle: { fontSize: FontSize.sm, color: L.textSecondary, marginTop: 4 },
  errorBox: {
    backgroundColor: L.errorBg, borderRadius: Radius.md, padding: Spacing.md,
    marginBottom: Spacing.md, borderWidth: 1, borderColor: L.errorBorder,
  },
  errorText: { color: L.error, fontSize: FontSize.sm },
  section: { marginBottom: Spacing.lg },
  sectionTitle: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: L.text, marginBottom: Spacing.md },
  btn: { marginBottom: Spacing.lg },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  footerText: { color: L.textSecondary, fontSize: FontSize.sm },
  footerLink: { color: L.primary, fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  successContainer: {
    flex: 1, backgroundColor: L.bg, alignItems: 'center',
    paddingHorizontal: Spacing.lg, paddingTop: 80, paddingBottom: Spacing.xl,
  },
  successIconWrapper: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFF7ED',
    alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.lg,
  },
  successEmoji: { fontSize: 40 },
  successTitle: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: L.text, marginBottom: Spacing.sm },
  successText: { fontSize: FontSize.md, color: L.textSecondary, textAlign: 'center', lineHeight: 24, marginBottom: Spacing.xl },
  successCard: {
    backgroundColor: L.surface, borderRadius: Radius.lg, padding: Spacing.lg,
    width: '100%', borderWidth: 1, borderColor: L.border, marginBottom: Spacing.xl, gap: Spacing.md,
  },
  successCardTitle: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: L.text, marginBottom: 4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  stepBadge: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: L.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  stepNum: { color: '#FFFFFF', fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  stepText: { color: L.textSecondary, fontSize: FontSize.sm, flex: 1, lineHeight: 20 },
  successBtn: { width: '100%' },
});
