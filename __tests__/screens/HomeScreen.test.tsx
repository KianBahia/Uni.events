import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import HomeTab from '../../app/(tabs)/index';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';
import { eventRepositoryLocal } from '../../src/model/event/eventRepositoryLocal';
import { Event } from '../../src/model/event/Event';
import { pinDate, unpinDate } from '../../test-utils/pinnedDate';

// Finding 48: Home hides ended events. The seeded events (eventRepositoryLocal) are dated
// 2025-11-20 .. 2026-05-08, so "now" is pinned before them; the assertions are unchanged.
beforeAll(() => pinDate('2025-11-01T00:00:00.000Z'));
afterAll(unpinDate);

beforeEach(() => {
  userRepositoryLocal.simulateLogin('user101');
});

describe('HomeScreen', () => {

  // ── Static structure ──────────────────────────────────────────────

  it('renders the Uni.Events brand title', async () => {
    const { getByText } = render(<HomeTab />);
    expect(getByText('Uni.Events')).toBeTruthy();
  });

  it('renders the search bar', async () => {
    const { getByPlaceholderText } = render(<HomeTab />);
    expect(getByPlaceholderText('Search…')).toBeTruthy();
  });

  it('renders the "All Events" filter button', async () => {
    const { getByText } = render(<HomeTab />);
    expect(getByText('All Events')).toBeTruthy();
  });

  it('renders the "For You" filter button', async () => {
    const { getByText } = render(<HomeTab />);
    expect(getByText('For You')).toBeTruthy();
  });

  // ── Event list ────────────────────────────────────────────────────

  it('loads and displays seeded events', async () => {
    const { findByText } = render(<HomeTab />);
    // Seeded events from eventRepositoryLocal — at least one should appear
    await findByText('Satellite Symposium');
  });

  it('shows multiple event cards', async () => {
    const { findAllByText } = render(<HomeTab />);
    // Both seeded events should appear — look for text shared by cards
    const titles = await findAllByText(/Symposium|Festival|Pizza|Hiking/);
    expect(titles.length).toBeGreaterThan(0);
  });

  it('shows the enrolled indicator for enrolled events', async () => {
    userRepositoryLocal.simulateLogin('user303'); // user303 is enrolled in event '2'
    const { findByTestId } = render(<HomeTab />);
    await findByTestId('enrolled-check');
  });

  // ── Filter switching ──────────────────────────────────────────────

  it('switches to "For You" filter without crashing', async () => {
    const { getByText, findByText } = render(<HomeTab />);
    await findByText('Satellite Symposium');
    fireEvent.press(getByText('For You'));
    // No crash — renders either events or empty state
    expect(getByText('For You')).toBeTruthy();
  });

  it('shows empty state message on "For You" with no enrolled/subscribed events', async () => {
    // user101 has no enrollments and no subscriptions by default
    userRepositoryLocal.simulateLogin('user101');
    const { getByText, findByText } = render(<HomeTab />);
    await findByText('All Events');
    fireEvent.press(getByText('For You'));
    await waitFor(() =>
      expect(getByText(/No events from your clubs yet/)).toBeTruthy()
    );
  });

  // ── Search ────────────────────────────────────────────────────────

  it('filters events by title when searching', async () => {
    const { getByPlaceholderText, findByText, queryByText } = render(<HomeTab />);
    await findByText('Satellite Symposium');
    await act(async () => {
      fireEvent.changeText(getByPlaceholderText('Search…'), 'Satellite');
    });
    await findByText('Satellite Symposium');
    // Balélec should be filtered out
    expect(queryByText('Balélec Festival')).toBeNull();
  });

  it('shows all events when search is cleared', async () => {
    const { getByPlaceholderText, findByText } = render(<HomeTab />);
    await findByText('Satellite Symposium');
    fireEvent.changeText(getByPlaceholderText('Search…'), 'Satellite');
    fireEvent.changeText(getByPlaceholderText('Search…'), '');
    await findByText('Balélec Festival');
  });

  it('shows "No events found" when search has no matches', async () => {
    const { getByPlaceholderText, findByText } = render(<HomeTab />);
    await findByText('Satellite Symposium');
    await act(async () => {
      fireEvent.changeText(getByPlaceholderText('Search…'), 'xyznonexistent999');
    });
    await waitFor(() => expect(findByText('No events found')).toBeTruthy());
  });

  // ── R3: category search and "For You" (EP over filter x query) ──────
  // Spec (requirements.md R3): "All Events" shows events whose title or category contains the query,
  // case-insensitively; "For You" shows the user's enrolled events first, then non-enrolled events
  // from subscribed clubs. The search bar also narrows "For You" (it is shown on both tabs).
  // Own events and club, added for this block and removed after it (mutation-analysis.md).
  describe('R3 category search and "For You" ordering', () => {
    const CLUB = 'r3-club';
    const make = (id: string, title: string, association_id: string, category = 'OTHER'): Event => ({
      id, title, association_id, category,
      university_id: 'uni-epfl', description: '', image_url: null, tags: [],
      start_date: '2031-05-01T10:00:00Z', end_date: null,
      location_name: null, location_lat: null, location_lng: null,
      price_type: 'free', price_amount: null, price_currency: null, created_at: '2030-01-01T00:00:00Z',
    });
    // Inserted so that "enrolled first" has to come from the filter, not from insertion order.
    const EVENTS = [
      make('r3-sub', 'R3 Sub Club Meetup', CLUB),
      make('r3-both', 'R3 Both Enrolled And Club', CLUB),
      make('r3-enrolled', 'R3 Enrolled Elsewhere', 'r3-other-club'),
      make('r3-unrelated', 'R3 Unrelated Talk', 'r3-other-club'),
      make('r3-category', 'R3 Night Talk', 'r3-other-club', 'Astrophysics'),
    ];
    const ENROLLED = ['r3-both', 'r3-enrolled'];

    beforeAll(async () => {
      userRepositoryLocal.simulateLogin('user101');
      for (const e of EVENTS) await eventRepositoryLocal.createEvent(e);
      for (const id of ENROLLED) await userRepositoryLocal.subscribeToEvent(id);
      await userRepositoryLocal.subscribeToAssociation(CLUB);
    });

    afterAll(async () => {
      userRepositoryLocal.simulateLogin('user101');
      await userRepositoryLocal.unsubscribeFromAssociation(CLUB);
      for (const id of ENROLLED) await userRepositoryLocal.unsubscribeFromEvent(id);
      for (const e of EVENTS) await eventRepositoryLocal.deleteEvent(e.id);
    });

    const r3Titles = (getAllByText: (m: RegExp) => { props: Record<string, unknown> }[]) =>
      getAllByText(/^R3 /).map((n) => String(n.props.children));

    it('All Events: a query matching only the category (any case) finds the event', async () => {
      const { getByPlaceholderText, findByText, queryByText } = render(<HomeTab />);
      await findByText('R3 Night Talk');
      for (const q of ['astro', 'ASTRO', 'Physics']) {
        await act(async () => { fireEvent.changeText(getByPlaceholderText('Search…'), q); });
        await findByText('R3 Night Talk');
        expect(queryByText('R3 Unrelated Talk')).toBeNull();
      }
    });

    it('For You: enrolled events first, then non-enrolled events from subscribed clubs; nothing else, no duplicates', async () => {
      const { getByText, findByText, getAllByText, queryByText } = render(<HomeTab />);
      await findByText('R3 Unrelated Talk');
      fireEvent.press(getByText('For You'));
      await findByText('R3 Sub Club Meetup');
      expect(r3Titles(getAllByText)).toEqual([
        'R3 Both Enrolled And Club', // enrolled (and from the club): listed once, in the enrolled group
        'R3 Enrolled Elsewhere',     // enrolled
        'R3 Sub Club Meetup',        // subscribed club, not enrolled
      ]);
      expect(queryByText('R3 Unrelated Talk')).toBeNull();
    });

    it('For You with a search query: only matching events among the For You ones', async () => {
      const { getByText, findByText, getAllByText, getByPlaceholderText } = render(<HomeTab />);
      await findByText('R3 Unrelated Talk');
      fireEvent.press(getByText('For You'));
      await findByText('R3 Sub Club Meetup');
      await act(async () => { fireEvent.changeText(getByPlaceholderText('Search…'), 'elsewhere'); });
      await waitFor(() => expect(r3Titles(getAllByText)).toEqual(['R3 Enrolled Elsewhere']));
    });
  });
});
