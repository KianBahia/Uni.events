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
import { typeScale, spacing, useDynamicColors } from '../../src/ui/theme';

export default function ManageProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, pageBg, cardBg } = useDynamicColors();
  const vm = useManageProfileViewModel();

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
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
      <View style={[styles.center, { backgroundColor: pageBg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (vm.state.status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: pageBg }]}>
        <Text style={[styles.errorText, { color: colors.error }]}>{vm.state.message}</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: pageBg }]}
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
            <View style={[styles.avatarPlaceholder, { backgroundColor: colors.surfaceVariant }]}>
              <Ionicons name="person-outline" size={56} color={colors.onSurfaceVariant} />
            </View>
          )}
          {/* Camera badge */}
          <View style={[styles.cameraBadge, { backgroundColor: colors.primary, borderColor: pageBg }]}>
            <Ionicons name="camera" size={14} color="#FFFFFF" />
          </View>
        </Pressable>
        <Text style={[styles.avatarHint, { color: colors.onSurfaceVariant }]}>Tap to change profile picture</Text>
      </View>

      {/* ── Name field ── */}
      <View style={[styles.fieldCard, { backgroundColor: cardBg }]}>
        <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant }]}>Display Name</Text>
        <View style={[styles.inputRow, { borderBottomColor: colors.outlineVariant }]}>
          <TextInput
            value={vm.displayName}
            onChangeText={vm.setDisplayName}
            style={[styles.input, { color: colors.onSurface }]}
            placeholder="Your name"
            placeholderTextColor={colors.onSurfaceVariant}
            returnKeyType="done"
            autoCapitalize="words"
          />
          {vm.displayName.length > 0 && (
            <Pressable onPress={() => vm.setDisplayName('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.onSurfaceVariant} />
            </Pressable>
          )}
        </View>
        <Text style={[styles.helperText, { color: colors.onSurfaceVariant }]}>
          Use your full name so friends can easily find you in event participant lists.
        </Text>
      </View>

      {/* ── Email (read-only) ── */}
      <View style={[styles.fieldCard, { backgroundColor: cardBg }]}>
        <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant }]}>Email</Text>
        <Text style={[styles.readOnlyValue, { color: colors.onSurfaceVariant }]}>{vm.email}</Text>
      </View>

      {/* ── Password ── */}
      <Pressable
        onPress={() => router.push('/settings/change-password')}
        style={({ pressed }) => [
          styles.passwordRow,
          { backgroundColor: cardBg },
          pressed && { opacity: 0.85 },
        ]}
      >
        <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant }]}>Password</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceVariant} />
      </Pressable>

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
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { ...typeScale.bodyMedium },

  avatarSection: { alignItems: 'center', gap: spacing.sm },
  avatarWrap: { position: 'relative' },
  avatar: { width: 120, height: 120, borderRadius: 60 },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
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
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  avatarHint: { ...typeScale.bodySmall },

  fieldCard: {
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
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: spacing.sm,
  },
  input: {
    ...typeScale.bodyLarge,
    flex: 1,
    padding: 0,
  },
  helperText: { ...typeScale.bodySmall, lineHeight: 18 },

  readOnlyValue: { ...typeScale.bodyLarge },

  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    padding: spacing.base,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
});
