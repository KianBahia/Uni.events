// All spacing tokens — no hardcoded px/margin/padding values anywhere else.
// Uses a 4-point grid to stay consistent with Material 3.

export const spacing = {
  /** 4px */
  xs: 4,
  /** 8px */
  sm: 8,
  /** 12px */
  md: 12,
  /** 16px */
  base: 16,
  /** 20px */
  lg: 20,
  /** 24px */
  xl: 24,
  /** 32px */
  '2xl': 32,
  /** 40px */
  '3xl': 40,
  /** 48px */
  '4xl': 48,
  /** 64px */
  '5xl': 64,
  /** 80px */
  '6xl': 80,
} as const;

export type SpacingKey = keyof typeof spacing;
