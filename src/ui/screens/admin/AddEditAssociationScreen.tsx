import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAddEditAssociationViewModel } from '../../hooks/useAddEditAssociationViewModel';
import ImageUploadField from '../../components/ImageUploadField';
import { ActionButton } from '../../components/SubmitButton';
import { light, brand, typeScale, spacing } from '../../theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

type SocialLinkKey =
  | 'instagram_url' | 'facebook_url' | 'whatsapp_url' | 'telegram_url'
  | 'linkedin_url' | 'discord_url' | 'tiktok_url' | 'youtube_url'
  | 'website_url' | 'email_contact'

const CATEGORIES = ['Academic', 'Sports', 'Social', 'Cultural', 'Tech', 'Music', 'Art', 'Career', 'Gaming', 'Other'];

const SOCIAL_PLATFORMS: Array<{
  key: SocialLinkKey;
  label: string;
  icon: IoniconsName;
  placeholder: string;
}> = [
  { key: 'instagram_url', label: 'Instagram', icon: 'logo-instagram', placeholder: 'https://instagram.com/...' },
  { key: 'facebook_url', label: 'Facebook', icon: 'logo-facebook', placeholder: 'https://facebook.com/...' },
  { key: 'whatsapp_url', label: 'WhatsApp', icon: 'logo-whatsapp', placeholder: 'https://wa.me/...' },
  { key: 'telegram_url', label: 'Telegram', icon: 'send-outline', placeholder: 'https://t.me/...' },
  { key: 'linkedin_url', label: 'LinkedIn', icon: 'logo-linkedin', placeholder: 'https://linkedin.com/...' },
  { key: 'discord_url', label: 'Discord', icon: 'logo-discord', placeholder: 'https://discord.gg/...' },
  { key: 'tiktok_url', label: 'TikTok', icon: 'logo-tiktok', placeholder: 'https://tiktok.com/@...' },
  { key: 'youtube_url', label: 'YouTube', icon: 'logo-youtube', placeholder: 'https://youtube.com/...' },
  { key: 'website_url', label: 'Website', icon: 'globe-outline', placeholder: 'https://...' },
  { key: 'email_contact', label: 'Email', icon: 'mail-outline', placeholder: 'contact@...' },
];

interface Props {
  associationId: string | null;
}

function SectionLabel({ title }: { title: string }) {
  return <Text style={styles.sectionLabel}>{title}</Text>;
}

export default function AddEditAssociationScreen({ associationId }: Props) {
  const vm = useAddEditAssociationViewModel(associationId);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { form, update } = vm;

  if (vm.isLoadingAssociation) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator size="large" color={light.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 80 }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.7 }]}
              hitSlop={8}
            >
              <Ionicons name="chevron-back" size={22} color={light.onSurface} />
            </Pressable>
            <Text style={styles.pageTitle}>
              {vm.isEditMode ? 'Edit Association' : 'New Association'}
            </Text>
          </View>

          {/* ── General Info ── */}
          <SectionLabel title="General Info" />

          <View style={styles.fieldLabelRow}>
            <Text style={styles.fieldLabel}>Name *</Text>
            {vm.nameError ? <Text style={styles.fieldError}>{vm.nameError}</Text> : null}
          </View>
          <TextInput
            style={[styles.input, vm.nameError && styles.inputError]}
            value={form.name}
            onChangeText={v => update('name', v)}
            placeholder="Association name"
            placeholderTextColor={light.onSurfaceVariant}
            returnKeyType="next"
          />

          <Text style={styles.fieldLabelSimple}>Short description</Text>
          <TextInput
            style={styles.input}
            value={form.description}
            onChangeText={v => update('description', v)}
            placeholder="One-line description shown in cards"
            placeholderTextColor={light.onSurfaceVariant}
            returnKeyType="next"
          />

          <Text style={styles.fieldLabelSimple}>About (long description)</Text>
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            value={form.about}
            onChangeText={v => update('about', v)}
            placeholder="Full description shown on the details page…"
            placeholderTextColor={light.onSurfaceVariant}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
          />

          <Text style={styles.fieldLabelSimple}>Category</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {CATEGORIES.map(cat => (
              <Pressable
                key={cat}
                onPress={() => update('category', cat)}
                style={[styles.chip, form.category === cat && styles.chipActive]}
              >
                <Text style={[styles.chipText, form.category === cat && styles.chipTextActive]}>
                  {cat}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* ── Logo & Banner ── */}
          <SectionLabel title="Images" />

          <ImageUploadField
            label="Logo  (square)"
            imageUrl={form.logoUrl}
            localUri={form.logoLocalUri}
            onPick={vm.pickLogo}
            isUploading={form.isUploadingLogo}
          />

          <View style={{ height: spacing.md }} />

          <ImageUploadField
            label="Banner  (wide)"
            imageUrl={form.bannerUrl}
            localUri={form.bannerLocalUri}
            onPick={vm.pickBanner}
            isUploading={form.isUploadingBanner}
          />

          {/* ── Social Links ── */}
          <SectionLabel title="Social Links" />

          {SOCIAL_PLATFORMS.map(platform => (
            <View key={platform.key as string} style={styles.socialRow}>
              <View style={styles.socialIcon}>
                <Ionicons name={platform.icon} size={20} color={light.onSurfaceVariant} />
              </View>
              <TextInput
                style={[styles.input, styles.socialInput]}
                value={form[platform.key]}
                onChangeText={v => update(platform.key, v as never)}
                placeholder={platform.placeholder}
                placeholderTextColor={light.onSurfaceVariant}
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          ))}

          {/* Submit */}
          <View style={styles.submitWrap}>
            <ActionButton
              label={vm.isEditMode ? 'Save Changes' : 'Create Association'}
              onPress={vm.submit}
              loading={vm.isSaving}
              variant="primary"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pageBackground },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    ...typeScale.titleLarge,
    fontWeight: '700',
    color: light.onSurface,
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.base,
  },
  sectionLabel: {
    ...typeScale.titleMedium,
    fontWeight: '700',
    color: light.onSurface,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    marginTop: spacing.sm,
  },
  fieldLabel: {
    ...typeScale.labelMedium,
    color: light.onSurfaceVariant,
    fontWeight: '500',
  },
  fieldLabelSimple: {
    ...typeScale.labelMedium,
    color: light.onSurfaceVariant,
    fontWeight: '500',
    marginBottom: 6,
    marginTop: spacing.sm,
  },
  fieldError: {
    ...typeScale.labelSmall,
    color: light.error,
  },
  input: {
    backgroundColor: brand.cardBackground,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    ...typeScale.bodyMedium,
    color: light.onSurface,
    borderWidth: 1,
    borderColor: light.outlineVariant,
  },
  inputMultiline: {
    minHeight: 112,
    paddingTop: spacing.sm + 2,
  },
  inputError: {
    borderColor: light.error,
  },
  chipRow: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: light.outlineVariant,
    backgroundColor: brand.cardBackground,
  },
  chipActive: {
    backgroundColor: light.primary,
    borderColor: light.primary,
  },
  chipText: {
    ...typeScale.labelMedium,
    color: light.onSurfaceVariant,
    fontWeight: '500',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  socialIcon: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: light.surfaceVariant,
    flexShrink: 0,
  },
  socialInput: { flex: 1 },
  submitWrap: {
    marginTop: spacing.xl + spacing.sm,
  },
});
