const { getDefaultConfig } = require('expo/metro-config');

// NativeWind's withNativeWind is temporarily disabled — react-native-css-interop@0.2.4
// is not compatible with Metro 0.84 (Expo SDK 56). Screens use plain StyleSheet until
// NativeWind SDK-56 support lands or we switch to the v5 preview (Tailwind v4).
const config = getDefaultConfig(__dirname);

module.exports = config;
