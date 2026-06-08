import React from 'react';
import { Image as RNImage } from 'react-native';

export const Image = (props: any) => <RNImage testID={props.testID ?? 'expo-image'} source={props.source} style={props.style} />;
export default Image;
