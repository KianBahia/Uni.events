// Full-page interactive map for event location — mirrors MapScreen.kt
// Navigation back is handled by the native transparent header (liquid glass on iOS 26+).
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FullMap } from '../../../src/ui/components/MapView';
import { eventRepository } from '../../../src/model/db/repositoryFactory';
import { Location } from '../../../src/model/map/Location';

export default function EventMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [location, setLocation] = useState<Location | null>(null);

  useEffect(() => {
    eventRepository.getEvent(id ?? '').then((e) => {
      if (e && e.location_lat != null && e.location_lng != null) {
        setLocation({ latitude: e.location_lat, longitude: e.location_lng, name: e.location_name ?? '' })
      }
    })
  }, [id]);

  return (
    <View style={styles.root}>
      {location && <FullMap location={location} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
