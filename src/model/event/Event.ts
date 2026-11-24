// Mirrors events table schema. Location and price are flat columns — no nested objects.
// association is referenced by association_id only; join separately when needed.
export interface Event {
  id: string
  university_id: string
  association_id: string
  title: string
  description: string
  image_url: string | null
  category: string
  tags: string[]
  start_date: string       // ISO 8601 timestamp
  end_date: string | null
  // Location as flat fields
  location_name: string | null
  location_lat: number | null
  location_lng: number | null
  // Price as flat fields — replaces the Kotlin Price class
  price_type: 'free' | 'paid' | 'donation'
  price_amount: number | null    // CHF amount, null when free
  price_currency: string | null  // null when free
  created_at: string
}

/** Format a price for display, e.g. "Free" or "CHF 25.00" */
export function formatEventPrice(event: Pick<Event, 'price_type' | 'price_amount' | 'price_currency'>): string {
  if (event.price_type === 'free' || event.price_amount === null) return 'Free'
  const currency = event.price_currency ?? 'CHF'
  return `${currency} ${event.price_amount.toFixed(2)}`
}
