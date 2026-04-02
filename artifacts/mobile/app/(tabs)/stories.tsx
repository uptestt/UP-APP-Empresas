import React, { useState, useRef } from 'react';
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
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useStories } from '../../hooks/useStories';
import { Button } from '../../components/ui/Button';
import { ImageUploader } from '../../components/ui/ImageUploader';
import { Story } from '../../services/storiesService';
import { pickAndUploadVideo } from '../../services/uploadService';
import { Spacing, FontSize, FontWeight, Radius, Shadow } from '../../constants/theme';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - Spacing.md * 2 - Spacing.sm) / 2;
const MAX_VIDEO_SEC = 60;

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

// ── Inline video card ──────────────────────────────────
function VideoCard({ uri, style }: { uri: string; style?: any }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={[{ width: '100%', height: '100%' }, style]}
      contentFit="cover"
      nativeControls={false}
    />
  );
}

// ── Duration picker ────────────────────────────────────
const DURATION_OPTIONS = [
  { label: '6h', hours: 6 },
  { label: '12h', hours: 12 },
  { label: '24h', hours: 24 },
  { label: '48h', hours: 48 },
  { label: '7 dias', hours: 168 },
];

export default function StoriesScreen() {
  const insets = useSafeAreaInsets();
  const { restaurant } = useAuth();
  const { stories, loading, refresh, addStory, removeStory } = useStories(restaurant?.id);

  const [modalVisible, setModalVisible] = useState(false);
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [form, setForm] = useState({
    title: '',
    image_url: '',
    video_url: '',
    expires_hours: 24,
    duration_sec: null as number | null,
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const resetForm = () => {
    setForm({ title: '', image_url: '', video_url: '', expires_hours: 24, duration_sec: null });
    setMediaType('image');
    setUploadError('');
  };

  const handlePickVideo = async () => {
    setUploadError('');
    setUploading(true);
    const result = await pickAndUploadVideo('stories');
    setUploading(false);
    if (result.cancelled) return;
    if (result.error) {
      setUploadError(result.error);
      return;
    }
    if (result.url) {
      setForm((prev) => ({
        ...prev,
        video_url: result.url!,
        duration_sec: result.duration,
      }));
    }
  };

  const handleSave = async () => {
    if (mediaType === 'image' && !form.image_url) {
      Alert.alert('Atenção', 'Selecione uma imagem para o story');
      return;
    }
    if (mediaType === 'video' && !form.video_url) {
      Alert.alert('Atenção', 'Selecione um vídeo para o story');
      return;
    }
    if (!restaurant) return;

    setSaving(true);
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + form.expires_hours);

    await addStory({
      restaurant_id: restaurant.id,
      image_url: mediaType === 'image' ? form.image_url : '',
      video_url: mediaType === 'video' ? form.video_url : null,
      media_type: mediaType,
      duration_sec: form.duration_sec,
      title: form.title.trim() || undefined,
      expires_at: expiresAt.toISOString(),
    });

    setSaving(false);
    setModalVisible(false);
    resetForm();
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

  const isVideo = (story: Story) =>
    story.media_type === 'video' || !!story.video_url;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* ── Orange header ── */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Stories</Text>
          <Text style={styles.subtitle}>
            {stories.length} publicado{stories.length !== 1 ? 's' : ''}
          </Text>
        </View>
        <Pressable onPress={() => setModalVisible(true)} style={styles.addBtn}>
          <MaterialIcons name="add" size={22} color={C.primary} />
          <Text style={styles.addBtnText}>Novo</Text>
        </Pressable>
      </View>

      <FlatList
        data={stories}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshing={loading}
        onRefresh={refresh}
        renderItem={({ item }) => (
          <View style={[styles.storyCard, isExpired(item) && styles.expiredCard]}>
            {isVideo(item) && item.video_url ? (
              <VideoCard uri={item.video_url} />
            ) : item.image_url ? (
              <Image source={{ uri: item.image_url }} style={styles.storyImage} contentFit="cover" />
            ) : (
              <View style={[styles.storyImage, styles.storyPlaceholder]}>
                <MaterialIcons name="broken-image" size={32} color={C.textMuted} />
              </View>
            )}

            {/* Overlay */}
            <View style={styles.storyOverlay}>
              {isVideo(item) && (
                <View style={styles.mediaBadge}>
                  <MaterialIcons name="videocam" size={11} color="#FFF" />
                  {item.duration_sec ? (
                    <Text style={styles.mediaBadgeText}>{item.duration_sec}s</Text>
                  ) : null}
                </View>
              )}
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
              <Text style={styles.emptyText}>
                Crie stories com fotos ou vídeos de até {MAX_VIDEO_SEC} segundos
              </Text>
              <Button label="Criar story" onPress={() => setModalVisible(true)} style={styles.emptyBtn} />
            </View>
          ) : null
        }
      />

      {/* ── New story modal ── */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => { setModalVisible(false); resetForm(); }}>
        <KeyboardAvoidingView style={styles.modalContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Novo Story</Text>
            <Pressable onPress={() => { setModalVisible(false); resetForm(); }} style={styles.modalCloseBtn}>
              <MaterialIcons name="close" size={22} color={C.text} />
            </Pressable>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

            {/* Media type selector */}
            <Text style={styles.fieldLabel}>Tipo de mídia</Text>
            <View style={styles.mediaTypePicker}>
              <Pressable
                style={[styles.mediaTypeBtn, mediaType === 'image' && styles.mediaTypeBtnActive]}
                onPress={() => setMediaType('image')}
              >
                <MaterialIcons name="image" size={20} color={mediaType === 'image' ? '#FFF' : C.textSecondary} />
                <Text style={[styles.mediaTypeBtnText, mediaType === 'image' && styles.mediaTypeBtnTextActive]}>Foto</Text>
              </Pressable>
              <Pressable
                style={[styles.mediaTypeBtn, mediaType === 'video' && styles.mediaTypeBtnActive]}
                onPress={() => setMediaType('video')}
              >
                <MaterialIcons name="videocam" size={20} color={mediaType === 'video' ? '#FFF' : C.textSecondary} />
                <Text style={[styles.mediaTypeBtnText, mediaType === 'video' && styles.mediaTypeBtnTextActive]}>Vídeo</Text>
              </Pressable>
            </View>

            {/* Image or video picker */}
            {mediaType === 'image' ? (
              <ImageUploader
                label="Foto do story *"
                value={form.image_url}
                folder="stories"
                onUpload={(url) => setForm((prev) => ({ ...prev, image_url: url }))}
                height={220}
                placeholder="Toque para selecionar da galeria"
              />
            ) : (
              <View style={styles.videoPicker}>
                <Pressable
                  style={[styles.videoPickerBtn, uploading && { opacity: 0.6 }]}
                  onPress={handlePickVideo}
                  disabled={uploading}
                >
                  {form.video_url ? (
                    <VideoCard uri={form.video_url} />
                  ) : (
                    <View style={styles.videoPickerEmpty}>
                      <MaterialIcons name="video-library" size={40} color={C.textMuted} />
                      <Text style={styles.videoPickerText}>
                        Selecionar da galeria
                      </Text>
                      <Text style={styles.videoPickerHint}>
                        Máximo {MAX_VIDEO_SEC} segundos
                      </Text>
                    </View>
                  )}
                  {uploading && (
                    <View style={styles.videoOverlay}>
                      <ActivityIndicator color="#FFF" size="large" />
                      <Text style={styles.videoOverlayText}>Enviando vídeo…</Text>
                    </View>
                  )}
                  {form.video_url && !uploading && (
                    <View style={styles.videoEditBadge}>
                      <MaterialIcons name="edit" size={14} color="#FFF" />
                      <Text style={styles.videoEditText}>Trocar vídeo</Text>
                    </View>
                  )}
                </Pressable>
                {form.duration_sec ? (
                  <View style={styles.durationRow}>
                    <MaterialIcons name="timer" size={15} color={C.primary} />
                    <Text style={styles.durationText}>{form.duration_sec}s de duração</Text>
                  </View>
                ) : null}
                {uploadError ? (
                  <Text style={styles.uploadError}>{uploadError}</Text>
                ) : null}
              </View>
            )}

            {/* Title */}
            <Text style={styles.fieldLabel}>Título (opcional)</Text>
            <TextInput
              style={styles.titleInput}
              value={form.title}
              onChangeText={(v) => setForm((prev) => ({ ...prev, title: v }))}
              placeholder="Ex: 50% de desconto hoje!"
              placeholderTextColor={C.textMuted}
              maxLength={60}
            />

            {/* Duration */}
            <Text style={styles.fieldLabel}>Expirar em</Text>
            <View style={styles.durationPicker}>
              {DURATION_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.hours}
                  style={[styles.durationChip, form.expires_hours === opt.hours && styles.durationChipActive]}
                  onPress={() => setForm((prev) => ({ ...prev, expires_hours: opt.hours }))}
                >
                  <Text style={[styles.durationChipText, form.expires_hours === opt.hours && styles.durationChipTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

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

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    backgroundColor: C.primary,
    gap: 12,
  },
  title: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 1, fontWeight: '500' },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#FFFFFF', borderRadius: Radius.full,
    paddingHorizontal: Spacing.md, paddingVertical: 7,
  },
  addBtnText: { color: C.primary, fontSize: FontSize.sm, fontWeight: FontWeight.bold },

  // Grid
  list: { padding: Spacing.md, paddingBottom: Spacing.xl },
  row: { gap: Spacing.sm, marginBottom: Spacing.sm },

  // Story card
  storyCard: {
    width: CARD_WIDTH,
    height: CARD_WIDTH * 1.6,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: C.surface,
  },
  expiredCard: { opacity: 0.5 },
  storyImage: { width: '100%', height: '100%' },
  storyPlaceholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  storyOverlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: Spacing.sm, backgroundColor: 'rgba(0,0,0,0.55)', gap: 3,
  },
  mediaBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 4,
    paddingHorizontal: 5, paddingVertical: 2,
    alignSelf: 'flex-start', marginBottom: 2,
  },
  mediaBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  expiredBadge: {
    backgroundColor: C.error, borderRadius: Radius.sm,
    paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start',
  },
  expiredText: { color: '#FFFFFF', fontSize: 10, fontWeight: FontWeight.bold },
  storyTitle: { color: '#FFFFFF', fontSize: FontSize.xs, fontWeight: FontWeight.semibold },
  storyExpiry: { color: 'rgba(255,255,255,0.75)', fontSize: 10 },
  deleteBtn: {
    position: 'absolute', top: 8, right: 8,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center', justifyContent: 'center',
  },

  // Empty state
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyTitle: { color: C.textSecondary, fontSize: FontSize.lg, fontWeight: FontWeight.semibold, marginTop: Spacing.md },
  emptyText: { color: C.textMuted, fontSize: FontSize.sm, marginTop: 4, textAlign: 'center', paddingHorizontal: 32 },
  emptyBtn: { marginTop: Spacing.xl, minWidth: 200 },

  // Modal
  modalContainer: { flex: 1, backgroundColor: C.bg },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: Spacing.lg, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  modalTitle: { color: C.text, fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  modalCloseBtn: { padding: 6, borderRadius: 20, backgroundColor: C.surface },
  modalContent: { padding: Spacing.lg },

  // Field label
  fieldLabel: {
    fontSize: 12, fontWeight: '700', color: C.textSecondary,
    letterSpacing: 0.5, textTransform: 'uppercase',
    marginBottom: 10, marginTop: 4,
  },

  // Media type picker
  mediaTypePicker: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  mediaTypeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    paddingVertical: 13, borderRadius: Radius.md,
    backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.border,
  },
  mediaTypeBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
  mediaTypeBtnText: { color: C.textSecondary, fontSize: FontSize.md, fontWeight: '600' },
  mediaTypeBtnTextActive: { color: '#FFFFFF' },

  // Video picker
  videoPicker: { marginBottom: 16 },
  videoPickerBtn: {
    height: 240, borderRadius: Radius.lg,
    overflow: 'hidden', backgroundColor: C.surface,
    borderWidth: 1.5, borderColor: C.border,
    borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center',
  },
  videoPickerEmpty: { alignItems: 'center', gap: 8 },
  videoPickerText: { color: C.textSecondary, fontSize: FontSize.md, fontWeight: '600' },
  videoPickerHint: { color: C.textMuted, fontSize: FontSize.xs },
  videoOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  videoOverlayText: { color: '#FFF', fontSize: FontSize.sm, fontWeight: '600' },
  videoEditBadge: {
    position: 'absolute', bottom: 10, right: 10,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  videoEditText: { color: '#FFF', fontSize: 12, fontWeight: '500' },
  durationRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  durationText: { color: C.primary, fontSize: FontSize.sm, fontWeight: '600' },
  uploadError: { color: C.error, fontSize: FontSize.sm, marginTop: 6 },

  // Title input
  titleInput: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: 12,
    fontSize: FontSize.md, color: C.text, backgroundColor: C.surface,
    marginBottom: 16,
  },

  // Duration chips
  durationPicker: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  durationChip: {
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: Radius.full, backgroundColor: C.surface,
    borderWidth: 1.5, borderColor: C.border,
  },
  durationChipActive: { backgroundColor: C.primary, borderColor: C.primary },
  durationChipText: { color: C.textSecondary, fontSize: FontSize.sm, fontWeight: '600' },
  durationChipTextActive: { color: '#FFFFFF', fontWeight: '700' },

  saveBtn: { marginTop: 4, marginBottom: Spacing.xl },
});
