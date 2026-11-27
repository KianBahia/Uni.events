// WCAG 2.x contrast ratio (R17). Pure functions, unit-tested in __tests__/testUtils/contrast.test.ts.
// Relative luminance: https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
// Contrast ratio: (L1 + 0.05) / (L2 + 0.05), with L1 the lighter colour. Range 1..21.

/** '#rgb', '#rrggbb', 'rgb(r, g, b)' -> [r, g, b] in 0..255. Alpha is not supported (throws). */
export function parseColour(colour: string): [number, number, number] {
  const c = colour.trim();
  let m = /^#([0-9a-f]{3})$/i.exec(c);
  if (m) return [...m[1]].map((h) => parseInt(h + h, 16)) as [number, number, number];
  m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m) return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) as [number, number, number];
  m = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i.exec(c);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  throw new Error(`unsupported colour for contrast: ${colour}`);
}

export function relativeLuminance(colour: string): number {
  const [r, g, b] = parseColour(colour).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** WCAG 2.x AA thresholds: normal text 4.5:1; large text and UI components 3:1. */
export const AA = { normal: 4.5, large: 3, ui: 3 } as const;
