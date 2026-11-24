import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { mockPush } from '../../__mocks__/expo-router';
import { supabase } from '../../src/model/db/supabaseClient';
import SettingsScreen from '../../app/settings/index';
import { removePushToken } from '../../src/model/notifications/pushTokens';

// Findings 14/15: sign-out must remove this device's push token first (T5).
jest.mock('../../src/model/notifications/pushTokens', () => ({
  savePushToken: jest.fn().mockResolvedValue({ success: true }),
  removePushToken: jest.fn().mockResolvedValue({ success: true }),
}));

beforeEach(() => {
  mockPush.mockClear();
  (supabase.functions.invoke as jest.Mock).mockClear();
  (supabase.auth.signOut as jest.Mock).mockClear();
  (removePushToken as jest.Mock).mockClear();
});

describe('SettingsScreen', () => {

  // ── Static structure ──────────────────────────────────────────────

  it('renders the Appearance section with a Dark Mode toggle', () => {
    const { getByText } = render(<SettingsScreen />);
    expect(getByText('Appearance')).toBeTruthy();
    expect(getByText('Dark Mode')).toBeTruthy();
  });

  it('renders the Preferences section', () => {
    const { getByText } = render(<SettingsScreen />);
    expect(getByText('Preferences')).toBeTruthy();
    expect(getByText('Notifications & Privacy')).toBeTruthy();
    expect(getByText('Calendar Connection')).toBeTruthy();
  });

  it('renders the Sign Out button', () => {
    const { getByText } = render(<SettingsScreen />);
    expect(getByText('Sign Out')).toBeTruthy();
  });

  it('does not render profile/friends/admin content', () => {
    const { queryByText } = render(<SettingsScreen />);
    expect(queryByText('Friends')).toBeNull();
    expect(queryByText('Admin Console')).toBeNull();
    expect(queryByText('Edit Profile')).toBeNull();
  });

  // ── Navigation ────────────────────────────────────────────────────

  it('Notifications & Privacy row navigates to /settings/notifications', () => {
    const { getByText } = render(<SettingsScreen />);
    fireEvent.press(getByText('Notifications & Privacy'));
    expect(mockPush).toHaveBeenCalledWith('/settings/notifications');
  });

  it('Calendar Connection row is disabled', () => {
    const { getByText } = render(<SettingsScreen />);
    fireEvent.press(getByText('Calendar Connection'));
    expect(mockPush).not.toHaveBeenCalled();
  });

  // ── Sign out confirmation ─────────────────────────────────────────

  it('Sign Out shows a confirmation alert', () => {
    const alertSpy = jest.spyOn(require('react-native').Alert, 'alert');
    const { getByText } = render(<SettingsScreen />);
    fireEvent.press(getByText('Sign Out'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Sign Out',
      'Are you sure you want to sign out?',
      expect.any(Array)
    );
    alertSpy.mockRestore();
  });

  it('T5 confirming Sign Out removes this device\'s push token BEFORE signing out (findings 14/15)', async () => {
    const alertSpy = jest.spyOn(require('react-native').Alert, 'alert');
    const { getByText } = render(<SettingsScreen />);
    fireEvent.press(getByText('Sign Out'));

    const buttons = alertSpy.mock.calls[0][2] as Array<{ text: string; onPress?: () => Promise<void> | void }>;
    await buttons.find((b) => b.text === 'Sign Out')?.onPress?.();

    const remove = removePushToken as jest.Mock;
    const signOut = supabase.auth.signOut as jest.Mock;
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith(); // no token or permission lookup at sign-out
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(remove.mock.invocationCallOrder[0]).toBeLessThan(signOut.mock.invocationCallOrder[0]);
    alertSpy.mockRestore();
  });

  // ── Delete account ────────────────────────────────────────────────

  it('renders the Delete Account button', () => {
    const { getByText } = render(<SettingsScreen />);
    expect(getByText('Delete Account')).toBeTruthy();
  });

  it('Delete Account shows a confirmation alert', () => {
    const alertSpy = jest.spyOn(require('react-native').Alert, 'alert');
    const { getByText } = render(<SettingsScreen />);
    fireEvent.press(getByText('Delete Account'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Delete Account',
      expect.stringContaining('permanently deletes your account'),
      expect.any(Array)
    );
    alertSpy.mockRestore();
  });

  it('confirming deletion calls the delete-account function and signs out', async () => {
    const alertSpy = jest.spyOn(require('react-native').Alert, 'alert');
    const { getByText } = render(<SettingsScreen />);
    fireEvent.press(getByText('Delete Account'));

    const buttons = alertSpy.mock.calls[0][2] as Array<{ text: string; onPress?: () => Promise<void> | void }>;
    const deleteButton = buttons.find((b) => b.text === 'Delete');
    await deleteButton?.onPress?.();

    expect(supabase.functions.invoke).toHaveBeenCalledWith('delete-account');
    expect(supabase.auth.signOut).toHaveBeenCalled();
    alertSpy.mockRestore();
  });
});
