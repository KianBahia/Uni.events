// Manage Profile screen — mirrors ManageProfileScreen.kt
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useManageProfileViewModel } from '../../src/ui/hooks/useManageProfileViewModel';
import { ActionButton } from '../../src/ui/components/SubmitButton';
import { light, brand, typeScale, spacing } from '../../src/ui/theme';

export default function ManageProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const vm = useManageProfileViewModel();

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      vm.setPhotoUrl(result.assets[0].uri);
    }
  };

  if (vm.state.status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: brand.pageBackground }]}>
        <ActivityIndicator size="large" color={light.primary} />
      </View>
    );
  }

  if (vm.state.status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: brand.pageBackground }]}>
        <Text style={styles.errorText}>{vm.state.message}</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: spacing.xl,
        paddingHorizontal: spacing.base,
        paddingBottom: insets.bottom + spacing.xl,
        gap: spacing.xl,
      }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* ── Avatar ── */}
      <View style={styles.avatarSection}>
        <Pressable onPress={pickImage} style={styles.avatarWrap}>
          {vm.photoUrl ? (
            <Image source={{ uri: vm.photoUrl }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person-outline" size={56} color={light.onSurfaceVariant} />
            </View>
          )}
          {/* Camera badge */}
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={14} color="#FFFFFF" />
          </View>
        </Pressable>
        <Text style={styles.avatarHint}>Tap to change profile picture</Text>
      </View>

      {/* ── Name field ── */}
      <View style={styles.fieldCard}>
        <Text style={styles.fieldLabel}>Display Name</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={vm.displayName}
            onChangeText={vm.setDisplayName}
            style={styles.input}
            placeholder="Your name"
            placeholderTextColor={light.onSurfaceVariant}
            returnKeyType="done"
            autoCapitalize="words"
          />
          {vm.displayName.length > 0 && (
            <Pressable onPress={() => vm.setDisplayName('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={light.onSurfaceVariant} />
            </Pressable>
          )}
        </View>
        <Text style={styles.helperText}>
          Use your full name so friends can easily find you in event participant lists.
        </Text>
      </View>

      {/* ── Save button ── */}
      <ActionButton
        label="Save Changes"
        variant="primary"
        disabled={!vm.isFormValid}
        loading={vm.saving}
        onPress={() => vm.submit(() => router.back())}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pageBackground },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { ...typeScale.bodyMedium, color: light.error },

  avatarSection: { alignItems: 'center', gap: spacing.sm },
  avatarWrap: { position: 'relative' },
  avatar: { width: 120, height: 120, borderRadius: 60 },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: light.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: light.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: brand.pageBackground,
  },
  avatarHint: { ...typeScale.bodySmall, color: light.onSurfaceVariant },

  fieldCard: {
    backgroundColor: brand.cardBackground,
    borderRadius: 14,
    padding: spacing.base,
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  fieldLabel: {
    ...typeScale.labelLarge,
    fontWeight: '600',
    color: light.onSurfaceVariant,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: light.outlineVariant,
    paddingBottom: spacing.sm,
  },
  input: {
    ...typeScale.bodyLarge,
    color: light.onSurface,
    flex: 1,
    padding: 0,
  },
  helperText: { ...typeScale.bodySmall, color: light.onSurfaceVariant, lineHeight: 18 },
});
