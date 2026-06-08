import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import CalendarTab from '../../app/(tabs)/calendar';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

beforeEach(() => {
  userRepositoryLocal.simulateLogin('user101');
});

describe('CalendarScreen', () => {

  // ── Static structure ──────────────────────────────────────────────

  it('renders the OnCampus brand title', () => {
    const { getByText } = render(<CalendarTab />);
    expect(getByText('OnCampus')).toBeTruthy();
  });

  it('renders the search bar', () => {
    const { getByPlaceholderText } = render(<CalendarTab />);
    expect(getByPlaceholderText(/Search|search/i)).toBeTruthy();
  });

  it('renders in list view by default', () => {
    const { getByText } = render(<CalendarTab />);
    // List view shows filter buttons
    expect(getByText('Enrolled Events')).toBeTruthy();
    expect(getByText('All Events')).toBeTruthy();
  });

  // ── View toggle ───────────────────────────────────────────────────

  it('toggles to grid (calendar) view via the icon button text', () => {
    // The toggle button renders an Ionicons icon; in tests the mock renders its name as text.
    // 'calendar-outline' icon is shown in list mode (meaning: switch to grid).
    const { getByText } = render(<CalendarTab />);
    fireEvent.press(getByText('calendar-outline'));
    // In grid mode the filter buttons are gone and weekdays appear
    expect(getByText('Mo')).toBeTruthy();
  });

  it('shows month name in grid view after toggle', () => {
    const { getByText, getAllByText } = render(<CalendarTab />);
    fireEvent.press(getByText('calendar-outline'));
    const now = new Date();
    const monthName = now.toLocaleString('en', { month: 'long' });
    const matches = getAllByText(new RegExp(monthName));
    expect(matches.length).toBeGreaterThan(0);
  });

  // ── List view filter ──────────────────────────────────────────────

  it('switches to "All Events" filter', async () => {
    const { getByText } = render(<CalendarTab />);
    fireEvent.press(getByText('All Events'));
    expect(getByText('All Events')).toBeTruthy();
  });

  it('shows events in All Events filter', async () => {
    const { getByText, findAllByText } = render(<CalendarTab />);
    fireEvent.press(getByText('All Events'));
    // At least one seeded event title should appear
    const matches = await findAllByText(/Symposium|Festival|Pizza|Hiking|Balélec/);
    expect(matches.length).toBeGreaterThan(0);
  });

  // ── Search ────────────────────────────────────────────────────────

  it('filters list events by search query', async () => {
    const { getByPlaceholderText, getByText, findByText, queryByText } = render(<CalendarTab />);
    fireEvent.press(getByText('All Events'));
    await findByText('Satellite Symposium');
    fireEvent.changeText(getByPlaceholderText(/Search|search/i), 'Satellite');
    await waitFor(() => expect(queryByText('Balélec Festival')).toBeNull());
  });

  // ── Grid navigation ───────────────────────────────────────────────

  it('navigates to previous month in grid view', () => {
    const { getByText } = render(<CalendarTab />);
    // Switch to grid view
    fireEvent.press(getByText('calendar-outline'));
    // The back chevron renders as 'chevron-back' icon text via mock
    fireEvent.press(getByText('chevron-back'));
    const now = new Date();
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthName = prevMonth.toLocaleString('en', { month: 'long' });
    expect(getByText(new RegExp(prevMonthName))).toBeTruthy();
  });
});
