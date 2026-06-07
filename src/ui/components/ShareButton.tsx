// Mirrors ShareButton.kt — semi-transparent circle with white share icon
import { Pressable, Share, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface ShareButtonProps {
  message: string;
  onPress?: () => void;
}

export function ShareButton({ message, onPress }: ShareButtonProps) {
  const handlePress = async () => {
    if (onPress) { onPress(); return; }
    await Share.share({ message });
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
      hitSlop={8}
    >
      <Ionicons name="share-outline" size={20} color="#FFFFFF" />
    </Pressable>
  );
}

export default ShareButton;

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.40)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
