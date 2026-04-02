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
  ActivityIndicator,
  Modal,
  FlatList,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { signUp } from '../services/authService';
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
  success: '#22C55E',
  successBg: '#F0FFF4',
};

const CATEGORIES = [
  'Brasileira', 'Italiana', 'Japonesa', 'Mexicana', 'Americana',
  'Árabe', 'Frutos do Mar', 'Pizzaria', 'Hamburguer', 'Padaria',
  'Saudável', 'Vegana', 'Café', 'Doceria', 'Bar & Petiscos', 'Sorveteria',
  'Marmita', 'Fast Food', 'Outros',
];

interface CepResult {
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
}

export default function RegisterScreen() {
  const router = useRouter();

  // Personal fields
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  // Restaurant fields
  const [restaurantName, setRestaurantName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [cep, setCep] = useState('');
  const [address, setAddress] = useState('');
  const [numero, setNumero] = useState('');
  const [cepLoading, setCepLoading] = useState(false);
  const [cepOk, setCepOk] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [catModalVisible, setCatModalVisible] = useState(false);
  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [customCategoryText, setCustomCategoryText] = useState('');

  const formatCep = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 8);
    if (digits.length > 5) return digits.slice(0, 5) + '-' + digits.slice(5);
    return digits;
  };

  const handleCepChange = async (text: string) => {
    const formatted = formatCep(text);
    setCep(formatted);
    setCepOk(false);

    const digits = formatted.replace(/\D/g, '');
    if (digits.length === 8) {
      setCepLoading(true);
      try {
        const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
        const data: CepResult = await res.json();
        if (!data.erro) {
          const fullAddress = [
            data.logradouro,
            data.bairro,
            data.localidade,
            data.uf,
          ].filter(Boolean).join(', ');
          setAddress(fullAddress);
          setCepOk(true);
        } else {
          setAddress('');
          setError('CEP não encontrado. Verifique e tente novamente.');
        }
      } catch {
        setAddress('');
      } finally {
        setCepLoading(false);
      }
    } else {
      setAddress('');
    }
  };

  const handleRegister = async () => {
    setError('');
    if (!ownerName.trim()) { setError('Informe seu nome completo.'); return; }
    if (!email.trim()) { setError('Informe o email.'); return; }
    if (!phone.trim()) { setError('Informe o telefone do responsável.'); return; }
    if (!password || password.length < 6) { setError('A senha deve ter no mínimo 6 caracteres.'); return; }
    if (!restaurantName.trim()) { setError('Informe o nome do restaurante.'); return; }
    if (!description.trim()) { setError('Informe uma descrição do restaurante.'); return; }
    if (!category) { setError('Selecione a categoria do restaurante.'); return; }
    if (!cep || cep.replace(/\D/g, '').length < 8) { setError('Informe o CEP completo.'); return; }
    if (!address.trim()) { setError('Endereço não carregado. Verifique o CEP.'); return; }
    if (!numero.trim()) { setError('Informe o número do endereço.'); return; }

    setLoading(true);

    const { data, error: authErr } = await signUp(email.trim(), password);
    if (authErr || !data?.user) {
      setLoading(false);
      setError(authErr?.message || 'Erro ao criar conta. Tente novamente.');
      return;
    }

    const apiDomain = process.env['EXPO_PUBLIC_DOMAIN'] || '';
    const apiBase = apiDomain ? `https://${apiDomain}/api` : '/api';

    const regRes = await fetch(`${apiBase}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: data.user.id,
        owner_name: ownerName.trim(),
        email: email.trim(),
        restaurant_name: restaurantName.trim(),
        description: description.trim(),
        address: [address.trim(), numero.trim()].filter(Boolean).join(', nº '),
        cep: cep.replace(/\D/g, ''),
        category: category,
        phone: phone.trim() || null,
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
            <MaterialIcons name="error-outline" size={16} color={L.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Section: Personal */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Seus dados pessoais</Text>
          <Input
            label="Nome completo *"
            value={ownerName}
            onChangeText={setOwnerName}
            placeholder="Ex: João Silva"
            leftIcon="person"
          />
          <Input
            label="Email *"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="seu@email.com"
            leftIcon="email"
          />
          <Input
            label="Telefone *"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="(11) 99999-9999"
            leftIcon="phone"
          />
          <Input
            label="Senha *"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Mínimo 6 caracteres"
            leftIcon="lock"
          />
        </View>

        {/* Section: Restaurant */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Dados do restaurante</Text>

          <Input
            label="Nome do restaurante *"
            value={restaurantName}
            onChangeText={setRestaurantName}
            placeholder="Ex: Pizzaria do João"
            leftIcon="restaurant"
          />

          <Input
            label="Descrição *"
            value={description}
            onChangeText={setDescription}
            placeholder="Conte um pouco sobre seu restaurante..."
            multiline
            numberOfLines={3}
          />

          {/* Category picker */}
          <Text style={styles.fieldLabel}>Categoria *</Text>
          <Pressable style={styles.catSelector} onPress={() => setCatModalVisible(true)}>
            <MaterialIcons name="category" size={20} color={category ? L.primary : L.textMuted} />
            <Text style={[styles.catSelectorText, !category && styles.catSelectorPlaceholder]}>
              {category || 'Selecione a categoria'}
            </Text>
            <MaterialIcons name="keyboard-arrow-down" size={20} color={L.textMuted} />
          </Pressable>

          {/* CEP */}
          <View style={styles.cepRow}>
            <View style={{ flex: 1 }}>
              <Input
                label="CEP *"
                value={cep}
                onChangeText={handleCepChange}
                keyboardType="numeric"
                placeholder="00000-000"
                leftIcon="location-on"
                maxLength={9}
              />
            </View>
            {cepLoading && (
              <View style={styles.cepSpinner}>
                <ActivityIndicator size="small" color={L.primary} />
              </View>
            )}
            {cepOk && !cepLoading && (
              <View style={styles.cepSpinner}>
                <MaterialIcons name="check-circle" size={22} color={L.success} />
              </View>
            )}
          </View>

          {/* Auto-filled address */}
          {address ? (
            <View style={styles.addressBubble}>
              <MaterialIcons name="place" size={16} color={L.primary} />
              <Text style={styles.addressBubbleText}>{address}</Text>
            </View>
          ) : null}

          {/* Número / Complemento */}
          <Input
            label="Número / Complemento"
            value={numero}
            onChangeText={setNumero}
            placeholder="Ex: 123, Apto 4"
            leftIcon="tag"
          />
        </View>

        <Button
          label="Solicitar cadastro"
          onPress={handleRegister}
          loading={loading}
          style={styles.btn}
        />

        <View style={styles.footer}>
          <Text style={styles.footerText}>Já tem conta? </Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.footerLink}>Fazer login</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Category modal */}
      <Modal
        visible={catModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => { setCatModalVisible(false); setCustomCategoryMode(false); }}
      >
        <View style={styles.catModalOverlay}>
          <View style={styles.catModalSheet}>
            <View style={styles.catModalHandle} />
            <Text style={styles.catModalTitle}>
              {customCategoryMode ? 'Nova categoria' : 'Categoria do restaurante'}
            </Text>

            {customCategoryMode ? (
              <View style={styles.customCatContainer}>
                <Text style={styles.customCatLabel}>Digite a categoria do seu negócio:</Text>
                <TextInput
                  style={styles.customCatInput}
                  value={customCategoryText}
                  onChangeText={setCustomCategoryText}
                  placeholder="Ex: Tapiocaria, Açaí, Sushi..."
                  placeholderTextColor={L.textMuted}
                  autoFocus
                  maxLength={40}
                  autoCapitalize="words"
                />
                <Text style={styles.customCatHint}>{customCategoryText.length}/40</Text>
                <View style={styles.customCatActions}>
                  <Pressable
                    style={styles.customCatBack}
                    onPress={() => setCustomCategoryMode(false)}
                  >
                    <MaterialIcons name="arrow-back" size={16} color={L.textSecondary} />
                    <Text style={styles.customCatBackText}>Voltar</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.customCatConfirm, !customCategoryText.trim() && styles.customCatConfirmDisabled]}
                    onPress={() => {
                      if (!customCategoryText.trim()) return;
                      setCategory(customCategoryText.trim());
                      setCustomCategoryMode(false);
                      setCatModalVisible(false);
                    }}
                  >
                    <MaterialIcons name="check" size={16} color="#FFFFFF" />
                    <Text style={styles.customCatConfirmText}>Confirmar</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <>
                <FlatList
                  data={CATEGORIES}
                  keyExtractor={(item) => item}
                  renderItem={({ item }) => (
                    <Pressable
                      style={[styles.catItem, category === item && styles.catItemActive]}
                      onPress={() => { setCategory(item); setCatModalVisible(false); }}
                    >
                      <Text style={[styles.catItemText, category === item && styles.catItemTextActive]}>
                        {item}
                      </Text>
                      {category === item && (
                        <MaterialIcons name="check" size={18} color={L.primary} />
                      )}
                    </Pressable>
                  )}
                  ListFooterComponent={
                    <Pressable
                      style={styles.catItemCustom}
                      onPress={() => {
                        setCustomCategoryText(CATEGORIES.includes(category) ? '' : category);
                        setCustomCategoryMode(true);
                      }}
                    >
                      <MaterialIcons name="edit" size={18} color={L.primary} />
                      <Text style={styles.catItemCustomText}>Digitar outra categoria…</Text>
                    </Pressable>
                  }
                />
                <Pressable
                  style={styles.catModalClose}
                  onPress={() => setCatModalVisible(false)}
                >
                  <Text style={styles.catModalCloseText}>Cancelar</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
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
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: L.errorBg, borderRadius: Radius.md, padding: Spacing.md,
    marginBottom: Spacing.md, borderWidth: 1, borderColor: L.errorBorder,
  },
  errorText: { color: L.error, fontSize: FontSize.sm, flex: 1 },
  section: { marginBottom: Spacing.lg },
  sectionTitle: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: L.text, marginBottom: Spacing.md },
  fieldLabel: {
    fontSize: FontSize.sm, fontWeight: FontWeight.semibold,
    color: L.text, marginBottom: 6, marginTop: 4,
  },
  catSelector: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1.5, borderColor: L.border, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: 14,
    backgroundColor: L.surface, marginBottom: Spacing.md,
  },
  catSelectorText: { flex: 1, fontSize: FontSize.md, color: L.text },
  catSelectorPlaceholder: { color: L.textMuted },
  cepRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cepSpinner: {
    marginTop: 8, width: 36, height: 36,
    alignItems: 'center', justifyContent: 'center',
  },
  addressBubble: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 6,
    backgroundColor: '#FFF3EE', borderRadius: Radius.md,
    padding: Spacing.md, marginTop: -4, marginBottom: Spacing.sm,
    borderWidth: 1, borderColor: L.primary + '30',
  },
  addressBubbleText: { flex: 1, color: L.primary, fontSize: FontSize.sm, lineHeight: 20 },
  btn: { marginBottom: Spacing.lg },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  footerText: { color: L.textSecondary, fontSize: FontSize.sm },
  footerLink: { color: L.primary, fontSize: FontSize.sm, fontWeight: FontWeight.semibold },

  // Category modal
  catModalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end',
  },
  catModalSheet: {
    backgroundColor: L.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingBottom: 32, maxHeight: '75%',
  },
  catModalHandle: {
    width: 40, height: 4, borderRadius: 2, backgroundColor: L.border,
    alignSelf: 'center', marginTop: 12, marginBottom: 8,
  },
  catModalTitle: {
    fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: L.text,
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: L.border,
  },
  catItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: L.border,
  },
  catItemActive: { backgroundColor: '#FFF3EE' },
  catItemText: { fontSize: FontSize.md, color: L.text },
  catItemTextActive: { color: L.primary, fontWeight: FontWeight.semibold },
  catModalClose: {
    marginHorizontal: Spacing.lg, marginTop: Spacing.sm, marginBottom: Spacing.md,
    paddingVertical: 14, borderRadius: Radius.md,
    backgroundColor: L.surface, alignItems: 'center',
  },
  catModalCloseText: { color: L.textSecondary, fontSize: FontSize.md, fontWeight: FontWeight.semibold },
  catItemCustom: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: Spacing.lg, paddingVertical: 16,
    borderTopWidth: 1, borderTopColor: L.border,
    backgroundColor: '#FFF8F5',
  },
  catItemCustomText: { color: L.primary, fontSize: FontSize.md, fontWeight: '600' },

  // Custom category input mode
  customCatContainer: { padding: Spacing.lg, gap: 10 },
  customCatLabel: { color: L.textSecondary, fontSize: FontSize.sm, fontWeight: '500' },
  customCatInput: {
    borderWidth: 1.5, borderColor: L.primary + '60', borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: 14,
    fontSize: FontSize.md, color: L.text, backgroundColor: L.surface,
  },
  customCatHint: { color: L.textMuted, fontSize: 11, textAlign: 'right', marginTop: -6 },
  customCatActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  customCatBack: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 14, borderRadius: Radius.md,
    backgroundColor: L.surface, borderWidth: 1, borderColor: L.border,
  },
  customCatBackText: { color: L.textSecondary, fontSize: FontSize.md, fontWeight: '600' },
  customCatConfirm: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 14, borderRadius: Radius.md,
    backgroundColor: L.primary,
  },
  customCatConfirmDisabled: { backgroundColor: L.textMuted },
  customCatConfirmText: { color: '#FFFFFF', fontSize: FontSize.md, fontWeight: '700' },

  // Success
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
