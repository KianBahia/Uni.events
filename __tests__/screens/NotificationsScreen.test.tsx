import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import NotificationsScreen from '../../app/settings/notifications';

// AsyncStorage mock is auto-applied via moduleNameMapper
// expo-notifications mock is auto-applied via moduleNameMapper

describe('NotificationsScreen', () => {

  // ── Static structure ──────────────────────────────────────────────

  it('renders the Push Notifications section label', async () => {
    const { findByText } = render(<NotificationsScreen />);
    await findByText('Push Notifications');
  });

  it('renders the New Events row', async () => {
    const { findByText } = render(<NotificationsScreen />);
    await findByText('New Events');
  });

  it('renders the Friends Enrolling row', async () => {
    const { findByText } = render(<NotificationsScreen />);
    await findByText('Friends Enrolling');
  });

  it('renders the New Events description', async () => {
    const { findByText } = render(<NotificationsScreen />);
    await findByText(/club you follow posts a new event/i);
  });

  it('renders the Friends Enrolling description', async () => {
    const { findByText } = render(<NotificationsScreen />);
    await findByText(/friends enrol in an event/i);
  });

  it('renders the hint text at the bottom', async () => {
    const { findByText } = render(<NotificationsScreen />);
    await findByText(/change these at any time/i);
  });

  // ── Toggle state ──────────────────────────────────────────────────

  it('renders two Switch components', async () => {
    const { UNSAFE_getAllByType } = render(<NotificationsScreen />);
    const { Switch } = require('react-native');
    // Wait for prefs to load
    await waitFor(() => {
      expect(UNSAFE_getAllByType(Switch).length).toBe(2);
    });
  });

  // ── No permission banner by default ──────────────────────────────

  it('does not show the permission warning banner when permission is granted', async () => {
    const { queryByText } = render(<NotificationsScreen />);
    // The mock always returns 'granted', so the banner should not appear
    await waitFor(() => {
      expect(queryByText(/turned off in device settings/i)).toBeNull();
    });
  });

  // ── Permission denied banner ──────────────────────────────────────

  it('shows the permission warning banner when permission is denied', async () => {
    const Notifications = require('expo-notifications');
    Notifications.getPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
    Notifications.requestPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });

    const { findByText } = render(<NotificationsScreen />);
    await findByText(/turned off in device settings/i);
  });
});
