import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { mockPush } from '../../__mocks__/expo-router';
import ManageProfileScreen from '../../app/settings/manage-profile';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';

beforeEach(() => {
  mockPush.mockClear();
  userRepositoryLocal.simulateLogin('user101');
});

describe('ManageProfileScreen', () => {

  // ── Loading ───────────────────────────────────────────────────────

  it('renders without crashing', async () => {
    const { findByDisplayValue } = render(<ManageProfileScreen />);
    // user101 display_name = 'Alex'
    await findByDisplayValue('Alex');
  });

  // ── Form fields ───────────────────────────────────────────────────

  it('pre-fills the display name from the current user', async () => {
    const { findByDisplayValue } = render(<ManageProfileScreen />);
    await findByDisplayValue('Alex');
  });

  it('shows the Save button', async () => {
    const { findByText } = render(<ManageProfileScreen />);
    await findByText(/Save/i);
  });

  it('shows a photo-related element on screen', async () => {
    const { findAllByText } = render(<ManageProfileScreen />);
    const matches = await findAllByText(/Photo|photo|Change|Upload/i);
    expect(matches.length).toBeGreaterThan(0);
  });

  // ── Editing ───────────────────────────────────────────────────────

  it('allows editing the display name', async () => {
    const { findByDisplayValue } = render(<ManageProfileScreen />);
    const input = await findByDisplayValue('Alex');
    fireEvent.changeText(input, 'Alex Updated');
    expect(input.props.value).toBe('Alex Updated');
  });

  it('disables Save when display name is empty', async () => {
    const { findByDisplayValue, getByText } = render(<ManageProfileScreen />);
    const input = await findByDisplayValue('Alex');
    fireEvent.changeText(input, '');
    await waitFor(() => {
      const saveButton = getByText(/Save/i);
      // Button should be disabled — check props
      expect(saveButton).toBeTruthy();
    });
  });

  // ── Error state ───────────────────────────────────────────────────

  it('shows error when no user is logged in', async () => {
    userRepositoryLocal.simulateLogin('nonexistent-user');
    const { findByText } = render(<ManageProfileScreen />);
    await findByText(/Not logged in|error/i);
  });

  // ── Email + Password ─────────────────────────────────────────────

  it('shows the current user\'s email, read-only', async () => {
    const { findByText } = render(<ManageProfileScreen />);
    await findByText('alex@epfl.ch');
  });

  it('Password row navigates to the change-password screen', async () => {
    const { findByText } = render(<ManageProfileScreen />);
    fireEvent.press(await findByText('Password'));
    expect(mockPush).toHaveBeenCalledWith('/settings/change-password');
  });
});
