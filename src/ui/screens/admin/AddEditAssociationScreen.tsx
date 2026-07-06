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
import { Stack } from 'expo-router';
import { useAddEditAssociationViewModel } from '../../hooks/useAddEditAssociationViewModel';
import ImageUploadField from '../../components/ImageUploadField';
import { ActionButton } from '../../components/SubmitButton';
import { typeScale, spacing, useDynamicColors } from '../../theme';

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
  const { colors } = useDynamicColors();
  return <Text style={[styles.sectionLabel, { color: colors.onSurface }]}>{title}</Text>;
}

export default function AddEditAssociationScreen({ associationId }: Props) {
  const vm = useAddEditAssociationViewModel(associationId);
  const insets = useSafeAreaInsets();
  const { colors, pageBg, cardBg } = useDynamicColors();
  const { form, update } = vm;

  if (vm.isLoadingAssociation) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: pageBg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <Stack.Screen options={{ title: vm.isEditMode ? 'Edit Club' : 'New Club' }} />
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

          {/* ── General Info ── */}
          <SectionLabel title="General Info" />

          <View style={styles.fieldLabelRow}>
            <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant }]}>Name *</Text>
            {vm.nameError ? <Text style={[styles.fieldError, { color: colors.error }]}>{vm.nameError}</Text> : null}
          </View>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant },
              vm.nameError && { borderColor: colors.error },
            ]}
            value={form.name}
            onChangeText={v => update('name', v)}
            placeholder="Club name"
            placeholderTextColor={colors.onSurfaceVariant}
            returnKeyType="next"
          />

          <Text style={[styles.fieldLabelSimple, { color: colors.onSurfaceVariant }]}>Short description</Text>
          <TextInput
            style={[styles.input, { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant }]}
            value={form.description}
            onChangeText={v => update('description', v)}
            placeholder="One-line description shown in cards"
            placeholderTextColor={colors.onSurfaceVariant}
            returnKeyType="next"
          />

          <Text style={[styles.fieldLabelSimple, { color: colors.onSurfaceVariant }]}>About (long description)</Text>
          <TextInput
            style={[
              styles.input,
              styles.inputMultiline,
              { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant },
            ]}
            value={form.about}
            onChangeText={v => update('about', v)}
            placeholder="Full description shown on the details page…"
            placeholderTextColor={colors.onSurfaceVariant}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
          />

          <Text style={[styles.fieldLabelSimple, { color: colors.onSurfaceVariant }]}>Category</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {CATEGORIES.map(cat => (
              <Pressable
                key={cat}
                onPress={() => update('category', cat)}
                style={[
                  styles.chip,
                  { borderColor: colors.outlineVariant, backgroundColor: cardBg },
                  form.category === cat && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: colors.onSurfaceVariant },
                    form.category === cat && styles.chipTextActive,
                  ]}
                >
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
              <View style={[styles.socialIcon, { backgroundColor: colors.surfaceVariant }]}>
                <Ionicons name={platform.icon} size={20} color={colors.onSurfaceVariant} />
              </View>
              <TextInput
                style={[
                  styles.input,
                  styles.socialInput,
                  { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant },
                ]}
                value={form[platform.key]}
                onChangeText={v => update(platform.key, v as never)}
                placeholder={platform.placeholder}
                placeholderTextColor={colors.onSurfaceVariant}
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          ))}

          {/* Submit */}
          <View style={styles.submitWrap}>
            <ActionButton
              label={vm.isEditMode ? 'Save Changes' : 'Create Club'}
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
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: {
    paddingHorizontal: spacing.base,
  },
  sectionLabel: {
    ...typeScale.titleMedium,
    fontWeight: '700',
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
    fontWeight: '500',
  },
  fieldLabelSimple: {
    ...typeScale.labelMedium,
    fontWeight: '500',
    marginBottom: 6,
    marginTop: spacing.sm,
  },
  fieldError: {
    ...typeScale.labelSmall,
  },
  input: {
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    ...typeScale.bodyMedium,
    borderWidth: 1,
  },
  inputMultiline: {
    minHeight: 112,
    paddingTop: spacing.sm + 2,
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
  },
  chipText: {
    ...typeScale.labelMedium,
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
    flexShrink: 0,
  },
  socialInput: { flex: 1 },
  submitWrap: {
    marginTop: spacing.xl + spacing.sm,
  },
});
