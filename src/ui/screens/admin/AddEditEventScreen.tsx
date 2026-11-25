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
import { useAddEditEventViewModel } from '../../hooks/useAddEditEventViewModel';
import ImageUploadField from '../../components/ImageUploadField';
import { ActionButton } from '../../components/SubmitButton';
import { brand, typeScale, spacing, useDynamicColors } from '../../theme';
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
  const { colors } = useDynamicColors();
  return <Text style={[styles.sectionLabel, { color: colors.onSurface }]}>{title}</Text>;
}

function FieldLabel({ label, error }: { label: string; error?: string | null }) {
  const { colors } = useDynamicColors();
  return (
    <View style={styles.fieldLabelRow}>
      <Text style={[styles.fieldLabel, { color: colors.onSurfaceVariant }]}>{label}</Text>
      {error ? <Text style={[styles.fieldError, { color: colors.error }]}>{error}</Text> : null}
    </View>
  );
}

export default function AddEditEventScreen({ associationId, eventId }: Props) {
  const vm = useAddEditEventViewModel(associationId, eventId);
  const insets = useSafeAreaInsets();
  const { colors, pageBg, cardBg } = useDynamicColors();
  const { form, update } = vm;

  if (vm.isLoadingEvent) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: pageBg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <Stack.Screen options={{ title: vm.isEditMode ? 'Edit Event' : 'Add New Event' }} />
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

          <FieldLabel label="Title *" error={vm.titleError} />
          <TextInput
            style={[
              styles.input,
              { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant },
              vm.titleError && { borderColor: colors.error },
            ]}
            value={form.title}
            onChangeText={v => update('title', v)}
            placeholder="Event title"
            placeholderTextColor={colors.onSurfaceVariant}
            returnKeyType="next"
          />

          <FieldLabel label="Description *" error={vm.descError} />
          <TextInput
            style={[
              styles.input,
              styles.inputMultiline,
              { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant },
              vm.descError && { borderColor: colors.error },
            ]}
            value={form.description}
            onChangeText={v => update('description', v)}
            placeholder="Describe the event…"
            placeholderTextColor={colors.onSurfaceVariant}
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

          <FieldLabel label="Tags (comma-separated)" />
          <TextInput
            style={[styles.input, { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant }]}
            value={form.tagsRaw}
            onChangeText={v => update('tagsRaw', v)}
            placeholder="e.g. networking, free food, open to all"
            placeholderTextColor={colors.onSurfaceVariant}
          />

          {/* ── Date and Time ── */}
          <SectionLabel title="Event Date and Time" />

          <FieldLabel label="Start date *  (YYYY-MM-DD)" error={vm.dateError} />
          <TextInput
            style={[
              styles.input,
              { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant },
              vm.dateError && { borderColor: colors.error },
            ]}
            value={form.startDateRaw}
            onChangeText={v => update('startDateRaw', v)}
            placeholder="2025-06-15"
            placeholderTextColor={colors.onSurfaceVariant}
            keyboardType="numbers-and-punctuation"
          />

          <FieldLabel label="Start time *  (HH:MM)" />
          <TextInput
            style={[styles.input, { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant }]}
            value={form.startTimeRaw}
            onChangeText={v => update('startTimeRaw', v)}
            placeholder="18:00"
            placeholderTextColor={colors.onSurfaceVariant}
            keyboardType="numbers-and-punctuation"
          />

          <FieldLabel label="End date  (YYYY-MM-DD, optional)" />
          <TextInput
            style={[styles.input, { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant }]}
            value={form.endDateRaw}
            onChangeText={v => update('endDateRaw', v)}
            placeholder="2025-06-15"
            placeholderTextColor={colors.onSurfaceVariant}
            keyboardType="numbers-and-punctuation"
          />

          <FieldLabel label="End time  (HH:MM, optional)" />
          <TextInput
            style={[styles.input, { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant }]}
            value={form.endTimeRaw}
            onChangeText={v => update('endTimeRaw', v)}
            placeholder="21:00"
            placeholderTextColor={colors.onSurfaceVariant}
            keyboardType="numbers-and-punctuation"
          />

          {/* ── Map Location ── */}
          <SectionLabel title="Map Location" />

          <FieldLabel label="Search address" />
          <View style={styles.locationInputRow}>
            <TextInput
              style={[
                styles.input,
                styles.locationInput,
                { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant },
              ]}
              value={form.locationQuery}
              onChangeText={vm.onLocationQueryChange}
              placeholder="Building, street or place name…"
              placeholderTextColor={colors.onSurfaceVariant}
              returnKeyType="search"
            />
            {vm.isLocationSearching && (
              <ActivityIndicator
                style={styles.locationSpinner}
                size="small"
                color={colors.primary}
              />
            )}
            {form.locationName && (
              <Pressable onPress={vm.clearLocation} hitSlop={8} style={styles.locationClear}>
                <Ionicons name="close-circle" size={20} color={colors.onSurfaceVariant} />
              </Pressable>
            )}
          </View>

          {/* Location suggestions */}
          {vm.locationSuggestions.length > 0 && (
            <View style={[styles.suggestionsBox, { backgroundColor: cardBg, borderColor: colors.outlineVariant }]}>
              {vm.locationSuggestions.map((loc: Location, i: number) => (
                <Pressable
                  key={i}
                  onPress={() => vm.onSelectLocation(loc)}
                  style={({ pressed }) => [
                    styles.suggestionRow,
                    { borderBottomColor: colors.outlineVariant },
                    pressed && { backgroundColor: colors.surfaceVariant },
                  ]}
                >
                  <Ionicons name="location-outline" size={16} color={colors.onSurfaceVariant} />
                  <Text style={[styles.suggestionText, { color: colors.onSurface }]} numberOfLines={2}>{loc.name}</Text>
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

          <View style={[styles.segmentRow, { borderColor: colors.outlineVariant, backgroundColor: cardBg }]}>
            {PRICE_TYPES.map(pt => (
              <Pressable
                key={pt.value}
                onPress={() => update('priceType', pt.value)}
                style={[styles.segment, form.priceType === pt.value && { backgroundColor: colors.primary }]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: colors.onSurfaceVariant },
                    form.priceType === pt.value && styles.segmentTextActive,
                  ]}
                >
                  {pt.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {form.priceType !== 'free' && (
            <View style={styles.priceRow}>
              <TextInput
                style={[
                  styles.input,
                  styles.currencyInput,
                  { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant },
                ]}
                value={form.priceCurrency}
                onChangeText={v => update('priceCurrency', v)}
                placeholder="CHF"
                placeholderTextColor={colors.onSurfaceVariant}
                autoCapitalize="characters"
                maxLength={4}
              />
              <TextInput
                style={[
                  styles.input,
                  styles.amountInput,
                  { backgroundColor: cardBg, color: colors.onSurface, borderColor: colors.outlineVariant },
                  vm.priceError && { borderColor: colors.error },
                ]}
                value={form.priceAmount}
                onChangeText={v => update('priceAmount', v)}
                placeholder="0.00"
                placeholderTextColor={colors.onSurfaceVariant}
                keyboardType="decimal-pad"
              />
            </View>
          )}
          {form.priceType !== 'free' && vm.priceError ? <FieldLabel label="" error={vm.priceError} /> : null}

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
    minHeight: 96,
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
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  suggestionText: {
    ...typeScale.bodySmall,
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
  },
  segment: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    ...typeScale.labelMedium,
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
