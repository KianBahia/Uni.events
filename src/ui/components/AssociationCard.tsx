// Mirrors AssociationCard.kt
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Association } from '../../model/association/Association';
import { typeScale, spacing, useDynamicColors } from '../theme';

const DEFAULT_LOGO = 'https://i.ibb.co/p7wH3hJ/assoc-default.png';

interface AssociationCardProps {
  association: Association;
  onPress: () => void;
}

export function AssociationCard({ association, onPress }: AssociationCardProps) {
  const { colors, cardBg } = useDynamicColors();
  const logoUri = association.logo_url ?? DEFAULT_LOGO;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: cardBg }, pressed && styles.pressed]}
    >
      <Image source={{ uri: logoUri }} style={styles.logo} contentFit="contain" />
      <View style={styles.text}>
        <Text style={[styles.name, { color: colors.onSurface }]} numberOfLines={1}>{association.name}</Text>
        <Text style={[styles.description, { color: colors.onSurfaceVariant }]} numberOfLines={2}>{association.description}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceVariant} />
    </Pressable>
  );
}

export default AssociationCard;

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: spacing.md,
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
    gap: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 8,
  },
  pressed: { opacity: 0.85 },
  logo: {
    width: 52,
    height: 52,
    borderRadius: 10,
    flexShrink: 0,
  },
  text: { flex: 1 },
  name: {
    ...typeScale.titleSmall,
    fontWeight: '600',
  },
  description: {
    ...typeScale.bodySmall,
    marginTop: 2,
  },
});
