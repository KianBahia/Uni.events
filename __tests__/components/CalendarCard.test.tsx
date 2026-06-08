// Mirrors CalendarCardTest.kt
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { CalendarCard } from '../../src/ui/components/CalendarCard';
import { Event } from '../../src/model/event/Event';

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 'e1',
  university_id: 'uni-epfl',
  association_id: 'asso-sat',
  title: 'Satellite Symposium',
  description: 'A great event',
  image_url: null,
  category: 'ACADEMIC',
  tags: [],
  start_date: '2026-07-01T10:00:00Z',
  end_date: null,
  location_name: 'BC Building',
  location_lat: 46.52,
  location_lng: 6.56,
  price_type: 'free',
  price_amount: null,
  price_currency: null,
  created_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

describe('CalendarCard', () => {

  // ── Clickability ──────────────────────────────────────────────────

  it('calls onPress when pressed', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <CalendarCard event={makeEvent()} onPress={onPress} />
    );
    fireEvent.press(getByText('Satellite Symposium'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  // ── Content ───────────────────────────────────────────────────────

  it('displays the event title', () => {
    const { getByText } = render(
      <CalendarCard event={makeEvent()} onPress={() => {}} />
    );
    expect(getByText('Satellite Symposium')).toBeTruthy();
  });

  it('displays the category as association label', () => {
    const { getByText } = render(
      <CalendarCard event={makeEvent()} onPress={() => {}} />
    );
    expect(getByText('ACADEMIC')).toBeTruthy();
  });

  it('displays the month abbreviation from start_date', () => {
    // start_date: 2026-07-01 → "JUL"
    const { getByText } = render(
      <CalendarCard event={makeEvent()} onPress={() => {}} />
    );
    expect(getByText('JUL')).toBeTruthy();
  });

  it('displays the day number from start_date', () => {
    // start_date: 2026-07-01 → day "1"
    const { getByText } = render(
      <CalendarCard event={makeEvent()} onPress={() => {}} />
    );
    expect(getByText('1')).toBeTruthy();
  });

  it('handles invalid start_date gracefully', () => {
    const { getAllByText } = render(
      <CalendarCard event={makeEvent({ start_date: 'invalid-date' })} onPress={() => {}} />
    );
    const questionMarks = getAllByText('?');
    expect(questionMarks.length).toBeGreaterThanOrEqual(1);
  });

  // ── Enrollment ────────────────────────────────────────────────────

  it('shows "Enrolled" badge when isEnrolled is true', () => {
    const { getByText } = render(
      <CalendarCard event={makeEvent()} isEnrolled={true} onPress={() => {}} />
    );
    expect(getByText('Enrolled')).toBeTruthy();
  });

  it('does not show "Enrolled" badge when isEnrolled is false', () => {
    const { queryByText } = render(
      <CalendarCard event={makeEvent()} isEnrolled={false} onPress={() => {}} />
    );
    expect(queryByText('Enrolled')).toBeNull();
  });

  it('defaults isEnrolled to false when not provided', () => {
    const { queryByText } = render(
      <CalendarCard event={makeEvent()} onPress={() => {}} />
    );
    expect(queryByText('Enrolled')).toBeNull();
  });
});
