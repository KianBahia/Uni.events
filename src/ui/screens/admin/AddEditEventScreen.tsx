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
import { useAddEditEventViewModel } from '../../hooks/useAddEditEventViewModel';
import ImageUploadField from '../../components/ImageUploadField';
import { ActionButton } from '../../components/SubmitButton';
import { light, brand, typeScale, spacing } from '../../theme';
import { Location } from '../../../model/map/Location';

const CATEGORIES = ['Academic', 'Sports', 'Social', 'Cultural', 'Tech', 'Music', 'Art', 'Career', 'Food', 'Other'];
const PRICE_TYPES: Array<{ value: 'free' | 'paid' | 'donation'; label: string }> = [
  { value: 'free', label: 'Free' },
  { value: 'paid', label: 'Paid' },
  { value: 'donation', label: 'Donation' },
];

interface Props {
  associationId: string;
  eventId: string | null;
}

function SectionLabel({ title }: { title: string }) {
  return <Text style={styles.sectionLabel}>{title}</Text>;
}

function FieldLabel({ label, error }: { label: string; error?: string | null }) {
  return (
    <View style={styles.fieldLabelRow}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export default function AddEditEventScreen({ associationId, eventId }: Props) {
  const vm = useAddEditEventViewModel(associationId, eventId);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { form, update } = vm;

  if (vm.isLoadingEvent) {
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
              {vm.isEditMode ? 'Edit Event' : 'Add New Event'}
            </Text>
          </View>

          {/* ── General Info ── */}
          <SectionLabel title="General Info" />

          <FieldLabel label="Title *" error={vm.titleError} />
          <TextInput
            style={[styles.input, vm.titleError && styles.inputError]}
            value={form.title}
            onChangeText={v => update('title', v)}
            placeholder="Event title"
            placeholderTextColor={light.onSurfaceVariant}
            returnKeyType="next"
          />

          <FieldLabel label="Description *" error={vm.descError} />
          <TextInput
            style={[styles.input, styles.inputMultiline, vm.descError && styles.inputError]}
            value={form.description}
            onChangeText={v => update('description', v)}
            placeholder="Describe the event…"
            placeholderTextColor={light.onSurfaceVariant}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />

          <FieldLabel label="Category" />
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

          <FieldLabel label="Tags (comma-separated)" />
          <TextInput
            style={styles.input}
            value={form.tagsRaw}
            onChangeText={v => update('tagsRaw', v)}
            placeholder="e.g. networking, free food, open to all"
            placeholderTextColor={light.onSurfaceVariant}
          />

          {/* ── Date and Time ── */}
          <SectionLabel title="Event Date and Time" />

          <FieldLabel label="Start date *  (YYYY-MM-DD)" error={vm.dateError} />
          <TextInput
            style={[styles.input, vm.dateError && styles.inputError]}
            value={form.startDateRaw}
            onChangeText={v => update('startDateRaw', v)}
            placeholder="2025-06-15"
            placeholderTextColor={light.onSurfaceVariant}
            keyboardType="numbers-and-punctuation"
          />

          <FieldLabel label="Start time *  (HH:MM)" />
          <TextInput
            style={styles.input}
            value={form.startTimeRaw}
            onChangeText={v => update('startTimeRaw', v)}
            placeholder="18:00"
            placeholderTextColor={light.onSurfaceVariant}
            keyboardType="numbers-and-punctuation"
          />

          <FieldLabel label="End date  (YYYY-MM-DD, optional)" />
          <TextInput
            style={styles.input}
            value={form.endDateRaw}
            onChangeText={v => update('endDateRaw', v)}
            placeholder="2025-06-15"
            placeholderTextColor={light.onSurfaceVariant}
            keyboardType="numbers-and-punctuation"
          />

          <FieldLabel label="End time  (HH:MM, optional)" />
          <TextInput
            style={styles.input}
            value={form.endTimeRaw}
            onChangeText={v => update('endTimeRaw', v)}
            placeholder="21:00"
            placeholderTextColor={light.onSurfaceVariant}
            keyboardType="numbers-and-punctuation"
          />

          {/* ── Map Location ── */}
          <SectionLabel title="Map Location" />

          <FieldLabel label="Search address" />
          <View style={styles.locationInputRow}>
            <TextInput
              style={[styles.input, styles.locationInput]}
              value={form.locationQuery}
              onChangeText={vm.onLocationQueryChange}
              placeholder="Building, street or place name…"
              placeholderTextColor={light.onSurfaceVariant}
              returnKeyType="search"
            />
            {vm.isLocationSearching && (
              <ActivityIndicator
                style={styles.locationSpinner}
                size="small"
                color={light.primary}
              />
            )}
            {form.locationName && (
              <Pressable onPress={vm.clearLocation} hitSlop={8} style={styles.locationClear}>
                <Ionicons name="close-circle" size={20} color={light.onSurfaceVariant} />
              </Pressable>
            )}
          </View>

          {/* Location suggestions */}
          {vm.locationSuggestions.length > 0 && (
            <View style={styles.suggestionsBox}>
              {vm.locationSuggestions.map((loc: Location, i: number) => (
                <Pressable
                  key={i}
                  onPress={() => vm.onSelectLocation(loc)}
                  style={({ pressed }) => [styles.suggestionRow, pressed && { backgroundColor: light.surfaceVariant }]}
                >
                  <Ionicons name="location-outline" size={16} color={light.onSurfaceVariant} />
                  <Text style={styles.suggestionText} numberOfLines={2}>{loc.name}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* Confirmed location */}
          {form.locationName && vm.locationSuggestions.length === 0 && (
            <View style={styles.locationConfirmed}>
              <Ionicons name="checkmark-circle" size={16} color={brand.enrolled} />
              <Text style={styles.locationConfirmedText} numberOfLines={1}>{form.locationName.split(',')[0]}</Text>
            </View>
          )}

          {/* ── Price ── */}
          <SectionLabel title="Price" />

          <View style={styles.segmentRow}>
            {PRICE_TYPES.map(pt => (
              <Pressable
                key={pt.value}
                onPress={() => update('priceType', pt.value)}
                style={[styles.segment, form.priceType === pt.value && styles.segmentActive]}
              >
                <Text style={[styles.segmentText, form.priceType === pt.value && styles.segmentTextActive]}>
                  {pt.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {form.priceType !== 'free' && (
            <View style={styles.priceRow}>
              <TextInput
                style={[styles.input, styles.currencyInput]}
                value={form.priceCurrency}
                onChangeText={v => update('priceCurrency', v)}
                placeholder="CHF"
                placeholderTextColor={light.onSurfaceVariant}
                autoCapitalize="characters"
                maxLength={4}
              />
              <TextInput
                style={[styles.input, styles.amountInput]}
                value={form.priceAmount}
                onChangeText={v => update('priceAmount', v)}
                placeholder="0.00"
                placeholderTextColor={light.onSurfaceVariant}
                keyboardType="decimal-pad"
              />
            </View>
          )}

          {/* ── Image ── */}
          <SectionLabel title="Event Image" />
          <ImageUploadField
            label=""
            imageUrl={form.imageUrl}
            localUri={form.imageLocalUri}
            onPick={vm.onPickImage}
            isUploading={form.isUploadingImage}
          />

          {/* Submit */}
          <View style={styles.submitWrap}>
            <ActionButton
              label={vm.isEditMode ? 'Save Changes' : 'Create Event'}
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
    minHeight: 96,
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
  locationInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  locationInput: { flex: 1 },
  locationSpinner: { marginLeft: -spacing.xl },
  locationClear: { marginLeft: -spacing.xl },
  suggestionsBox: {
    marginTop: spacing.xs,
    backgroundColor: brand.cardBackground,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: light.outlineVariant,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: light.outlineVariant,
  },
  suggestionText: {
    ...typeScale.bodySmall,
    color: light.onSurface,
    flex: 1,
  },
  locationConfirmed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  locationConfirmedText: {
    ...typeScale.bodySmall,
    color: brand.enrolled,
    flex: 1,
  },
  segmentRow: {
    flexDirection: 'row',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: light.outlineVariant,
    backgroundColor: brand.cardBackground,
  },
  segment: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: light.primary,
  },
  segmentText: {
    ...typeScale.labelMedium,
    color: light.onSurfaceVariant,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  priceRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  currencyInput: { width: 64 },
  amountInput: { flex: 1 },
  submitWrap: {
    marginTop: spacing.xl + spacing.sm,
  },
});
