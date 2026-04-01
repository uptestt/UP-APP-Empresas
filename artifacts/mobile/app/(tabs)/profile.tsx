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
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { updateRestaurant, toggleRestaurantOpen } from '../../services/restaurantService';
import { signOut } from '../../services/authService';
import { ImageUploader } from '../../components/ui/ImageUploader';
import { drawerMenuRef } from '../../components/ui/drawerMenuRef';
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

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, restaurant, refreshRestaurant } = useAuth();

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
    if (Platform.OS === 'web') {
      if (window.confirm('Deseja sair da sua conta?')) {
        await signOut();
      }
    } else {
      Alert.alert('Sair', 'Deseja sair da sua conta?', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Sair', style: 'destructive', onPress: async () => await signOut() },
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

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: insets.top }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Banner */}
      <View style={styles.bannerContainer}>
        {restaurant?.banner_url ? (
          <Image source={{ uri: restaurant.banner_url }} style={styles.banner} contentFit="cover" />
        ) : (
          <View style={styles.bannerPlaceholder}>
            <MaterialIcons name="store" size={48} color={C.textMuted} />
          </View>
        )}
        <View style={styles.bannerOverlay} />
        <View style={styles.bannerContent}>
          <Badge variant={restaurant?.status === 'approved' ? 'approved' : 'pending'} />
          <Pressable onPress={() => drawerMenuRef.current?.open()} style={styles.hamburgerBtn} hitSlop={8}>
            <MaterialIcons name="menu" size={26} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* Open/Close Toggle */}
      <View style={styles.toggleCard}>
        <View style={styles.toggleLeft}>
          <View style={[styles.toggleIcon, { backgroundColor: restaurant?.is_open ? '#DCFCE7' : '#FEE2E2' }]}>
            <MaterialIcons
              name="storefront"
              size={24}
              color={restaurant?.is_open ? C.success : C.error}
            />
          </View>
          <View>
            <Text style={styles.toggleTitle}>
              {restaurant?.is_open ? 'Restaurante Aberto' : 'Restaurante Fechado'}
            </Text>
            <Text style={styles.toggleSubtitle}>
              {restaurant?.is_open ? 'Aceitando pedidos' : 'Não aceitando pedidos'}
            </Text>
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

      {/* Info */}
      <View style={styles.infoCard}>
        <InfoRow icon="person" label="Responsável" value={profile?.name || '-'} />
        <View style={styles.divider} />
        <InfoRow icon="email" label="Email" value={profile?.email || '-'} />
        {restaurant?.address ? (
          <>
            <View style={styles.divider} />
            <InfoRow icon="location-on" label="Endereço" value={restaurant.address} />
          </>
        ) : null}
        {restaurant?.description ? (
          <>
            <View style={styles.divider} />
            <InfoRow icon="info-outline" label="Sobre" value={restaurant.description} />
          </>
        ) : null}
      </View>

      {/* Actions */}
      <Button label="Editar restaurante" onPress={openEdit} variant="outline" style={styles.actionBtn} />
      <Button label="Sair da conta" onPress={handleLogout} variant="danger" style={styles.actionBtn} />

      {/* Edit Modal */}
      <Modal visible={editModalVisible} animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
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

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <MaterialIcons name={icon} size={18} color={C.textMuted} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  content: { paddingBottom: Spacing.xl },
  bannerContainer: { height: 180, position: 'relative' },
  banner: { width: '100%', height: '100%' },
  bannerPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  bannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  bannerContent: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.lg,
    right: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hamburgerBtn: {
    width: 38, height: 38, alignItems: 'center', justifyContent: 'center',
    borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.35)',
  },
  restaurantName: { color: '#FFFFFF', fontSize: FontSize.xxl, fontWeight: FontWeight.bold, flex: 1, marginRight: 8 },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.bg,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: C.border,
    ...Shadow.sm,
  },
  toggleLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, flex: 1 },
  toggleIcon: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleTitle: { color: C.text, fontSize: FontSize.md, fontWeight: FontWeight.semibold },
  toggleSubtitle: { color: C.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
  infoCard: {
    backgroundColor: C.bg,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: C.border,
    ...Shadow.sm,
  },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, paddingVertical: 6 },
  infoLabel: { color: C.textSecondary, fontSize: FontSize.sm, minWidth: 90 },
  infoValue: { color: C.text, fontSize: FontSize.sm, flex: 1, textAlign: 'right' },
  divider: { height: 1, backgroundColor: C.border, marginVertical: 2 },
  actionBtn: { marginHorizontal: Spacing.lg, marginTop: Spacing.sm },
  modalContainer: { flex: 1, backgroundColor: C.bg },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  modalTitle: { color: C.text, fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  modalContent: { padding: Spacing.lg },
  saveBtn: { marginTop: Spacing.sm },
});
