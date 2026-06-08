import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import SettingsTab from '../../app/(tabs)/settings';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

describe('SettingsScreen', () => {

  // ── Static structure ──────────────────────────────────────────────

  it('renders the OnCampus brand title', () => {
    userRepositoryLocal.simulateLogin('user101');
    const { getByText } = render(<SettingsTab />);
    expect(getByText('OnCampus')).toBeTruthy();
  });

  it('renders the Settings page title', () => {
    userRepositoryLocal.simulateLogin('user101');
    const { getByText } = render(<SettingsTab />);
    expect(getByText('Settings')).toBeTruthy();
  });

  it('renders the Account section label', () => {
    userRepositoryLocal.simulateLogin('user101');
    const { getByText } = render(<SettingsTab />);
    expect(getByText('Account')).toBeTruthy();
  });

  it('renders the Manage Profile row', () => {
    userRepositoryLocal.simulateLogin('user101');
    const { getByText } = render(<SettingsTab />);
    expect(getByText('Manage Profile')).toBeTruthy();
  });

  it('renders the Manage Friends row', () => {
    userRepositoryLocal.simulateLogin('user101');
    const { getByText } = render(<SettingsTab />);
    expect(getByText('Manage Friends')).toBeTruthy();
  });

  it('renders the Sign Out button', () => {
    userRepositoryLocal.simulateLogin('user101');
    const { getByText } = render(<SettingsTab />);
    expect(getByText('Sign Out')).toBeTruthy();
  });

  it('renders the Features section', () => {
    userRepositoryLocal.simulateLogin('user101');
    const { getByText } = render(<SettingsTab />);
    expect(getByText('Features')).toBeTruthy();
  });

  it('renders the disabled feature rows', () => {
    userRepositoryLocal.simulateLogin('user101');
    const { getByText } = render(<SettingsTab />);
    expect(getByText('Create Study Group')).toBeTruthy();
    expect(getByText('Notifications & Privacy')).toBeTruthy();
    expect(getByText('Calendar Connection')).toBeTruthy();
  });

  // ── Admin console visibility ──────────────────────────────────────

  it('hides Admin Console for a regular student', async () => {
    userRepositoryLocal.simulateLogin('user101'); // student
    const { queryByText } = render(<SettingsTab />);
    await waitFor(() => {
      expect(queryByText('Admin Console')).toBeNull();
    });
  });

  it('shows Admin Console for an app_admin', async () => {
    userRepositoryLocal.simulateLogin('user202'); // app_admin
    const { findByText } = render(<SettingsTab />);
    await findByText('Admin Console');
  });

  it('shows Admin Console for an association_admin', async () => {
    userRepositoryLocal.simulateLogin('assocAdmin1'); // association_admin
    const { findByText } = render(<SettingsTab />);
    await findByText('Admin Console');
  });
});
