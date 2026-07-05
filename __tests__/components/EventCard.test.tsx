// Mirrors EventCardTest.kt and CompactEventCardTest.kt
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { EventCard, CompactEventCard } from '../../src/ui/components/EventCard';
import { Event } from '../../src/model/event/Event';

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 'e1',
  university_id: 'uni-epfl',
  association_id: 'asso-sat',
  title: 'Satellite Symposium',
  description: 'A great event',
  image_url: 'https://example.com/image.jpg',
  category: 'ACADEMIC',
  tags: ['tech'],
  start_date: '2026-07-01T10:00:00Z',
  end_date: null,
  location_name: 'BC Building, EPFL, Lausanne',
  location_lat: 46.52,
  location_lng: 6.56,
  price_type: 'free',
  price_amount: null,
  price_currency: null,
  created_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

const eventWithImage = makeEvent();
const eventWithoutImage = makeEvent({ id: 'e2', image_url: null });

describe('EventCard', () => {

  // ── Clickability ──────────────────────────────────────────────────

  it('calls onPress when the card is pressed', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <EventCard event={eventWithImage} isEnrolled={false} onPress={onPress} />
    );
    fireEvent.press(getByText('Satellite Symposium'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  // ── Core content ──────────────────────────────────────────────────

  it('displays the event title', () => {
    const { getByText } = render(
      <EventCard event={eventWithImage} isEnrolled={false} onPress={() => {}} />
    );
    expect(getByText('Satellite Symposium')).toBeTruthy();
  });

  it('displays the location — shortened to text before first comma', () => {
    const { getByText, queryByText } = render(
      <EventCard event={eventWithImage} isEnrolled={false} onPress={() => {}} />
    );
    // Full location should NOT appear; shortened version should
    expect(getByText('BC Building')).toBeTruthy();
    expect(queryByText('BC Building, EPFL, Lausanne')).toBeNull();
  });

  it('displays a dash when location is null', () => {
    const { getByText } = render(
      <EventCard event={makeEvent({ location_name: null })} isEnrolled={false} onPress={() => {}} />
    );
    expect(getByText('—')).toBeTruthy();
  });

  it('displays association name when provided', () => {
    const { getByText } = render(
      <EventCard event={eventWithImage} isEnrolled={false} associationName="Satellite" onPress={() => {}} />
    );
    expect(getByText('Satellite')).toBeTruthy();
  });

  // ── Enrollment indicator ──────────────────────────────────────────

  it('shows the enrolled check when isEnrolled is true', () => {
    const { getByTestId } = render(
      <EventCard event={eventWithImage} isEnrolled={true} onPress={() => {}} />
    );
    expect(getByTestId('enrolled-check')).toBeTruthy();
  });

  it('does not show the enrolled check when isEnrolled is false', () => {
    const { queryByTestId } = render(
      <EventCard event={eventWithImage} isEnrolled={false} onPress={() => {}} />
    );
    expect(queryByTestId('enrolled-check')).toBeNull();
  });

  // ── Price display ─────────────────────────────────────────────────

  it('shows "Free" for free events', () => {
    const { getAllByText } = render(
      <EventCard event={eventWithImage} isEnrolled={false} onPress={() => {}} />
    );
    expect(getAllByText('Free').length).toBeGreaterThan(0);
  });

  it('shows formatted price for paid events', () => {
    const paidEvent = makeEvent({ price_type: 'paid', price_amount: 25, price_currency: 'CHF' });
    const { getByText } = render(
      <EventCard event={paidEvent} isEnrolled={false} onPress={() => {}} />
    );
    expect(getByText('CHF 25.00')).toBeTruthy();
  });
});

// ── CompactEventCard ──────────────────────────────────────────────

describe('CompactEventCard', () => {
  it('displays the event title', () => {
    const { getByText } = render(
      <CompactEventCard event={eventWithImage} isEnrolled={false} onPress={() => {}} />
    );
    expect(getByText('Satellite Symposium')).toBeTruthy();
  });

  it('shows the enrolled check when enrolled', () => {
    const { getByTestId } = render(
      <CompactEventCard event={eventWithImage} isEnrolled={true} onPress={() => {}} />
    );
    expect(getByTestId('enrolled-check')).toBeTruthy();
  });

  it('does not show the enrolled check when not enrolled', () => {
    const { queryByTestId } = render(
      <CompactEventCard event={eventWithImage} isEnrolled={false} onPress={() => {}} />
    );
    expect(queryByTestId('enrolled-check')).toBeNull();
  });

  it('shows association name when provided', () => {
    const { getByText } = render(
      <CompactEventCard event={eventWithImage} isEnrolled={false} associationName="Balélec" onPress={() => {}} />
    );
    expect(getByText('Balélec')).toBeTruthy();
  });
});
