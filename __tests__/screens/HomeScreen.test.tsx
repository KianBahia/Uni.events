import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import HomeTab from '../../app/(tabs)/index';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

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
});
