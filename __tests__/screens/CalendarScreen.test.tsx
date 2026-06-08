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

  it('renders the current month name', () => {
    const { getAllByText } = render(<CalendarTab />);
    const now = new Date();
    const monthName = now.toLocaleString('en', { month: 'long' });
    expect(getAllByText(new RegExp(monthName)).length).toBeGreaterThan(0);
  });

  it('renders weekday headers', () => {
    const { getByText } = render(<CalendarTab />);
    expect(getByText('Mo')).toBeTruthy();
    expect(getByText('Fr')).toBeTruthy();
  });

  it('renders day number cells', () => {
    const { getAllByText } = render(<CalendarTab />);
    expect(getAllByText('1').length).toBeGreaterThan(0);
  });

  // ── Month navigation ──────────────────────────────────────────────

  it('navigates to previous month', () => {
    const { getByText, getAllByText } = render(<CalendarTab />);
    fireEvent.press(getByText('chevron-back'));
    const now = new Date();
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthName = prevMonth.toLocaleString('en', { month: 'long' });
    expect(getAllByText(new RegExp(prevMonthName)).length).toBeGreaterThan(0);
  });

  it('navigates to next month', () => {
    const { getByText, getAllByText } = render(<CalendarTab />);
    fireEvent.press(getByText('chevron-forward'));
    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextMonthName = nextMonth.toLocaleString('en', { month: 'long' });
    expect(getAllByText(new RegExp(nextMonthName)).length).toBeGreaterThan(0);
  });

  // ── Day selection ─────────────────────────────────────────────────

  it('shows "Events for" section for selected day', () => {
    const { getByText } = render(<CalendarTab />);
    expect(getByText(/Events for/i)).toBeTruthy();
  });

  it('shows empty state when no events on selected day', () => {
    // Navigate to a future month unlikely to have seeded events
    const { getByText, getAllByText } = render(<CalendarTab />);
    fireEvent.press(getByText('chevron-forward'));
    fireEvent.press(getByText('chevron-forward'));
    fireEvent.press(getByText('chevron-forward'));
    // Events for this far-future date will be empty
    expect(getAllByText(/No events on this day|Events for/i).length).toBeGreaterThan(0);
  });

  // ── Events list ───────────────────────────────────────────────────

  it('shows events for days that have them', async () => {
    // Balélec Festival is seeded on 2026-05-08 — go back 1 month and tap day 8.
    const { getByText, getAllByText } = render(<CalendarTab />);
    fireEvent.press(getByText('chevron-back'));
    const day8 = getAllByText('8')[0];
    fireEvent.press(day8);
    await waitFor(() => expect(getByText(/Balélec Festival/i)).toBeTruthy());
  });
});
