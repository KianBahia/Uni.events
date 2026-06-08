import React from 'react';
import { Text } from 'react-native';

const createIconComponent = (family: string) =>
  function Icon({ name, size, color, testID }: any) {
    return <Text testID={testID ?? `icon-${family}-${name}`} accessibilityLabel={name}>{name}</Text>;
  };

export const Ionicons = createIconComponent('Ionicons');
export const MaterialIcons = createIconComponent('MaterialIcons');
export const FontAwesome = createIconComponent('FontAwesome');
export const AntDesign = createIconComponent('AntDesign');
export const Feather = createIconComponent('Feather');
export const Entypo = createIconComponent('Entypo');

export default { Ionicons, MaterialIcons, FontAwesome, AntDesign, Feather, Entypo };
