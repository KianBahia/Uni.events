// Full-page interactive map for event location — mirrors MapScreen.kt
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useState } from 'react';
import { FullMap } from '../../../src/ui/components/MapView';
import { BackButton } from '../../../src/ui/components/BackButton';
import { eventRepositoryLocal } from '../../../src/model/event/eventRepositoryLocal';
import { Location } from '../../../src/model/map/Location';
import { spacing } from '../../../src/ui/theme';

export default function EventMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [location, setLocation] = useState<Location | null>(null);

  useEffect(() => {
    eventRepositoryLocal.getEvent(id ?? '').then((e) => {
      if (e) setLocation(e.location);
    });
  }, [id]);

  return (
    <View style={styles.root}>
      {location && <FullMap location={location} />}
      <View style={[styles.back, { top: insets.top + spacing.sm }]}>
        <BackButton onPress={() => router.back()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  back: { position: 'absolute', left: spacing.base },
});
