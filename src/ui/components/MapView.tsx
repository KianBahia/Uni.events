// Mirrors Map.kt — wraps react-native-maps.
// MiniMap: non-interactive preview tappable to open full map.
// FullMap: interactive with marker, used in MapScreen.
import { Pressable, StyleSheet, View } from 'react-native';
import RNMapView, { Marker } from 'react-native-maps';
import { Location } from '../../model/map/Location';

interface MiniMapProps {
  location: Location;
  onPress: () => void;
}

export function MiniMap({ location, onPress }: MiniMapProps) {
  return (
    <Pressable onPress={onPress} style={styles.miniContainer}>
      <RNMapView
        style={StyleSheet.absoluteFill}
        initialRegion={{
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.006,
          longitudeDelta: 0.006,
        }}
        scrollEnabled={false}
        zoomEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        toolbarEnabled={false}
        pointerEvents="none"
      >
        <Marker
          coordinate={{ latitude: location.latitude, longitude: location.longitude }}
          title={location.name}
        />
      </RNMapView>
      {/* Transparent overlay — catches the press so the map doesn't steal it */}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-only" />
    </Pressable>
  );
}

interface FullMapProps {
  location: Location;
}

export function FullMap({ location }: FullMapProps) {
  return (
    <RNMapView
      style={StyleSheet.absoluteFill}
      initialRegion={{
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.006,
        longitudeDelta: 0.006,
      }}
      showsUserLocation
      showsMyLocationButton
    >
      <Marker
        coordinate={{ latitude: location.latitude, longitude: location.longitude }}
        title={location.name}
      />
    </RNMapView>
  );
}

export default MiniMap;

const styles = StyleSheet.create({
  miniContainer: {
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
  },
});
