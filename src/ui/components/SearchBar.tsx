// Apple-style iOS search bar — pill shape, gray fill, search icon
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { typeScale, spacing, useDynamicColors } from '../theme';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onClear?: () => void;
}

export function SearchBar({ value, onChangeText, placeholder = 'Search', onClear }: SearchBarProps) {
  const { colors } = useDynamicColors();
  return (
    <View style={[styles.container, { backgroundColor: colors.surfaceVariant }]}>
      <Ionicons name="search" size={17} color={colors.onSurfaceVariant} style={styles.icon} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceVariant}
        style={[styles.input, { color: colors.onSurface }]}
        returnKeyType="search"
        clearButtonMode="while-editing"
        autoCorrect={false}
        autoCapitalize="none"
      />
      {value.length > 0 && onClear && (
        <Pressable onPress={onClear} hitSlop={8}>
          <Ionicons name="close-circle" size={17} color={colors.onSurfaceVariant} />
        </Pressable>
      )}
    </View>
  );
}

export default SearchBar;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    height: 44,
    gap: spacing.sm,
  },
  icon: { flexShrink: 0 },
  input: {
    flex: 1,
    ...typeScale.bodyMedium,
    padding: 0,
  },
});
