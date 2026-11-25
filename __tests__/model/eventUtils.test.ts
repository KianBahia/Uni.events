// Mirrors CategoryTests.kt + EventsFilterTest.kt — tests pure event utility functions
import { formatEventPrice, Event } from '../../src/model/event/Event';

const baseEvent: Event = {
  id: 'e1',
  university_id: 'uni-1',
  association_id: 'assoc-1',
  title: 'Test Event',
  description: 'A test event',
  image_url: null,
  category: 'Sport',
  tags: [],
  start_date: '2026-06-15T13:00:00Z',
  end_date: null,
  location_name: 'Ben Nevis, Scotland',
  location_lat: 56.7969,
  location_lng: -5.0035,
  price_type: 'free',
  price_amount: null,
  price_currency: null,
  created_at: '2026-01-01T00:00:00Z',
};

describe('formatEventPrice', () => {
  it('returns "Free" for free events', () => {
    expect(formatEventPrice({ price_type: 'free', price_amount: null, price_currency: null })).toBe('Free');
  });

  // R1 partition "free with an amount": price_type 'free' wins over a stored amount.
  it('R1: returns "Free" for a free event even when an amount is stored', () => {
    expect(formatEventPrice({ price_type: 'free', price_amount: 10, price_currency: 'CHF' })).toBe('Free');
  });

  it('returns "Free" when price_amount is null even if type is paid', () => {
    expect(formatEventPrice({ price_type: 'paid', price_amount: null, price_currency: 'CHF' })).toBe('Free');
  });

  it('formats paid price with default CHF currency', () => {
    expect(formatEventPrice({ price_type: 'paid', price_amount: 20, price_currency: null })).toBe('CHF 20.00');
  });

  it('formats paid price with specified currency', () => {
    expect(formatEventPrice({ price_type: 'paid', price_amount: 20, price_currency: 'GBP' })).toBe('GBP 20.00');
  });

  it('formats price with two decimal places', () => {
    expect(formatEventPrice({ price_type: 'paid', price_amount: 9.5, price_currency: 'EUR' })).toBe('EUR 9.50');
    expect(formatEventPrice({ price_type: 'paid', price_amount: 100, price_currency: 'CHF' })).toBe('CHF 100.00');
  });

  it('handles donation type with an amount', () => {
    expect(formatEventPrice({ price_type: 'donation', price_amount: 5, price_currency: 'CHF' })).toBe('CHF 5.00');
  });

  it('handles donation type without an amount', () => {
    expect(formatEventPrice({ price_type: 'donation', price_amount: null, price_currency: null })).toBe('Free');
  });

  it('works directly on an Event object', () => {
    const paidEvent: Event = { ...baseEvent, price_type: 'paid', price_amount: 25.0, price_currency: 'CHF' };
    expect(formatEventPrice(paidEvent)).toBe('CHF 25.00');
  });
});

describe('Event structure', () => {
  it('has correct price_type values', () => {
    const types: Array<Event['price_type']> = ['free', 'paid', 'donation'];
    types.forEach((t) => {
      const event: Event = { ...baseEvent, price_type: t };
      expect(event.price_type).toBe(t);
    });
  });

  it('stores tags as an array', () => {
    const event: Event = { ...baseEvent, tags: ['outdoor', 'sport', 'hiking'] };
    expect(event.tags).toHaveLength(3);
    expect(event.tags).toContain('outdoor');
  });

  it('allows null location fields', () => {
    const event: Event = { ...baseEvent, location_name: null, location_lat: null, location_lng: null };
    expect(event.location_name).toBeNull();
    expect(event.location_lat).toBeNull();
    expect(event.location_lng).toBeNull();
  });
});
