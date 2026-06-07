// All typography tokens — no magic font sizes or weights anywhere else.
// Mirrors Type.kt from the Kotlin reference using Material 3 type scale.

import { TextStyle } from 'react-native';

export const fontFamily = {
  default: undefined, // System default (matches FontFamily.Default in Kotlin)
} as const;

export const fontWeight = {
  normal: '400' as TextStyle['fontWeight'],
  medium: '500' as TextStyle['fontWeight'],
  semiBold: '600' as TextStyle['fontWeight'],
  bold: '700' as TextStyle['fontWeight'],
} as const;

export const typeScale = {
  displayLarge: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.normal,
    fontSize: 57,
    lineHeight: 64,
    letterSpacing: -0.25,
  } satisfies TextStyle,
  displayMedium: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.normal,
    fontSize: 45,
    lineHeight: 52,
    letterSpacing: 0,
  } satisfies TextStyle,
  displaySmall: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.normal,
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: 0,
  } satisfies TextStyle,
  headlineLarge: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.normal,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: 0,
  } satisfies TextStyle,
  headlineMedium: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.normal,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: 0,
  } satisfies TextStyle,
  headlineSmall: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.normal,
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: 0,
  } satisfies TextStyle,
  titleLarge: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.normal,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 0,
  } satisfies TextStyle,
  titleMedium: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.medium,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
  } satisfies TextStyle,
  titleSmall: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.medium,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
  } satisfies TextStyle,
  labelLarge: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.medium,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
  } satisfies TextStyle,
  labelMedium: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.medium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
  } satisfies TextStyle,
  labelSmall: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.medium,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.5,
  } satisfies TextStyle,
  // bodyLarge mirrors the explicit override in Type.kt
  bodyLarge: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.normal,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
  } satisfies TextStyle,
  bodyMedium: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.normal,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.25,
  } satisfies TextStyle,
  bodySmall: {
    fontFamily: fontFamily.default,
    fontWeight: fontWeight.normal,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
  } satisfies TextStyle,
} as const;
