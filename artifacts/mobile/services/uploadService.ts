import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { supabase } from './supabase';

const BUCKET = 'restaurant-media';

export async function pickAndUploadImage(
  folder: string
): Promise<{ url: string | null; error: string | null; cancelled?: boolean }> {
  if (Platform.OS !== 'web') {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      return { url: null, error: 'Permissão para acessar fotos negada' };
    }
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    quality: 0.8,
  });

  if (result.canceled || !result.assets?.[0]) {
    return { url: null, error: null, cancelled: true };
  }

  const asset = result.assets[0];
  const uri = asset.uri;
  const mimeType = asset.mimeType || 'image/jpeg';
  const ext = mimeType.split('/')[1] || 'jpg';
  const fileName = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;

  try {
    const response = await fetch(uri);
    const blob = await response.blob();

    const { data, error } = await supabase.storage
      .from(BUCKET)
      .upload(fileName, blob, { contentType: mimeType, upsert: true });

    if (error) return { url: null, error: error.message };

    const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(data.path);
    return { url: publicUrl, error: null };
  } catch (e: any) {
    return { url: null, error: e.message || 'Erro ao enviar imagem' };
  }
}
