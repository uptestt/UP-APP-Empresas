import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useStories } from '../../hooks/useStories';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ImageUploader } from '../../components/ui/ImageUploader';
import { Story } from '../../services/storiesService';
import { Spacing, FontSize, FontWeight, Radius, Shadow } from '../../constants/theme';
import { drawerMenuRef } from '../../components/ui/drawerMenuRef';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - Spacing.md * 2 - Spacing.sm) / 2;

const C = {
  bg: '#FFFFFF',
  surface: '#F5F5F5',
  border: '#E8E8E8',
  text: '#1A1A1A',
  textSecondary: '#666666',
  textMuted: '#AAAAAA',
  primary: '#E8581A',
  error: '#EF4444',
};

export default function StoriesScreen() {
  const insets = useSafeAreaInsets();
  const { restaurant } = useAuth();
  const { stories, loading, refresh, addStory, removeStory } = useStories(restaurant?.id);

  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState({ title: '', image_url: '', expires_hours: '24' });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!form.image_url) {
      Alert.alert('Atenção', 'Selecione uma imagem para o story');
      return;
    }
    if (!restaurant) return;
    setSaving(true);

    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + parseInt(form.expires_hours || '24', 10));

    await addStory({
      restaurant_id: restaurant.id,
      image_url: form.image_url.trim(),
      title: form.title.trim() || undefined,
      expires_at: expiresAt.toISOString(),
    });

    setSaving(false);
    setModalVisible(false);
    setForm({ title: '', image_url: '', expires_hours: '24' });
  };

  const handleDelete = (story: Story) => {
    Alert.alert(
      'Excluir Story',
      'Deseja remover este story?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => removeStory(story.id) },
      ]
    );
  };

  const isExpired = (story: Story) => {
    if (!story.expires_at) return false;
    return new Date(story.expires_at) < new Date();
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => drawerMenuRef.current?.open()} hitSlop={8} style={styles.hamburgerBtn}>
          <MaterialIcons name="menu" size={26} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Stories</Text>
          <Text style={styles.subtitle}>Promoções e destaques</Text>
        </View>
        <Pressable onPress={() => setModalVisible(true)} style={styles.addBtn}>
          <MaterialIcons name="add" size={24} color="#FFFFFF" />
        </Pressable>
      </View>

      <FlatList
        data={stories}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={[styles.storyCard, isExpired(item) && styles.expiredCard]}>
            <Image source={{ uri: item.image_url }} style={styles.storyImage} contentFit="cover" />
            <View style={styles.storyOverlay}>
              {isExpired(item) ? (
                <View style={styles.expiredBadge}>
                  <Text style={styles.expiredText}>Expirado</Text>
                </View>
              ) : null}
              {item.title ? (
                <Text style={styles.storyTitle} numberOfLines={2}>{item.title}</Text>
              ) : null}
              {item.expires_at ? (
                <Text style={styles.storyExpiry}>
                  {isExpired(item) ? 'Expirou' : 'Expira'} {new Date(item.expires_at).toLocaleDateString('pt-BR')}
                </Text>
              ) : null}
            </View>
            <Pressable onPress={() => handleDelete(item)} style={styles.deleteBtn}>
              <MaterialIcons name="close" size={14} color="#FFFFFF" />
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <MaterialIcons name="auto-stories" size={56} color={C.textMuted} />
              <Text style={styles.emptyTitle}>Nenhum story publicado</Text>
              <Text style={styles.emptyText}>Crie stories para promover ofertas especiais</Text>
              <Button label="Criar story" onPress={() => setModalVisible(true)} style={styles.emptyBtn} />
            </View>
          ) : null
        }
      />

      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Novo Story</Text>
            <Pressable onPress={() => setModalVisible(false)}>
              <MaterialIcons name="close" size={24} color={C.text} />
            </Pressable>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            <ImageUploader
              label="Imagem do story *"
              value={form.image_url}
              folder="stories"
              onUpload={(url) => setForm({ ...form, image_url: url })}
              height={220}
              placeholder="Toque para selecionar imagem"
            />
            <Input
              label="Título (opcional)"
              value={form.title}
              onChangeText={(v) => setForm({ ...form, title: v })}
              placeholder="Ex: 50% de desconto hoje!"
              leftIcon="title"
            />
            <Input
              label="Duração (horas)"
              value={form.expires_hours}
              onChangeText={(v) => setForm({ ...form, expires_hours: v })}
              keyboardType="number-pad"
              placeholder="24"
              leftIcon="schedule"
            />

            <Button
              label={saving ? 'Publicando...' : 'Publicar story'}
              onPress={handleSave}
              loading={saving}
              style={styles.saveBtn}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },
  hamburgerBtn: {
    width: 40, height: 40, alignItems: 'center', justifyContent: 'center',
    borderRadius: 10, backgroundColor: C.surface,
  },
  title: { color: C.text, fontSize: FontSize.xxl, fontWeight: FontWeight.bold },
  subtitle: { color: C.textSecondary, fontSize: FontSize.sm, marginTop: 2 },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.lg,
  },
  list: { padding: Spacing.md, paddingBottom: Spacing.xl },
  row: { gap: Spacing.sm, marginBottom: Spacing.sm },
  storyCard: {
    width: CARD_WIDTH,
    height: CARD_WIDTH * 1.5,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: C.surface,
  },
  expiredCard: { opacity: 0.5 },
  storyImage: { width: '100%', height: '100%' },
  storyOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  expiredBadge: {
    backgroundColor: C.error,
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  expiredText: { color: '#FFFFFF', fontSize: 10, fontWeight: FontWeight.bold },
  storyTitle: { color: '#FFFFFF', fontSize: FontSize.xs, fontWeight: FontWeight.semibold },
  storyExpiry: { color: 'rgba(255,255,255,0.75)', fontSize: 10, marginTop: 2 },
  deleteBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyTitle: { color: C.textSecondary, fontSize: FontSize.lg, fontWeight: FontWeight.semibold, marginTop: Spacing.md },
  emptyText: { color: C.textMuted, fontSize: FontSize.sm, marginTop: 4, textAlign: 'center' },
  emptyBtn: { marginTop: Spacing.xl, minWidth: 200 },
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
