// Mirrors SettingsButton.kt — gear icon used as a header action button.
// Styled as a frosted "liquid glass" pill (via BlurView) to match the native
// iOS header back-button aesthetic used elsewhere in the app.
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useDynamicColors } from '../theme';

interface SettingsButtonProps {
  onPress: () => void;
  color?: string;
}

export default function SettingsButton({ onPress, color }: SettingsButtonProps) {
  const { colors, isDark } = useDynamicColors();
  const iconColor = color ?? colors.onSurface;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
      hitSlop={8}
    >
      {Platform.OS === 'ios' ? (
        <BlurView tint={isDark ? 'dark' : 'light'} intensity={70} style={styles.glass}>
          <Ionicons name="settings-outline" size={22} color={iconColor} />
        </BlurView>
      ) : (
        <View style={[styles.glass, styles.androidFallback]}>
          <Ionicons name="settings-outline" size={22} color={iconColor} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
  },
  glass: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  androidFallback: {
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
});
