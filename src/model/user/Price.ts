// Mirrors Price.kt — stored as integer cents to avoid floating-point issues.
export interface Price {
  readonly cents: number;
}

export function formatPrice(price: Price): string {
  if (price.cents === 0) return 'Free';
  const francs = Math.floor(price.cents / 100);
  const rappen = price.cents % 100;
  return `CHF ${francs}.${String(rappen).padStart(2, '0')}`;
}

export function makePrice(cents: number): Price {
  return { cents };
}
