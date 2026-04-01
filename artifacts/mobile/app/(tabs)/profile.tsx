import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Switch,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import {
  updateRestaurant,
  updateUserProfile,
  toggleRestaurantOpen,
} from '../../services/restaurantService';
import { signOut } from '../../services/authService';
import { unregisterPushToken } from '../../services/pushTokenService';
import { ImageUploader } from '../../components/ui/ImageUploader';
import { Spacing, FontSize, FontWeight, Radius, Shadow } from '../../constants/theme';

const C = {
  bg: '#FFFFFF',
  surface: '#F5F5F5',
  border: '#E8E8E8',
  text: '#1A1A1A',
  textSecondary: '#666666',
  textMuted: '#AAAAAA',
  primary: '#E8581A',
  success: '#22C55E',
  error: '#EF4444',
};

const CATEGORIES = [
  'Brasileira', 'Italiana', 'Japonesa', 'Mexicana', 'Americana',
  'Árabe', 'Frutos do Mar', 'Pizzaria', 'Hamburguer', 'Padaria',
  'Saudável', 'Vegana', 'Café', 'Doceria', 'Outros',
];

function initials(name?: string) {
  if (!name) return '?';
  return name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, restaurant, refreshRestaurant, session } = useAuth();

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [catPickerVisible, setCatPickerVisible] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    category: '',
    address: '',
    numero: '',
    phone: '',
    ownerPhone: '',
    banner_url: '',
  });
  const [cep, setCep] = useState('');
  const [cepLoading, setCepLoading] = useState(false);
  const [cepOk, setCepOk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);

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
        const data = await res.json();
        if (!data.erro) {
          const street = [data.logradouro, data.bairro, data.localidade, data.uf]
            .filter(Boolean).join(', ');
          setForm((prev) => ({ ...prev, address: street }));
          setCepOk(true);
        } else {
          setForm((prev) => ({ ...prev, address: '' }));
          Alert.alert('CEP não encontrado', 'Verifique e tente novamente.');
        }
      } catch {
        setForm((prev) => ({ ...prev, address: '' }));
      } finally {
        setCepLoading(false);
      }
    } else {
      setForm((prev) => ({ ...prev, address: '' }));
    }
  };

  const handleToggleOpen = async () => {
    if (!restaurant) return;
    setToggling(true);
    await toggleRestaurantOpen(restaurant.id, !restaurant.is_open);
    await refreshRestaurant();
    setToggling(false);
  };

  const openEdit = () => {
    setCep('');
    setCepOk(false);
    setForm({
      name:        restaurant?.name        || '',
      description: restaurant?.description || '',
      category:    restaurant?.category    || '',
      address:     restaurant?.address     || '',
      numero:      '',
      phone:       restaurant?.phone       || '',
      ownerPhone:  profile?.phone          || '',
      banner_url:  restaurant?.banner_url  || '',
    });
    setEditModalVisible(true);
  };

  const handleSave = async () => {
    if (!restaurant || !session?.user?.id) return;
    if (!form.name.trim()) {
      Alert.alert('Atenção', 'O nome do restaurante é obrigatório.');
      return;
    }
    setSaving(true);

    const composedAddress = [form.address.trim(), form.numero.trim()]
      .filter(Boolean).join(', nº ');

    const [restRes, userRes] = await Promise.all([
      // Save restaurant data
      updateRestaurant(restaurant.id, {
        name:        form.name.trim(),
        description: form.description.trim()  || undefined,
        category:    form.category.trim()     || undefined,
        address:     composedAddress           || undefined,
        phone:       form.phone.trim()         || undefined,
        banner_url:  form.banner_url.trim()    || undefined,
      }),
      // Save owner personal phone to users table
      form.ownerPhone.trim()
        ? updateUserProfile(session.user.id, { phone: form.ownerPhone.trim() })
        : Promise.resolve({ error: null }),
    ]);

    setSaving(false);

    if (restRes.error) {
      Alert.alert('Erro', 'Não foi possível salvar as alterações do restaurante.');
      return;
    }
    if (userRes.error) {
      Alert.alert('Aviso', 'Restaurante salvo, mas houve um erro ao salvar o celular pessoal.');
    }

    await refreshRestaurant();
    setEditModalVisible(false);
  };

  const handleLogout = async () => {
    const doSignOut = async () => {
      if (session?.user?.id) await unregisterPushToken(session.user.id);
      await signOut();
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Deseja sair da sua conta?')) await doSignOut();
    } else {
      Alert.alert('Sair', 'Deseja sair da sua conta?', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Sair', style: 'destructive', onPress: doSignOut },
      ]);
    }
  };

  const approved = restaurant?.status === 'approved';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Hero Header ── */}
      <View style={[styles.hero, { paddingTop: insets.top + 16 }]}>
        {restaurant?.banner_url ? (
          <>
            <Image source={{ uri: restaurant.banner_url }} style={StyleSheet.absoluteFillObject} contentFit="cover" />
            <View style={styles.heroOverlay} />
          </>
        ) : (
          <LinearGradient
            colors={['#BF3E0A', '#E8581A', '#F97316']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFillObject}
          />
        )}

        <Text style={styles.heroName} numberOfLines={1}>{restaurant?.name || 'Restaurante'}</Text>
        {restaurant?.category ? (
          <Text style={styles.heroCategory}>{restaurant.category}</Text>
        ) : null}

        <View style={styles.heroBadgeRow}>
          <Badge variant={approved ? 'approved' : 'pending'} />
          <View style={[styles.heroPill, { backgroundColor: restaurant?.is_open ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.2)' }]}>
            <View style={[styles.heroPillDot, { backgroundColor: restaurant?.is_open ? C.success : C.error }]} />
            <Text style={[styles.heroPillText, { color: restaurant?.is_open ? C.success : C.error }]}>
              {restaurant?.is_open ? 'Aberto' : 'Fechado'}
            </Text>
          </View>
        </View>
      </View>

      {/* ── Open/Close Toggle ── */}
      <View style={styles.toggleCard}>
        <View style={styles.toggleLeft}>
          <View style={[styles.toggleIcon, { backgroundColor: restaurant?.is_open ? '#DCFCE7' : '#FEE2E2' }]}>
            <MaterialIcons name="storefront" size={22} color={restaurant?.is_open ? C.success : C.error} />
          </View>
          <View>
            <Text style={styles.toggleTitle}>{restaurant?.is_open ? 'Restaurante Aberto' : 'Restaurante Fechado'}</Text>
            <Text style={styles.toggleSubtitle}>{restaurant?.is_open ? 'Aceitando pedidos agora' : 'Não aceitando pedidos'}</Text>
          </View>
        </View>
        <Switch
          value={restaurant?.is_open || false}
          onValueChange={handleToggleOpen}
          disabled={toggling}
          trackColor={{ false: C.border, true: C.primary + '60' }}
          thumbColor={restaurant?.is_open ? C.primary : C.textMuted}
        />
      </View>

      {/* ── Info Cards ── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Informações do restaurante</Text>
        <View style={styles.infoCard}>
          <InfoRow icon="restaurant"  label="Nome"      value={restaurant?.name        || '—'} />
          <View style={styles.divider} />
          <InfoRow icon="category"    label="Categoria" value={restaurant?.category    || '—'} />
          <View style={styles.divider} />
          <InfoRow icon="location-on" label="Endereço"  value={restaurant?.address     || '—'} />
          {restaurant?.phone ? (
            <>
              <View style={styles.divider} />
              <InfoRow icon="phone" label="Telefone" value={restaurant.phone} />
            </>
          ) : null}
          {restaurant?.description ? (
            <>
              <View style={styles.divider} />
              <InfoRow icon="info-outline" label="Sobre" value={restaurant.description} />
            </>
          ) : null}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dados da conta</Text>
        <View style={styles.infoCard}>
          <InfoRow icon="person" label="Responsável" value={profile?.name  || '—'} />
          <View style={styles.divider} />
          <InfoRow icon="email"  label="Email"       value={profile?.email || '—'} />
          {profile?.phone ? (
            <>
              <View style={styles.divider} />
              <InfoRow icon="phone" label="Celular" value={profile.phone} />
            </>
          ) : null}
        </View>
      </View>

      {/* ── Actions ── */}
      <View style={styles.actions}>
        <Button label="Editar informações" onPress={openEdit} variant="outline" />
        <Button label="Sair da conta" onPress={handleLogout} variant="danger" style={{ marginTop: 8 }} />
      </View>

      {/* ── Edit Modal ── */}
      <Modal visible={editModalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditModalVisible(false)}>
        <KeyboardAvoidingView style={styles.modalContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Editar informações</Text>
              <Text style={styles.modalSubtitle}>Os dados são salvos automaticamente</Text>
            </View>
            <Pressable onPress={() => setEditModalVisible(false)} style={styles.modalClose}>
              <MaterialIcons name="close" size={22} color={C.text} />
            </Pressable>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

            {/* Restaurante section */}
            <Text style={styles.fieldSection}>Restaurante</Text>

            <Input
              label="Nome do restaurante *"
              value={form.name}
              onChangeText={(v) => setForm({ ...form, name: v })}
              placeholder="Ex: Sushi do João"
              leftIcon="restaurant"
            />

            {/* Categoria picker */}
            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>Categoria</Text>
              <Pressable style={styles.catSelector} onPress={() => setCatPickerVisible(true)}>
                <MaterialIcons name="category" size={18} color={form.category ? C.primary : C.textMuted} />
                <Text style={[styles.catSelectorText, !form.category && styles.catSelectorPlaceholder]}>
                  {form.category || 'Selecione a categoria'}
                </Text>
                <MaterialIcons name="keyboard-arrow-down" size={20} color={C.textMuted} />
              </Pressable>
            </View>

            {/* CEP auto-fill */}
            <View style={styles.cepRow}>
              <View style={{ flex: 1 }}>
                <Input
                  label="CEP"
                  value={cep}
                  onChangeText={handleCepChange}
                  placeholder="00000-000"
                  leftIcon="location-on"
                  keyboardType="numeric"
                  maxLength={9}
                />
              </View>
              {cepLoading && (
                <View style={styles.cepStatus}>
                  <ActivityIndicator size="small" color={C.primary} />
                </View>
              )}
              {cepOk && !cepLoading && (
                <View style={styles.cepStatus}>
                  <MaterialIcons name="check-circle" size={22} color={C.success} />
                </View>
              )}
            </View>

            {form.address ? (
              <View style={styles.addressBubble}>
                <MaterialIcons name="place" size={16} color={C.primary} />
                <Text style={styles.addressBubbleText}>{form.address}</Text>
              </View>
            ) : restaurant?.address && !cep ? (
              <View style={[styles.addressBubble, { backgroundColor: C.surface }]}>
                <MaterialIcons name="place" size={16} color={C.textMuted} />
                <Text style={[styles.addressBubbleText, { color: C.textSecondary }]}>
                  {restaurant.address}
                </Text>
              </View>
            ) : null}

            <Input
              label="Número / Complemento"
              value={form.numero}
              onChangeText={(v) => setForm({ ...form, numero: v })}
              placeholder="Ex: 123, Apto 4"
              leftIcon="tag"
            />

            <Input
              label="Telefone do restaurante"
              value={form.phone}
              onChangeText={(v) => setForm({ ...form, phone: v })}
              placeholder="(11) 9 9999-9999"
              leftIcon="phone"
              keyboardType="phone-pad"
            />

            <Input
              label="Descrição"
              value={form.description}
              onChangeText={(v) => setForm({ ...form, description: v })}
              placeholder="Descreva seu restaurante..."
              multiline
              numberOfLines={3}
            />

            <ImageUploader
              label="Banner do restaurante"
              value={form.banner_url}
              folder="banners"
              onUpload={(url) => setForm({ ...form, banner_url: url })}
              height={130}
              placeholder="Toque para adicionar banner"
            />

            {/* Conta section */}
            <Text style={[styles.fieldSection, { marginTop: 8 }]}>Sua conta</Text>

            {/* Email — read only */}
            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>Email (não editável)</Text>
              <View style={styles.readonlyField}>
                <MaterialIcons name="email" size={18} color={C.textMuted} />
                <Text style={styles.readonlyText}>{profile?.email || '—'}</Text>
                <MaterialIcons name="lock-outline" size={16} color={C.textMuted} />
              </View>
            </View>

            <Input
              label="Celular pessoal"
              value={form.ownerPhone}
              onChangeText={(v) => setForm({ ...form, ownerPhone: v })}
              placeholder="(11) 9 9999-9999"
              leftIcon="phone-android"
              keyboardType="phone-pad"
            />

            <Button
              label={saving ? 'Salvando...' : 'Salvar alterações'}
              onPress={handleSave}
              loading={saving}
              style={styles.saveBtn}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Category Picker Modal ── */}
      <Modal visible={catPickerVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setCatPickerVisible(false)}>
        <View style={styles.catModalContainer}>
          <View style={styles.catModalHeader}>
            <Text style={styles.catModalTitle}>Categoria do restaurante</Text>
            <Pressable onPress={() => setCatPickerVisible(false)} style={styles.modalClose}>
              <MaterialIcons name="close" size={22} color={C.text} />
            </Pressable>
          </View>
          <FlatList
            data={CATEGORIES}
            keyExtractor={(item) => item}
            contentContainerStyle={{ padding: 16 }}
            renderItem={({ item }) => {
              const selected = form.category === item;
              return (
                <Pressable
                  style={[styles.catOption, selected && styles.catOptionSelected]}
                  onPress={() => {
                    setForm({ ...form, category: item });
                    setCatPickerVisible(false);
                  }}
                >
                  <Text style={[styles.catOptionText, selected && styles.catOptionTextSelected]}>{item}</Text>
                  {selected ? <MaterialIcons name="check" size={20} color={C.primary} /> : null}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </ScrollView>
  );
}

function InfoRow({ icon, label, value }: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <MaterialIcons name={icon} size={17} color={C.primary} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  // Hero
  hero: {
    alignItems: 'center',
    paddingBottom: 28,
    paddingHorizontal: 24,
    paddingTop: 28,
    overflow: 'hidden',
    minHeight: 200,
  },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.42)' },
  heroName: { fontSize: 28, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5, textAlign: 'center' },
  heroCategory: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 3, fontWeight: '500', letterSpacing: 0.5 },
  heroBadgeRow: { flexDirection: 'row', gap: 10, marginTop: 14, alignItems: 'center' },
  heroPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5,
  },
  heroPillDot: { width: 7, height: 7, borderRadius: 4 },
  heroPillText: { fontSize: 12, fontWeight: '700' },

  // Toggle
  toggleCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: C.bg, marginHorizontal: Spacing.lg, marginTop: 20,
    borderRadius: Radius.lg, padding: Spacing.md,
    borderWidth: 1, borderColor: C.border, ...Shadow.sm,
  },
  toggleLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  toggleIcon: { width: 44, height: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  toggleTitle: { fontSize: FontSize.md, fontWeight: '700', color: C.text },
  toggleSubtitle: { fontSize: FontSize.xs, color: C.textSecondary, marginTop: 2 },

  // Sections
  section: { marginTop: 20, paddingHorizontal: Spacing.lg },
  sectionTitle: { fontSize: 11, fontWeight: '700', color: C.textMuted, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 8 },
  infoCard: {
    backgroundColor: C.bg, borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, borderColor: C.border, ...Shadow.sm,
  },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 8 },
  infoLabel: { color: C.textSecondary, fontSize: FontSize.sm, minWidth: 90, fontWeight: '500' },
  infoValue: { color: C.text, fontSize: FontSize.sm, flex: 1, textAlign: 'right', fontWeight: '500' },
  divider: { height: 1, backgroundColor: C.border },

  // Actions
  actions: { paddingHorizontal: Spacing.lg, marginTop: 24, marginBottom: 8 },

  // Modal
  modalContainer: { flex: 1, backgroundColor: C.bg },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: Spacing.lg, paddingTop: 20, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: C.text, letterSpacing: -0.3 },
  modalSubtitle: { fontSize: 12, color: C.textMuted, marginTop: 2 },
  modalClose: { padding: 6, borderRadius: 20, backgroundColor: C.surface },
  modalContent: { flex: 1, padding: Spacing.lg },
  saveBtn: { marginTop: 8, marginBottom: Spacing.xl },

  // Field sections
  fieldSection: {
    fontSize: 11, fontWeight: '700', color: C.textMuted,
    letterSpacing: 1.2, textTransform: 'uppercase',
    marginBottom: 12, marginTop: 4,
  },
  fieldWrap: { marginBottom: 14 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: C.textSecondary, marginBottom: 6 },

  // Category selector
  catSelector: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: C.surface, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: C.border,
    paddingHorizontal: 14, paddingVertical: 13,
  },
  catSelectorText: { flex: 1, fontSize: FontSize.md, color: C.text, fontWeight: '500' },
  catSelectorPlaceholder: { color: C.textMuted, fontWeight: '400' },

  // Read-only field
  readonlyField: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: C.surface, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: C.border,
    paddingHorizontal: 14, paddingVertical: 13,
  },
  readonlyText: { flex: 1, fontSize: FontSize.md, color: C.textSecondary, fontWeight: '500' },

  // Category picker modal
  catModalContainer: { flex: 1, backgroundColor: C.bg },
  catModalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: Spacing.lg, paddingTop: 20, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  catModalTitle: { fontSize: 20, fontWeight: '800', color: C.text },
  catOption: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 16, paddingHorizontal: 14,
    borderRadius: Radius.md, marginBottom: 6,
    backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.border,
  },
  catOptionSelected: { borderColor: C.primary, backgroundColor: C.primary + '10' },
  catOptionText: { fontSize: FontSize.md, color: C.text, fontWeight: '500' },
  catOptionTextSelected: { color: C.primary, fontWeight: '700' },

  // CEP
  cepRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cepStatus: {
    marginTop: 18, width: 36, height: 44,
    alignItems: 'center', justifyContent: 'center',
  },
  addressBubble: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: C.primary + '12',
    borderRadius: Radius.md, padding: 12,
    marginBottom: 14, borderWidth: 1, borderColor: C.primary + '30',
  },
  addressBubbleText: { flex: 1, color: C.primary, fontSize: FontSize.sm, lineHeight: 20, fontWeight: '500' },
});
