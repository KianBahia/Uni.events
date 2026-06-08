// Mirrors ImageUploadField.kt — pressable upload area with preview and loading state
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { light, brand, typeScale, spacing } from '../theme';

interface ImageUploadFieldProps {
  label: string;
  /** Already-uploaded remote URL (from DB) */
  imageUrl: string | null;
  /** Locally picked URI — shown as preview before/during upload */
  localUri: string | null;
  onPick: () => void;
  isUploading: boolean;
}

export default function ImageUploadField({
  label,
  imageUrl,
  localUri,
  onPick,
  isUploading,
}: ImageUploadFieldProps) {
  const preview = localUri ?? imageUrl;

  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={onPick}
        style={({ pressed }) => [styles.container, pressed && { opacity: 0.8 }]}
      >
        {preview ? (
          <Image source={{ uri: preview }} style={styles.preview} contentFit="cover" />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name="camera-outline" size={32} color={light.onSurfaceVariant} />
            <Text style={styles.hint}>Tap to select image</Text>
          </View>
        )}
        {isUploading && (
          <View style={styles.overlay}>
            <ActivityIndicator size="large" color="#FFFFFF" />
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    color: light.onSurface,
    marginBottom: spacing.sm,
  },
  container: {
    borderWidth: 2,
    borderColor: light.outlineVariant,
    borderStyle: 'dashed',
    borderRadius: 12,
    overflow: 'hidden',
    height: 180,
    backgroundColor: brand.cardBackground,
  },
  preview: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  hint: {
    ...typeScale.bodyMedium,
    color: light.onSurfaceVariant,
  },
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
