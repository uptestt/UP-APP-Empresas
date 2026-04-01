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
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { updateRestaurant, toggleRestaurantOpen } from '../../services/restaurantService';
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

function initials(name?: string) {
  if (!name) return '?';
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, restaurant, refreshRestaurant, session } = useAuth();

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [form, setForm] = useState({
    name: restaurant?.name || '',
    description: restaurant?.description || '',
    banner_url: restaurant?.banner_url || '',
  });
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);

  const handleToggleOpen = async () => {
    if (!restaurant) return;
    setToggling(true);
    await toggleRestaurantOpen(restaurant.id, !restaurant.is_open);
    await refreshRestaurant();
    setToggling(false);
  };

  const handleSaveProfile = async () => {
    if (!restaurant) return;
    setSaving(true);
    const { error } = await updateRestaurant(restaurant.id, {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      banner_url: form.banner_url.trim() || undefined,
    });
    setSaving(false);
    if (error) {
      Alert.alert('Erro', 'Não foi possível salvar as alterações');
    } else {
      await refreshRestaurant();
      setEditModalVisible(false);
    }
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

  const openEdit = () => {
    setForm({
      name: restaurant?.name || '',
      description: restaurant?.description || '',
      banner_url: restaurant?.banner_url || '',
    });
    setEditModalVisible(true);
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

        {/* Avatar */}
        <View style={styles.avatarWrap}>
          {restaurant?.banner_url ? (
            <Image source={{ uri: restaurant.banner_url }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarInitials}>{initials(restaurant?.name)}</Text>
            </View>
          )}
          <View style={[styles.avatarStatus, { backgroundColor: restaurant?.is_open ? C.success : C.error }]} />
        </View>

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
          <InfoRow icon="restaurant" label="Nome" value={restaurant?.name || '—'} />
          {restaurant?.category ? (
            <>
              <View style={styles.divider} />
              <InfoRow icon="category" label="Categoria" value={restaurant.category} />
            </>
          ) : null}
          {restaurant?.description ? (
            <>
              <View style={styles.divider} />
              <InfoRow icon="info-outline" label="Descrição" value={restaurant.description} />
            </>
          ) : null}
          {restaurant?.address ? (
            <>
              <View style={styles.divider} />
              <InfoRow icon="location-on" label="Endereço" value={restaurant.address} />
            </>
          ) : null}
          {restaurant?.phone ? (
            <>
              <View style={styles.divider} />
              <InfoRow icon="phone" label="Telefone" value={restaurant.phone} />
            </>
          ) : null}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dados da conta</Text>
        <View style={styles.infoCard}>
          <InfoRow icon="person" label="Responsável" value={profile?.name || '—'} />
          <View style={styles.divider} />
          <InfoRow icon="email" label="Email" value={profile?.email || '—'} />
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
        <Button label="Editar restaurante" onPress={openEdit} variant="outline" />
        <Button label="Sair da conta" onPress={handleLogout} variant="danger" style={{ marginTop: 8 }} />
      </View>

      {/* ── Edit Modal ── */}
      <Modal visible={editModalVisible} animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView style={styles.modalContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Editar Restaurante</Text>
            <Pressable onPress={() => setEditModalVisible(false)}>
              <MaterialIcons name="close" size={24} color={C.text} />
            </Pressable>
          </View>
          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            <Input
              label="Nome do restaurante"
              value={form.name}
              onChangeText={(v) => setForm({ ...form, name: v })}
              placeholder="Nome do restaurante"
              leftIcon="restaurant"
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
              height={140}
              placeholder="Toque para adicionar banner"
            />
            <Button
              label={saving ? 'Salvando...' : 'Salvar alterações'}
              onPress={handleSaveProfile}
              loading={saving}
              style={styles.saveBtn}
            />
          </ScrollView>
        </KeyboardAvoidingView>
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
    overflow: 'hidden',
    minHeight: 260,
  },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.42)' },
  avatarWrap: { position: 'relative', marginBottom: 12 },
  avatar: { width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: '#FFFFFF' },
  avatarFallback: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: 'rgba(255,255,255,0.6)',
  },
  avatarInitials: { fontSize: 30, fontWeight: '800', color: '#FFFFFF' },
  avatarStatus: {
    position: 'absolute', bottom: 2, right: 2,
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 3, borderColor: '#FFFFFF',
  },
  heroName: { fontSize: 24, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5, textAlign: 'center' },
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
  sectionTitle: { fontSize: 12, fontWeight: '700', color: C.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  infoCard: {
    backgroundColor: C.bg, borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, borderColor: C.border, ...Shadow.sm,
  },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 8 },
  infoLabel: { color: C.textSecondary, fontSize: FontSize.sm, minWidth: 90, fontWeight: '500' },
  infoValue: { color: C.text, fontSize: FontSize.sm, flex: 1, textAlign: 'right', fontWeight: '500' },
  divider: { height: 1, backgroundColor: C.border },

  // Actions
  actions: { paddingHorizontal: Spacing.lg, marginTop: 24, marginBottom: 16 },

  // Modal
  modalContainer: { flex: 1, backgroundColor: C.bg },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: Spacing.lg, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  modalTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: C.text },
  modalContent: { padding: Spacing.lg },
  saveBtn: { marginBottom: Spacing.xl },
});
