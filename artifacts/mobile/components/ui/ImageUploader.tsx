import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { pickAndUploadImage } from '../../services/uploadService';

interface Props {
  label?: string;
  value?: string | null;
  folder: string;
  onUpload: (url: string) => void;
  height?: number;
  placeholder?: string;
}

export function ImageUploader({ label, value, folder, onUpload, height = 180, placeholder = 'Toque para selecionar imagem' }: Props) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handlePress = async () => {
    setError('');
    setUploading(true);
    const { url, error: err, cancelled } = await pickAndUploadImage(folder);
    setUploading(false);
    if (cancelled) return;
    if (err) {
      setError(err);
    } else if (url) {
      onUpload(url);
    }
  };

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable onPress={handlePress} style={[styles.picker, { height }]} disabled={uploading}>
        {value ? (
          <Image source={{ uri: value }} style={styles.image} contentFit="cover" />
        ) : (
          <View style={styles.placeholder}>
            <MaterialIcons name="add-photo-alternate" size={36} color="#AAAAAA" />
            <Text style={styles.placeholderText}>{placeholder}</Text>
          </View>
        )}
        {uploading && (
          <View style={styles.overlay}>
            <ActivityIndicator color="#FFFFFF" size="large" />
            <Text style={styles.uploadingText}>Enviando...</Text>
          </View>
        )}
        {value && !uploading && (
          <View style={styles.editBadge}>
            <MaterialIcons name="edit" size={14} color="#FFFFFF" />
            <Text style={styles.editText}>Alterar</Text>
          </View>
        )}
      </Pressable>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  label: { fontSize: 14, color: '#1A1A1A', fontWeight: '500', marginBottom: 6 },
  picker: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E8E8E8',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  placeholder: { alignItems: 'center', gap: 8 },
  placeholderText: { color: '#AAAAAA', fontSize: 13 },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  uploadingText: { color: '#FFFFFF', fontSize: 13, fontWeight: '500' },
  editBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 4,
  },
  editText: { color: '#FFFFFF', fontSize: 12 },
  errorText: { color: '#EF4444', fontSize: 12, marginTop: 4 },
});
