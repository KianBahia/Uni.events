import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAssociationDetailsViewModel } from '../../src/ui/hooks/useAssociationDetailsViewModel';
import { ActionButton } from '../../src/ui/components/SubmitButton';
import { EventCard } from '../../src/ui/components/EventCard';
import { SocialIcons } from '../../src/ui/components/SocialIcons';
import { typeScale, spacing, useDynamicColors } from '../../src/ui/theme';
import { Association } from '../../src/model/association/Association';

const DEFAULT_BANNER = 'https://i.ibb.co/Mk16BCSg/default-assoc-banner.png';

function buildSocialLinks(a: Association): Record<string, string> {
  const links: Record<string, string> = {}
  const map: [keyof Association, string][] = [
    ['website_url', 'website'],
    ['instagram_url', 'instagram'],
    ['facebook_url', 'facebook'],
    ['telegram_url', 'telegram'],
    ['whatsapp_url', 'whatsapp'],
    ['linkedin_url', 'linkedin'],
    ['discord_url', 'discord'],
    ['tiktok_url', 'tiktok'],
    ['youtube_url', 'youtube'],
    ['email_contact', 'email'],
  ]
  for (const [field, platform] of map) {
    const url = a[field] as string | null | undefined
    if (url) links[platform] = platform === 'email' ? `mailto:${url}` : url
  }
  return links
}

export default function AssociationDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, pageBg } = useDynamicColors();
  const { state, isSubscribed, enrolledEventIds, handleSubscribe, handleUnsubscribe } =
    useAssociationDetailsViewModel(id ?? '');
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [aboutOverflows, setAboutOverflows] = useState(false);

  if (state.status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: pageBg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: pageBg }]}>
        <Text style={[styles.errorText, { color: colors.error }]}>{state.message}</Text>
      </View>
    );
  }

  const { association, events } = state;
  const socialLinks = buildSocialLinks(association);
  const hasSocialLinks = Object.keys(socialLinks).length > 0;

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
        showsVerticalScrollIndicator={false}
      >
        <Image
          source={{ uri: association.banner_url ?? DEFAULT_BANNER }}
          style={styles.banner}
          contentFit="cover"
        />

        <View style={styles.content}>
          <View>
            <Text style={[styles.name, { color: colors.onSurface }]}>{association.name}</Text>
            <Text style={[styles.tagline, { color: colors.onSurfaceVariant }]}>{association.description}</Text>
          </View>

          <ActionButton
            label={isSubscribed ? `Unsubscribe from ${association.name}` : `Subscribe to ${association.name}`}
            variant={isSubscribed ? 'done' : 'primary'}
            onPress={isSubscribed ? handleUnsubscribe : handleSubscribe}
          />

          <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />

          {association.about ? (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>About</Text>
              <Text
                style={[styles.bodyText, { color: colors.onSurface }]}
                numberOfLines={aboutExpanded ? undefined : 5}
                onTextLayout={(e) => { if (e.nativeEvent.lines.length >= 5) setAboutOverflows(true) }}
              >
                {association.about}
              </Text>
              {aboutOverflows && (
                <Pressable onPress={() => setAboutExpanded((v) => !v)}>
                  <Text style={[styles.showMore, { color: colors.onSurfaceVariant }]}>{aboutExpanded ? 'Show less' : 'Show more…'}</Text>
                </Pressable>
              )}
            </View>
          ) : null}

          {association.about ? <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} /> : null}

          {hasSocialLinks ? (
            <>
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>Social Pages</Text>
                <SocialIcons links={socialLinks} />
              </View>
              <View style={[styles.divider, { backgroundColor: colors.outlineVariant }]} />
            </>
          ) : null}

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>Upcoming Events</Text>
          </View>
        </View>

        {events.length > 0 ? (
          events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isEnrolled={enrolledEventIds.includes(event.id)}
              onPress={() => router.push(`/event-details/${event.id}`)}
            />
          ))
        ) : (
          <Text style={[styles.noEvents, { color: colors.onSurfaceVariant }]}>No upcoming events</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { ...typeScale.bodyMedium },
  banner: { width: '100%', height: 240 },
  content: { paddingHorizontal: spacing.base, paddingTop: spacing.base, gap: spacing.base },
  name: { ...typeScale.headlineSmall, fontWeight: '700' },
  tagline: { ...typeScale.bodyMedium, marginTop: 2 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: spacing.xs },
  section: { gap: spacing.sm },
  sectionTitle: { ...typeScale.titleMedium, fontWeight: '600' },
  bodyText: { ...typeScale.bodyMedium, lineHeight: 22 },
  showMore: { ...typeScale.bodySmall, marginTop: 4 },
  noEvents: {
    ...typeScale.bodyMedium,
    textAlign: 'center', marginTop: spacing.lg, paddingHorizontal: spacing.base,
  },
});
