// Mirrors SocialIcons.kt — maps platform names to Ionicons + brand colours.
// Tapping a link opens the URL in the device browser/app.
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { spacing } from '../theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const PLATFORM_META: Record<string, { icon: IoniconsName; color: string }> = {
  instagram: { icon: 'logo-instagram', color: '#E1306C' },
  facebook: { icon: 'logo-facebook', color: '#1877F2' },
  linkedin: { icon: 'logo-linkedin', color: '#0A66C2' },
  whatsapp: { icon: 'logo-whatsapp', color: '#25D366' },
  telegram: { icon: 'send', color: '#2AABEE' },
  twitter: { icon: 'logo-twitter', color: '#1DA1F2' },
  discord: { icon: 'chatbubbles-outline', color: '#5865F2' },
  tiktok: { icon: 'musical-notes-outline', color: '#010101' },
  youtube: { icon: 'logo-youtube', color: '#FF0000' },
  website: { icon: 'globe-outline', color: '#555555' },
  email: { icon: 'mail-outline', color: '#555555' },
};

const PLATFORM_ORDER = ['website', 'email', 'instagram', 'facebook', 'telegram', 'whatsapp', 'linkedin', 'discord', 'tiktok', 'youtube', 'twitter'];

interface SocialIconsProps {
  links: Record<string, string>;
}

export function SocialIcons({ links }: SocialIconsProps) {
  const sorted = Object.entries(links).sort(([a], [b]) => {
    const ai = PLATFORM_ORDER.indexOf(a.toLowerCase());
    const bi = PLATFORM_ORDER.indexOf(b.toLowerCase());
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
  });

  return (
    <View style={styles.row}>
      {sorted.map(([platform, url]) => {
        const meta = PLATFORM_META[platform.toLowerCase()];
        if (!meta) return null;
        return (
          <Pressable
            key={platform}
            onPress={() => Linking.openURL(url)}
            style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name={meta.icon} size={32} color={meta.color} />
          </Pressable>
        );
      })}
    </View>
  );
}

export default SocialIcons;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    alignItems: 'center',
  },
  iconButton: {
    padding: 4,
  },
});
