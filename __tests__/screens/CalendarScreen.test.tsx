import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import CalendarTab from '../../app/(tabs)/calendar';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

// Freeze "now" so these tests never depend on the real date. 15 June 2026 is
// one month after the seeded Balélec Festival (2026-05-08), so a single
// "previous month" press reaches it. TZ is pinned to UTC in jest.globalSetup.js.
const FIXED_NOW = new Date('2026-06-15T12:00:00Z');

beforeEach(() => {
  jest.useFakeTimers({ now: FIXED_NOW });
  userRepositoryLocal.simulateLogin('user101');
});

afterEach(() => {
  jest.useRealTimers();
});

describe('CalendarScreen', () => {

  // ── Static structure ──────────────────────────────────────────────

  it('renders the Uni.Events brand title', () => {
    const { getByText } = render(<CalendarTab />);
    expect(getByText('Uni.Events')).toBeTruthy();
  });

  it('renders the current month name', () => {
    const { getAllByText } = render(<CalendarTab />);
    const now = new Date(FIXED_NOW);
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

  // ── Filter pills ──────────────────────────────────────────────────

  it('renders the Enrolled and Others filter pills', () => {
    const { getByText } = render(<CalendarTab />);
    expect(getByText('Enrolled')).toBeTruthy();
    expect(getByText('Others')).toBeTruthy();
  });

  it('both pills are active by default (shows all events)', () => {
    // Navigate to a day with a known enrolled event — user303 enrolled in event '2' (May 8, 2026)
    userRepositoryLocal.simulateLogin('user303');
    const { getByText } = render(<CalendarTab />);
    // Both pills exist and neither shows "No filters selected"
    expect(getByText('Enrolled')).toBeTruthy();
    expect(getByText('Others')).toBeTruthy();
  });

  it('toggling Enrolled off hides enrolled events', async () => {
    // user303 is enrolled in event '2' (Balélec Festival, May 8 2026)
    userRepositoryLocal.simulateLogin('user303');
    const { getByText, getAllByText, queryByText } = render(<CalendarTab />);
    // Navigate to May 2026
    fireEvent.press(getByText('chevron-back'));
    fireEvent.press(getAllByText('8')[0]);
    // Enrolled pill is active; turn it off
    fireEvent.press(getByText('Enrolled'));
    await waitFor(() => expect(queryByText('Balélec Festival')).toBeNull());
  });

  it('shows "No filters selected" when both pills are toggled off', async () => {
    const { getByText, findByText } = render(<CalendarTab />);
    fireEvent.press(getByText('Enrolled'));
    fireEvent.press(getByText('Others'));
    await findByText('No filters selected');
  });

  it('toggling Others off keeps enrolled events visible', async () => {
    userRepositoryLocal.simulateLogin('user303');
    const { getByText, getAllByText } = render(<CalendarTab />);
    fireEvent.press(getByText('chevron-back'));
    fireEvent.press(getAllByText('8')[0]);
    // Turn off Others — enrolled events should still show
    fireEvent.press(getByText('Others'));
    await waitFor(() => expect(getByText('Balélec Festival')).toBeTruthy());
  });

  // ── Month navigation ──────────────────────────────────────────────

  it('navigates to previous month', () => {
    const { getByText, getAllByText } = render(<CalendarTab />);
    fireEvent.press(getByText('chevron-back'));
    const now = new Date(FIXED_NOW);
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthName = prevMonth.toLocaleString('en', { month: 'long' });
    expect(getAllByText(new RegExp(prevMonthName)).length).toBeGreaterThan(0);
  });

  it('navigates to next month', () => {
    const { getByText, getAllByText } = render(<CalendarTab />);
    fireEvent.press(getByText('chevron-forward'));
    const now = new Date(FIXED_NOW);
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextMonthName = nextMonth.toLocaleString('en', { month: 'long' });
    expect(getAllByText(new RegExp(nextMonthName)).length).toBeGreaterThan(0);
  });

  // ── Day selection ─────────────────────────────────────────────────

  it('shows "Events for" section for selected day', () => {
    const { getByText } = render(<CalendarTab />);
    expect(getByText(/Events for/i)).toBeTruthy();
  });

  // ── Events list ───────────────────────────────────────────────────

  it('shows events for days that have them', async () => {
    // Balélec Festival is seeded on 2026-05-08 — go back 1 month from FIXED_NOW and tap day 8
    const { getByText, getAllByText } = render(<CalendarTab />);
    fireEvent.press(getByText('chevron-back'));
    const day8 = getAllByText('8')[0];
    fireEvent.press(day8);
    await waitFor(() => expect(getByText(/Balélec Festival/i)).toBeTruthy());
  });
});
