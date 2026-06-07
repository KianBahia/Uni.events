// EventDetails screen — mirrors EventDetailsScreen.kt + EventDetailsContent
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useEventDetailsViewModel } from '../../../src/ui/hooks/useEventDetailsViewModel';
import { ActionButton } from '../../../src/ui/components/SubmitButton';
import { MiniMap } from '../../../src/ui/components/MapView';
import { light, brand, typeScale, spacing } from '../../../src/ui/theme';
import { formatPrice } from '../../../src/model/user/Price';

const FALLBACK_IMAGE =
  'https://www.epfl.ch/campus/services/events/wp-content/uploads/2024/09/WEB_Image-Home-Events_ORGANISER.png';

export default function EventDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, isEnrolled, handleEnroll, handleUnenroll } = useEventDetailsViewModel(id ?? '');
  const [descExpanded, setDescExpanded] = useState(false);
  const [descOverflows, setDescOverflows] = useState(false);

  const shareMessage =
    state.status === 'success'
      ? `You've been invited to ${state.event.title} by ${state.currentUserName}! Check it out on OnCampus.\n\n${state.event.pictureUrl ?? FALLBACK_IMAGE}`
      : '';

  const handleShare = () => Share.share({ message: shareMessage });

  if (state.status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: brand.pageBackground }]}>
        <ActivityIndicator size="large" color={light.primary} />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: brand.pageBackground }]}>
        <Text style={styles.errorText}>{state.message}</Text>
      </View>
    );
  }

  const { event, attendees } = state;
  const [datePart, timePart] = (() => {
    const parts = event.time.trim().split(' ', 2);
    return [parts[0] ?? event.time, parts[1] ?? ''];
  })();
  const locationDisplay = event.location.name.split('\n').map((l) => l.trim()).join(', ');

  return (
    <View style={[styles.root, { backgroundColor: brand.pageBackground }]}>
      {/* Put share icon in the native header */}
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={handleShare} hitSlop={8}>
              <Ionicons name="share-outline" size={22} color={light.onSurface} />
            </Pressable>
          ),
        }}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Banner image — no overlay buttons ── */}
        <Image
          source={{ uri: event.pictureUrl ?? FALLBACK_IMAGE }}
          style={styles.banner}
          contentFit="cover"
        />

        <View style={styles.content}>
          {/* ── Header: title + price ── */}
          <View style={styles.headerRow}>
            <Pressable
              style={styles.titleBlock}
              onPress={() => router.push(`/association/${event.association.id}`)}
            >
              <Text style={styles.title}>{event.title}</Text>
              <Text style={styles.associationName}>{event.association.name}</Text>
            </Pressable>
            <Text style={styles.price}>{formatPrice(event.price)}</Text>
          </View>

          {/* ── Date / time / location chip ── */}
          <View style={styles.dateChip}>
            <View style={styles.dateChipLeft}>
              <Ionicons name="calendar-outline" size={18} color={light.onSurfaceVariant} />
              <View style={{ marginLeft: spacing.sm }}>
                <Text style={styles.chipText}>{datePart}</Text>
                <Text style={styles.chipSubText}>{locationDisplay}</Text>
              </View>
            </View>
            {timePart ? (
              <View style={styles.dateChipRight}>
                <Ionicons name="time-outline" size={18} color={light.onSurfaceVariant} />
                <Text style={[styles.chipText, { marginLeft: spacing.sm }]}>{timePart}</Text>
              </View>
            ) : null}
          </View>

          {/* ── Attendees row ── */}
          <Pressable
            style={styles.attendeesRow}
            onPress={() =>
              router.push({ pathname: '/event-details/[id]/attendees', params: { id } })
            }
          >
            <Ionicons name="people-outline" size={20} color={light.onSurfaceVariant} />
            <Text style={styles.attendeesText}>
              {attendees.length > 0 ? `${attendees.length} Attending` : 'Be the first to attend'}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={light.onSurfaceVariant} />
          </Pressable>

          {/* ── Description ── */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text
              style={styles.description}
              numberOfLines={descExpanded ? undefined : 3}
              onTextLayout={(e) => {
                if (e.nativeEvent.lines.length >= 3) setDescOverflows(true);
              }}
            >
              {event.description}
            </Text>
            {descOverflows && (
              <Pressable onPress={() => setDescExpanded((v) => !v)}>
                <Text style={styles.showMore}>{descExpanded ? 'Show less' : 'Show more…'}</Text>
              </Pressable>
            )}
          </View>

          {/* ── Map ── */}
          <View style={styles.section}>
            <MiniMap
              location={event.location}
              onPress={() =>
                router.push({ pathname: '/event-details/[id]/map', params: { id } })
              }
            />
          </View>
        </View>
      </ScrollView>

      {/* ── Sticky enrol button ── */}
      <View
        style={[
          styles.enrollBar,
          { paddingBottom: insets.bottom > 0 ? insets.bottom : spacing.base },
        ]}
      >
        <ActionButton
          label={isEnrolled ? 'Enrolled' : 'Enrol in event'}
          variant={isEnrolled ? 'done' : 'primary'}
          onPress={isEnrolled ? handleUnenroll : handleEnroll}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { ...typeScale.bodyMedium, color: light.error },

  banner: { width: '100%', height: 260 },

  content: { padding: spacing.base, gap: spacing.base },

  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  titleBlock: { flex: 1 },
  title: { ...typeScale.headlineSmall, fontWeight: '700', color: light.onSurface },
  associationName: { ...typeScale.bodyMedium, color: light.onSurfaceVariant, marginTop: 2 },
  price: { ...typeScale.titleMedium, fontWeight: '600', color: light.onSurface, flexShrink: 0 },

  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: light.surfaceVariant,
    borderRadius: 12,
    padding: spacing.md,
  },
  dateChipLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  dateChipRight: { flexDirection: 'row', alignItems: 'center', marginLeft: spacing.base },
  chipText: { ...typeScale.bodyMedium, color: light.onSurface, fontWeight: '500' },
  chipSubText: { ...typeScale.bodySmall, color: light.onSurfaceVariant, marginTop: 1 },

  attendeesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  attendeesText: { ...typeScale.bodyMedium, color: light.onSurfaceVariant, flex: 1 },

  section: { gap: spacing.sm },
  sectionTitle: { ...typeScale.titleMedium, fontWeight: '600', color: light.onSurface },
  description: { ...typeScale.bodyMedium, color: light.onSurface, lineHeight: 22 },
  showMore: { ...typeScale.bodySmall, color: light.onSurfaceVariant, marginTop: 4 },

  enrollBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: brand.pageBackground,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: light.outlineVariant,
  },
});
