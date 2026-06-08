// Mirrors SettingsButton.kt — gear icon used as a header action button
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { light } from '../theme';

interface SettingsButtonProps {
  onPress: () => void;
}

export default function SettingsButton({ onPress }: SettingsButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
      hitSlop={8}
    >
      <Ionicons name="settings-outline" size={22} color={light.onSurface} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
