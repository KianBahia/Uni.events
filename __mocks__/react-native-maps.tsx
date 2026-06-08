import React from 'react';
import { View } from 'react-native';

const MapView = (props: any) => <View testID="map-view" {...props} />;
MapView.Animated = MapView;
export const Marker = (props: any) => <View testID="map-marker" {...props} />;
export default MapView;
