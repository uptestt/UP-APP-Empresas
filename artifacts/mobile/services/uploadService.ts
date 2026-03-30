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
    exif: false,
  });

  if (result.canceled || !result.assets?.[0]) {
    return { url: null, error: null, cancelled: true };
  }

  const asset = result.assets[0];
  const uri = asset.uri;

  // quality < 1 makes iOS convert HEIC → JPEG automatically
  // Always store as JPEG for universal compatibility
  const mimeType = 'image/jpeg';
  const ext = 'jpg';
  const fileName = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;

  try {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) return { url: null, error: 'Não autenticado' };

    // Use FormData with raw URI — correct approach for React Native
    // avoids fetch(file:// uri) → blob which silently fails on iOS
    const formData = new FormData();
    formData.append('file', {
      uri,
      name: `photo.${ext}`,
      type: mimeType,
    } as unknown as Blob);

    const uploadUrl = `https://kvxdegmegjiouizxqkuq.supabase.co/storage/v1/object/${BUCKET}/${fileName}`;

    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'x-upsert': 'true',
      },
      body: formData,
    });

    if (!res.ok) {
      const text = await res.text();
      return { url: null, error: `Erro ao enviar imagem: ${text}` };
    }

    const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
    return { url: publicUrl, error: null };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Erro ao enviar imagem';
    return { url: null, error: msg };
  }
}
